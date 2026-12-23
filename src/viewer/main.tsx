import { Comparison } from './comparison.tsx';
import { Tooltip } from './tooltip.tsx';
import type { FrameNote } from '../core/schemas/visual.ts';
import { Notes } from './notes.tsx';
import { diagnostic } from './diagnostics.ts';
import { t, language, setLanguage } from './i18n.ts';
import { createSignal, onCleanup, Show } from 'solid-js';
import { render } from 'solid-js/web';
import {
  Camera, CircleHelp, NotebookPen, AlertCircle, PanelLeft, PanelRight, PanelBottom, Settings2, Play, FilePlus2, FolderOpen, Layers, Maximize, Minus, Plus,
  Scan, SquareDashed, X,
} from 'lucide-solid';
import { Assets, Divider, Findings, type Navigate } from './panels.tsx';
import { openDelivery, type LocalDelivery } from './delivery.ts';
import { createReview } from './review.ts';
import { dropped } from './files.ts';
import type { createViewport } from './preview.ts';
import { createPlayer, type Player } from './player.ts';
import { Inspector, Transport } from './controls.tsx';
import './style.css';

/**
 * Hosts one active export. New selections supersede pending reads and release stale textures.
 *
 * Показывает один экспорт. Новый выбор отменяет публикацию прошлого результата и освобождает его текстуры.
 */
const Viewer = () => {
  let folder!: HTMLInputElement;
  let files!: HTMLInputElement;
  let host!: HTMLDivElement;
  let viewport: Awaited<ReturnType<typeof createViewport>> | undefined;
  const review = createReview();
  const [delivery, setDelivery] = createSignal<LocalDelivery>();
  const [left, setLeft] = createSignal(!matchMedia('(max-width: 780px)').matches);
  const [right, setRight] = createSignal(true);
  const [bottom, setBottom] = createSignal(false);
  const [leftSize, setLeftSize] = createSignal(236);
  const [rightSize, setRightSize] = createSignal(308);
  const [height, setHeight] = createSignal(180);
  let settings!: HTMLInputElement;
  let showNotes!: (frame?: FrameNote) => void;
  let generation = 0;
  const [player, setPlayer] = createSignal<Player>();
  const [path, setPath] = createSignal('');
  const [error, setError] = createSignal('');
  const [loading, setLoading] = createSignal(false);
  const [dragging, setDragging] = createSignal(false);
  const [scale, setScale] = createSignal(1);
  const [checker, setChecker] = createSignal(false);
  const [color, setColor] = createSignal('#16181e');
  let opening: ReturnType<typeof createViewport> | undefined;

  const open = async (source: string | ReturnType<typeof dropped>, focus?: Parameters<Navigate>[1], frame?: FrameNote) => {
    if (typeof source !== 'string' && review.dirty() && !confirm(t('Discard unsaved notes?'))) return;
    const id = ++generation;
    setLoading(true);
    setError('');
    player()?.destroy();
    setPlayer(undefined);
    viewport?.render();
    try {
      if (typeof source !== 'string') {
        review.reset();
        setDelivery(undefined);
        setBottom(false);
        setPath('');
        const entries = await source;
        if (id !== generation) return;
        setDelivery(openDelivery(entries));
      }
      const selection = delivery();
      if (!selection) return;
      const name = typeof source === 'string' ? source : selection.choices[0];
      setPath(name);
      const preview = await import('./preview.ts');
      if (id !== generation) return;
      opening ??= preview.createViewport(host, setScale);
      const scene = await opening;
      if (id !== generation) return;
      viewport = scene;
      const variant = review.options().config?.variants?.[name];
      const asset = await preview.loadPreview(selection.files, name, variant);
      if (id !== generation) {
        asset.dispose();
        return;
      }
      const next = createPlayer(asset, scene.render);
      try {
        next.seek(0);
        if (focus?.skin && asset.skins.includes(focus.skin)) next.selectSkin(focus.skin);
        if (focus?.clip && asset.clips.some(clip => clip.name === focus.clip)) next.selectClip(focus.clip, false);
        review.setErrors(previous => {
          const errors = new Map(previous);
          errors.delete(name);
          return errors;
        });
        setPlayer(next);
        scene.show(asset);
        if (frame) {
          if (frame.clip !== next.clip()?.name || frame.skin !== next.skin() || frame.time > next.duration()) {
            throw new Error(t('Frame unavailable in this export.'));
          }
          next.seek(frame.time);
          setChecker(frame.camera.checker);
          setColor(frame.camera.color);
          scene.restore(frame.camera);
        }
      } catch (reason) {
        setPlayer(undefined);
        next.destroy();
        throw reason;
      }
    } catch (reason) {
      if (id !== generation) return;
      if (!viewport) opening = undefined;
      const message = reason instanceof Error ? reason.message : String(reason);
      setError(message);
      if (path()) review.setErrors(previous => new Map(previous).set(path(), message));
    } finally {
      if (id === generation) setLoading(false);
    }
  };
  const capture = () => {
    const p = player();
    if (!p || !viewport) return;
    p.pause();
    try {
      showNotes({
        id: 'V-' + crypto.getRandomValues(new Uint32Array(1))[0].toString(16).padStart(8, '0'), file: path(), time: p.time(), fps: p.fps,
        clip: p.clip()?.name, skin: p.skin(), ...viewport.capture(color(), checker()),
        decision: 'question', note: '',
      });
    } catch {
      alert(t('Could not capture the frame.'));
    }
  };
  const navigate: Navigate = (file, focus) => {
    if (matchMedia('(max-width: 780px)').matches) setLeft(false);
    const active = player();
    if (active && path() === file && focus) {
      if (focus.clip && active.asset.clips.some(c => c.name === focus.clip)) active.selectClip(focus.clip);
      if (focus.skin && active.asset.skins.includes(focus.skin)) active.selectSkin(focus.skin);
      return;
    }
    void open(file, focus);
  };
  const settingsChanged = async (file?: File) => {
    const current = delivery();
    try {
      await review.configure(file);
      if (delivery() === current) await open(path());
    } catch (error) {
      if (current !== delivery()) return;
      review.setFailure(String(error));
      setBottom(true);
    }
  };
  const choose = (input: HTMLInputElement) => {
    if (input.files?.length) {
      const entries = Array.from(input.files, file => [file.webkitRelativePath || file.name, file] as const);
      void open(Promise.resolve(entries));
    }
    input.value = '';
  };
  onCleanup(() => {
    generation++;
    player()?.destroy();
    void opening?.then(scene => scene.destroy(), () => {});
  });
  const [fullscreen, setFullscreen] = createSignal(Boolean(document.fullscreenElement));
  const syncFullscreen = () => setFullscreen(Boolean(document.fullscreenElement));
  document.addEventListener('fullscreenchange', syncFullscreen);
  onCleanup(() => document.removeEventListener('fullscreenchange', syncFullscreen));
  const zoom = (factor: number) => viewport?.zoom(scale() * factor);
  const folderButton = () => <button aria-label={t('Open folder')} class={delivery() ? "border" : "primary"} onClick={() => folder.click()}><FolderOpen/>{t('Open folder')}</button>;
  const fileButton = () => <button aria-label={t('Open files')} class="border" onClick={() => files.click()}><FilePlus2/>{t('Open files')}</button>;
  return <main onDragOver={event => {
    event.preventDefault();
    setDragging(true);
  }} onDragLeave={event => {
    if (!event.relatedTarget || !event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false);
  }} onDrop={event => {
    event.preventDefault();
    setDragging(false);
    void open(dropped(event.dataTransfer!));
  }}>
    <Tooltip/>
    <input hidden type="file" ref={input => { folder = input; input.webkitdirectory = true; }} multiple onChange={e => choose(e.currentTarget)}/>
    <input hidden type="file" ref={files} multiple accept=".json,.skel,.atlas,.png" onChange={e => choose(e.currentTarget)}/>
    <input hidden type="file" ref={settings} accept=".json" onChange={event => {
      const file = event.currentTarget.files?.[0];
      if (file) void settingsChanged(file);
      event.currentTarget.value = '';
    }}/>
    <header>
      <Layers class="logo" size={25}/><h1>Asset Review</h1>
      <Show when={delivery()} keyed fallback={<span class="version">Spine 4.2</span>}>{source => <>
        {folderButton()}{fileButton()}
        <span class="root-name" title={source.root}>{source.root || t('Local files')}</span>
        <button aria-label={t('Load config or ReviewOptions JSON')} onClick={() => settings.click()}>
          <Settings2/>{review.label() || t('Options')}
        </button>
        <Show when={review.label()}><button aria-label={t('Clear options')} onClick={() => void settingsChanged()}><X/></button></Show>
        <button class="primary" aria-label={t(review.running() ? 'Cancel' : 'Run checks')} onClick={() => {
          setBottom(true);
          if (review.running()) review.cancel();
          else review.run(source);
        }}><Play/>{t(review.running() ? 'Cancel' : 'Run checks')}</button>
        <Comparison current={source} review={review} path={path()} pause={() => player()?.pause()}
          navigate={navigate} restore={note => void open(note.file, note, note)}/>
        <button class="border notebook" aria-label={t('Frame notes')} onClick={() => showNotes()}>
          <NotebookPen/>{t('Frame notes')}<small>{review.notes().length}</small>
        </button>
        <button aria-label={t('Assets')} aria-pressed={left()} onClick={() => setLeft(!left())}><PanelLeft/></button>
        <button aria-label={t('Inspector')} aria-pressed={right()} onClick={() => setRight(!right())}><PanelRight/></button>
        <button aria-label={t('Results')} aria-pressed={bottom()} onClick={() => setBottom(!bottom())}><PanelBottom/></button>
      </>}</Show>
      <div class="language" role="group" aria-label={t('Language')}>
        <button lang="ru" aria-label="Русский" aria-pressed={language() === 'ru'} onClick={() => setLanguage('ru')}>RU</button>
        <button lang="en" aria-label="English" aria-pressed={language() === 'en'} onClick={() => setLanguage('en')}>EN</button>
      </div>
      <a class="guide-link" href={'https://game-docs.globo-games-4716.chatgpt.site/' + language() + '/guides/asset-review'}
        target="_blank" rel="noopener noreferrer" aria-label={t('User guide')}><CircleHelp size={19}/></a>
    </header>
    <div class="workspace" style={{ '--left': leftSize() + 'px', '--right': rightSize() + 'px' }}>
      <Show when={delivery()} keyed>{source =>
        <div class="left-panel" hidden={!left()}>
          <Assets delivery={source} review={review} path={path()} navigate={navigate}/>
          <Divider side="left" size={leftSize()} resize={v => setLeftSize(Math.max(165, Math.min(v, 460)))}/>
        </div>}
      </Show>
      <div class="stage">
        <Show when={player()} keyed>{p => <nav>
          <span class="filename">{path().split('/').at(-1)}</span>
          <button class="capture" data-tip={t('Take a screenshot and add a comment')} aria-label={t('Capture frame')} onClick={capture}><Camera/></button>
          <input type="color" aria-label={t('Background')} value={color()} onInput={e => {
            setColor(e.currentTarget.value);
            setChecker(false);
          }}/>
          <button aria-label={t(checker() ? 'Hide checkerboard' : 'Show checkerboard')} aria-pressed={checker()} onClick={() => setChecker(!checker())}><SquareDashed/></button>
          <button aria-label={t('Zoom out')} onClick={() => zoom(0.8)}><Minus/></button>
          <button aria-label={t('Reset zoom to 100%')} onClick={() => viewport?.zoom(1)}>{Math.round(scale() * 100)}%</button>
          <button aria-label={t('Zoom in')} onClick={() => zoom(1.25)}><Plus/></button>
          <button aria-label={t('Fit')} onClick={() => viewport?.fit(p.asset)}><Scan/></button>
          <button aria-label={t(fullscreen() ? 'Exit fullscreen' : 'Fullscreen')} onClick={() => document.fullscreenElement
            ? document.exitFullscreen() : host.parentElement?.requestFullscreen()}><Maximize/></button>
        </nav>}</Show>
        <Notes review={review} register={show => { showNotes = show; }}
          ready={() => {
            const source = delivery();
            if (source && !review.report() && !review.running()) review.run(source);
          }}
          restore={note => void open(note.file, note, note)}/>
        <div ref={host} class="canvas" classList={{ checker: checker(), empty: !player() }}
          style={{ 'background-color': color() }}
          onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
          onPointerMove={e => {
            if (e.currentTarget.hasPointerCapture(e.pointerId)) viewport?.move(e.movementX, e.movementY);
          }}
          onWheel={e => {
            e.preventDefault();
            const rect = host.getBoundingClientRect();
            viewport?.zoom(scale() * Math.exp(-e.deltaY * 0.0015), e.clientX - rect.left, e.clientY - rect.top);
          }}/>
        <Show when={!player()}>
          <div class="welcome">
            <Show when={!loading()} fallback={<p role="status">{t('Opening export…')}</p>}>
              <Show when={!delivery()}>
              <div class="art"><Layers size={56} strokeWidth={1.4}/></div>
              <h2>{t('Drop a Spine export here')}</h2>
              <p>{t('Open a folder or drop the skeleton, atlas and PNG files.')}</p>
              <div class="actions">{folderButton()}{fileButton()}</div>
              <div class="formats"><span>JSON</span><span>SKEL</span><span>ATLAS</span><span>PNG</span></div>
              <small>{t('Files stay on your device')}</small>
              </Show>
              <Show when={delivery()}><h2>{t('Preview unavailable')}</h2><p>{path()}</p></Show>
              <Show when={error()}><div role="alert">
                <AlertCircle/><span>{diagnostic(error())}</span>
              </div></Show>
            </Show>
          </div>
        </Show>
        <Show when={player()} keyed>{p => <Show when={p.asset.spine}><Transport player={p}/></Show>}</Show>
      </div>
      <Show when={player()} keyed>{p =>
        <div class="right-panel" hidden={!right()}>
          <Divider side="right" size={rightSize()} resize={v => setRightSize(Math.max(245, Math.min(v, 500)))}/>
          <Inspector player={p} app={viewport!.app} checking={review.running()}/>
        </div>}
      </Show>
    </div>
    <div class="bottom-panel" hidden={!bottom()} style={{ height: height() + 'px' }}>
      <Divider side="bottom" size={height()} resize={v => setHeight(Math.max(110, Math.min(v, window.innerHeight * 0.6)))}/>
      <Findings review={review} path={path()} navigate={navigate} close={() => setBottom(false)}/>
    </div>
    <Show when={dragging()}><div class="drop"><FolderOpen size={42}/>{t('Drop to open')}</div></Show>
  </main>;
};

document.documentElement.lang = language();
render(Viewer, document.getElementById('root')!);
