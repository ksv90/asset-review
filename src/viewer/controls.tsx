import { t, numberText } from './i18n.ts';
import { createSignal, For, lazy, Show } from 'solid-js';
import { ChevronDown, Copy, Pause, Play, Repeat2, RotateCcw, SkipBack } from 'lucide-solid';
import type { Application } from 'pixi.js';
import type { Player } from './player.ts';

const LoadTest = lazy(() => import('./load-test.tsx').then(module => ({ default: module.LoadTest })));

/**
 * Presents only actions supported by the active export.
 *
 * Показывает только доступные для выбранного экспорта действия.
 */
export const Inspector = (props: { player: Player; app: Application; checking: boolean }) => {
  const p = props.player;
  const asset = p.asset;
  const [notice, setNotice] = createSignal<string | null>();
  const memory = asset.pages.reduce((sum, page) => sum + page.width * page.height * 4, 0);
  const copy = async (name: string) => {
    try {
      await navigator.clipboard.writeText(name);
      setNotice(name);
    } catch {
      setNotice(null);
    }
  };
  return <aside>
    <h2>{t('Inspector')}</h2>
    <dl>
      <Show when={asset.spine}>{spine => <><dt>Spine</dt><dd>{spine().skeleton.data.version}</dd></>}</Show>
      <For each={asset.pages}>{page => <>
        <dt title={page.name}>{page.name}</dt>
        <dd>{page.width} × {page.height} · {numberText(page.bytes / 1048576, 2)} {t('MiB')}</dd>
      </>}</For>
      <dt>{t('RGBA8 estimate')}</dt><dd title={t('4 bytes per pixel, excluding mipmaps and driver overhead')}>{numberText(memory / 1048576, 2)} {t('MiB')}</dd>
      <dt>{t('Size')}</dt><dd>{numberText(asset.bytes / 1048576, 2)} {t('MiB')}</dd>
    </dl>
    <Show when={asset.spine}>
      <section>
        <h3>{t('Clips')} <small>{asset.clips.length}</small></h3>
        <For each={asset.clips} fallback={<p>{t('Setup pose only')}</p>}>{clip =>
          <button class="clip" aria-pressed={clip === p.clip()} onClick={() => p.selectClip(clip.name)}>
            <Play size={14}/><span title={clip.name}>{clip.name}</span><time>{numberText(clip.duration, 2)} {t('s')}</time>
          </button>}
        </For>
      </section>
      <Show when={asset.skins.length}>
        <section>
          <h3><label for="skin">{t('Skin')}</label></h3>
          <div class="select">
            <select id="skin" value={p.skin()} onChange={event => p.selectSkin(event.currentTarget.value)}>
              <For each={asset.skins}>{skin => <option value={skin}>{skin}</option>}</For>
            </select>
            <ChevronDown size={16}/>
          </div>
        </section>
      </Show>
      <Show when={asset.api}>{api =>
        <section>
          <details>
            <summary><ChevronDown/>{t('Public API')}</summary>
            <For each={[...api().names, ...api().bindings]}>{item =>
              <button class="binding" onClick={() => void copy(item.name)} title={t('Copy') + ' ' + item.name}>
                <small>{t(item.kind)}</small>
                <span>{item.name}
                  <Show when={item.kind === 'attachment' && item}>{a => <small>{a().skin} / {a().slot}</small>}</Show>
                </span>
                <Copy size={14}/>
              </button>}
            </For>
            <small role="status">{notice() === null ? t('Select the name to copy it manually.') : notice() && t('Copied') + ' ' + notice()}</small>
          </details>
        </section>}
      </Show>
      <LoadTest player={p} app={props.app} disabled={props.checking}/>
    </Show>
  </aside>;
};

/**
 * Shows elapsed seconds and pauses on a chosen frame, including the loop boundary.
 *
 * Показывает время в секундах и останавливает воспроизведение на выбранном кадре, включая конец цикла.
 */
export const Transport = (props: { player: Player }) => {
  const p = props.player;
  return <div class="transport">
    <button title={t('Go to start')} disabled={!p.duration()} onClick={() => p.seek(0)}><SkipBack/></button>
    <button class="primary" title={t(p.playing() ? 'Pause' : 'Play')} disabled={!p.duration()}
      onClick={() => p.playing() ? p.pause() : p.play()}>
      <Show when={p.playing()} fallback={<Play/>}><Pause/></Show>
    </button>
    <button title={t('Restart')} disabled={!p.duration()} onClick={p.restart}><RotateCcw/></button>
    <button title={t('Loop')} aria-pressed={p.loop()} disabled={!p.duration()} onClick={p.toggleLoop}><Repeat2/></button>
    <div class="select speed">
      <select aria-label={t('Speed')} value={p.speed()} onChange={e => p.setSpeed(Number(e.currentTarget.value))}>
        <For each={[0.1, 0.25, 0.5, 1, 1.5, 2]}>{speed => <option value={speed}>{numberText(speed)}×</option>}</For>
      </select>
      <ChevronDown size={14}/>
    </div>
    <input aria-label={t('Time')} type="range" min="0" max={p.duration()} step="any" value={p.time()}
      disabled={!p.duration()} onInput={e => p.seek(e.currentTarget.valueAsNumber)}/>
    <time>{numberText(p.time(), 2)} / {numberText(p.duration(), 2)} {t('s')}</time>
  </div>;
};
