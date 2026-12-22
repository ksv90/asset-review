import { For, Show } from 'solid-js';
import { ChevronDown, Pause, Play, Repeat2, RotateCcw, SkipBack } from 'lucide-solid';
import type { Player } from './player.ts';

/**
 * Presents only actions supported by the active export.
 *
 * Показывает только доступные для выбранного экспорта действия.
 */
export const Inspector = (props: { player: Player }) => {
  const p = props.player;
  const asset = p.asset;
  return <aside>
    <h2>Inspector</h2>
    <dl>
      <Show when={asset.spine}>{spine => <><dt>Spine</dt><dd>{spine().skeleton.data.version}</dd></>}</Show>
      <dt>{asset.spine ? 'Atlas' : 'Image'}</dt><dd>{asset.pages.join(', ')}</dd>
      <dt>Size</dt><dd>{(asset.bytes / 1048576).toFixed(2)} MiB</dd>
    </dl>
    <Show when={asset.spine}>
      <section>
        <h3>Clips <small>{asset.clips.length}</small></h3>
        <For each={asset.clips} fallback={<p>Setup pose only</p>}>{clip =>
          <button class="clip" aria-pressed={clip === p.clip()} onClick={() => p.selectClip(clip.name)}>
            <Play size={14}/><span title={clip.name}>{clip.name}</span><time>{clip.duration.toFixed(2)} s</time>
          </button>}
        </For>
      </section>
      <Show when={asset.skins.length}>
        <section>
          <h3><label for="skin">Skin</label></h3>
          <div class="select">
            <select id="skin" value={p.skin()} onChange={event => p.selectSkin(event.currentTarget.value)}>
              <For each={asset.skins}>{skin => <option value={skin}>{skin}</option>}</For>
            </select>
            <ChevronDown size={16}/>
          </div>
        </section>
      </Show>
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
    <button title="Go to start" disabled={!p.duration()} onClick={() => p.seek(0)}><SkipBack/></button>
    <button class="primary" title={p.playing() ? 'Pause' : 'Play'} disabled={!p.duration()}
      onClick={() => p.playing() ? p.pause() : p.play()}>
      <Show when={p.playing()} fallback={<Play/>}><Pause/></Show>
    </button>
    <button title="Restart" disabled={!p.duration()} onClick={p.restart}><RotateCcw/></button>
    <button title="Loop" aria-pressed={p.loop()} disabled={!p.duration()} onClick={p.toggleLoop}><Repeat2/></button>
    <div class="select speed">
      <select aria-label="Speed" value={p.speed()} onChange={e => p.setSpeed(Number(e.currentTarget.value))}>
        <For each={[0.1, 0.25, 0.5, 1, 1.5, 2]}>{speed => <option value={speed}>{speed}×</option>}</For>
      </select>
      <ChevronDown size={14}/>
    </div>
    <input aria-label="Time" type="range" min="0" max={p.duration()} step="any" value={p.time()}
      disabled={!p.duration()} onInput={e => p.seek(e.currentTarget.valueAsNumber)}/>
    <time>{p.time().toFixed(2)} / {p.duration().toFixed(2)} s</time>
  </div>;
};
