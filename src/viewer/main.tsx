import { createSignal, For, onCleanup, Show } from 'solid-js';
import { render } from 'solid-js/web';
import {
  AlertCircle, ChevronDown, FilePlus2, FolderOpen, Layers, Maximize, Minus, Plus,
  Scan, SquareDashed, X,
} from 'lucide-solid';
import { dropped, indexFiles } from './files.ts';
import { createViewport, loadPreview } from './preview.ts';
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
  let selection: ReturnType<typeof indexFiles> | undefined;
  let generation = 0;
  const [player, setPlayer] = createSignal<Player>();
  const [path, setPath] = createSignal('');
  const [choices, setChoices] = createSignal<string[]>([]);
  const [error, setError] = createSignal('');
  const [loading, setLoading] = createSignal(false);
  const [dragging, setDragging] = createSignal(false);
  const [scale, setScale] = createSignal(1);
  const [checker, setChecker] = createSignal(false);
  const [color, setColor] = createSignal('#16181e');
  let opening: ReturnType<typeof createViewport> | undefined;

  const open = async (source: string | ReturnType<typeof dropped>) => {
    const id = ++generation;
    setLoading(true);
    setError('');
    player()?.destroy();
    setPlayer(undefined);
    viewport?.render();
    try {
      if (typeof source !== 'string') {
        selection = undefined;
        setChoices([]);
        setPath('');
        const entries = await source;
        if (id !== generation) return;
        selection = indexFiles(entries);
        setChoices(selection.choices);
      }
      if (!selection) return;
      const name = typeof source === 'string' ? source : selection.choices[0];
      setPath(name);
      opening ??= createViewport(host, setScale);
      const scene = await opening;
      if (id !== generation) return;
      viewport = scene;
      const asset = await loadPreview(selection.files, name);
      if (id !== generation) {
        asset.dispose();
        return;
      }
      const next = createPlayer(asset, scene.render);
      try {
        next.restart();
        setPlayer(next);
        scene.show(asset);
      } catch (reason) {
        setPlayer(undefined);
        next.destroy();
        throw reason;
      }
    } catch (reason) {
      if (id !== generation) return;
      if (!viewport) opening = undefined;
      setError(reason instanceof Error ? reason.message : String(reason));
    } finally {
      if (id === generation) setLoading(false);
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
    void opening?.then(scene => scene.destroy());
  });
  const zoom = (factor: number) => viewport?.zoom(scale() * factor);
  const folderButton = () => <button class="primary" onClick={() => folder.click()}><FolderOpen/>Open folder</button>;
  const fileButton = () => <button class="border" onClick={() => files.click()}><FilePlus2/>Open files</button>;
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
    <input hidden type="file" ref={input => { folder = input; input.webkitdirectory = true; }} multiple onChange={e => choose(e.currentTarget)}/>
    <input hidden type="file" ref={files} multiple accept=".json,.skel,.atlas,.png" onChange={e => choose(e.currentTarget)}/>
    <header>
      <Layers class="logo" size={25}/><h1>Asset Review</h1>
      <Show when={choices().length} fallback={<span class="version">Spine 4.2</span>}>
        <div class="select source">
          <select aria-label="Asset" title={path()} value={path()} onChange={e => void open(e.currentTarget.value)}>
            <For each={choices()}>{name => <option value={name}>{name}</option>}</For>
          </select>
          <ChevronDown size={15}/>
        </div>
      </Show>
      <Show when={player()}>{fileButton()}{folderButton()}</Show>
    </header>
    <div class="workspace">
      <div class="stage">
        <Show when={player()} keyed>{p => <nav>
          <span class="filename">{path().split('/').at(-1)}</span>
          <input type="color" title="Background" aria-label="Background" value={color()} onInput={e => {
            setColor(e.currentTarget.value);
            setChecker(false);
          }}/>
          <button title="Checkerboard" aria-pressed={checker()} onClick={() => setChecker(!checker())}><SquareDashed/></button>
          <button title="Zoom out" onClick={() => zoom(0.8)}><Minus/></button>
          <button title="Actual size" onClick={() => viewport?.zoom(1)}>{Math.round(scale() * 100)}%</button>
          <button title="Zoom in" onClick={() => zoom(1.25)}><Plus/></button>
          <button title="Fit" onClick={() => viewport?.fit(p.asset)}><Scan/></button>
          <button title="Fullscreen" onClick={() => document.fullscreenElement
            ? document.exitFullscreen() : host.parentElement?.requestFullscreen()}><Maximize/></button>
        </nav>}</Show>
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
            <Show when={!loading()} fallback={<p role="status">Opening export…</p>}>
              <div class="art"><Layers size={56} strokeWidth={1.4}/></div>
              <h2>Drop a Spine export here</h2>
              <p>Open a folder or drop the skeleton, atlas and PNG files.</p>
              <div class="actions">{folderButton()}{fileButton()}</div>
              <div class="formats"><For each={['JSON', 'SKEL', 'ATLAS', 'PNG']}>{text => <span>{text}</span>}</For></div>
              <small>Files stay on your device</small>
              <Show when={error()}><div role="alert">
                <AlertCircle/><span>{error()}</span><button title="Dismiss" onClick={() => setError('')}><X/></button>
              </div></Show>
            </Show>
          </div>
        </Show>
        <Show when={player()} keyed>{p => <Show when={p.asset.spine}><Transport player={p}/></Show>}</Show>
      </div>
      <Show when={player()} keyed>{p => <Inspector player={p}/>}</Show>
    </div>
    <Show when={dragging()}><div class="drop"><FolderOpen size={42}/>Drop to open</div></Show>
  </main>;
};

render(Viewer, document.getElementById('root')!);
