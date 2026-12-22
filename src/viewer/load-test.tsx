import { diagnostic } from './diagnostics.ts';
import { t, numberText } from './i18n.ts';
import { createMemo, createSignal, For, onCleanup, Show } from 'solid-js';
import { Container, type Application } from 'pixi.js';
import { Spine } from '@esotericsoftware/spine-pixi-v8';
import { runtime } from '../core/spine/playback.ts';
import type { Player } from './player.ts';
import { fitPose } from './camera.ts';
import { checkCounts, frameStats, maxCopies } from './measure.ts';

/**
 * Renders a separate grid through the existing renderer. Each copy shares textures
 * but owns its tracks. All three runs use the same per-instance scale.
 *
 * Рисует отдельную сетку тем же рендерером. Копии используют общие текстуры и
 * независимые треки. Во всех трёх прогонах масштаб экземпляра одинаков.
 */
const sample = async (app: Application, p: Player, counts: number[], stagger: boolean,
  signal: AbortSignal, progress: (text: string) => void) => {
  const spine = p.asset.spine!;
  const { width, height } = app.screen;
  const columns = Math.ceil(Math.sqrt(Math.max(...counts)));
  const cell = { width: width / columns, height: height / columns };
  const bounds = spine.skeleton.getBoundsRect();
  if (!(bounds.width > 0 && bounds.height > 0)) throw new Error('Pause on a visible pose first.');
  const camera = fitPose(cell.width, cell.height, bounds);
  const measurements = [];
  for (const count of counts) {
    const grid = new Container();
    try {
      const copies: Spine[] = [];
      for (let i = 0; i < count; i++) {
        const copy = grid.addChild(new Spine({ skeletonData: spine.skeleton.data, autoUpdate: false }));
        copies.push(copy);
        if (p.skin()) copy.skeleton.setSkinByName(p.skin());
        copy.skeleton.setToSetupPose();
        const entry = copy.state.setAnimation(0, p.clip().name, true);
        if (stagger) entry.trackTime = i / count * p.duration();
        copy.scale.set(camera.scale);
        copy.position.set(camera.x + i % columns * cell.width, camera.y + Math.floor(i / columns) * cell.height);
      }
      const intervals: number[] = [];
      let last = performance.now();
      const start = last;
      let measuring = 0;
      progress(count + ' instances · warming up');
      while (true) {
        const now = await new Promise<number>(resolve => requestAnimationFrame(resolve));
        signal.throwIfAborted();
        if (app.screen.width !== width || app.screen.height !== height) throw new Error('Viewport resized. Run again.');
        const delta = Math.max(0, now - last);
        last = now;
        if (measuring) {
          intervals.push(delta);
          if (now - measuring >= 3000) break;
        } else if (now - start >= 1000) {
          measuring = now;
          progress(count + ' instances · measuring');
        }
        for (const copy of copies) copy.update(delta / 1000);
        app.renderer.render({ container: grid });
      }
      measurements.push({ count, ...frameStats(intervals) });
    } finally {
      grid.destroy({ children: true });
    }
  }
  return {
    asset: p.asset.view.label, clip: p.clip().name, skin: p.skin(), runtime, stagger,
    width, height, resolution: app.renderer.resolution, scale: camera.scale,
    browser: navigator.userAgent, cores: navigator.hardwareConcurrency, measurements,
  };
};

/**
 * Measures only on explicit request and restores the original pose, camera and playback.
 *
 * Запускает замер по запросу и возвращает исходные позу, камеру и режим воспроизведения.
 */
export const LoadTest = (props: { app: Application; player: Player; disabled: boolean }) => {
  const [typical, setTypical] = createSignal(6);
  const [peak, setPeak] = createSignal(30);
  const counts = createMemo(() => checkCounts(typical(), peak()));
  const countError = () => {
    if (counts().reversed) return t('Peak must be at least the typical count.');
    if (counts().invalidTypical || counts().invalidPeak) return t('Enter a whole number of copies from 1 to {max}.').replace('{max}', String(maxCopies));
    return '';
  };
  const [stagger, setStagger] = createSignal(false);
  const [message, setMessage] = createSignal('');
  const [result, setResult] = createSignal<Awaited<ReturnType<typeof sample>>>();
  let dialog!: HTMLDialogElement;
  let job: AbortController | undefined;
  onCleanup(() => job?.abort());
  const run = async () => {
    const p = props.player;
    const resume = p.playing();
    p.pause();
    job = new AbortController();
    const signal = job.signal;
    const interrupt = () => job?.abort();
    document.addEventListener('visibilitychange', interrupt);
    dialog.showModal();
    setResult(undefined);
    try {
      setResult(await sample(props.app, p, [1, typical(), peak()], stagger(), signal, setMessage));
      setMessage('');
    } catch (error) {
      setMessage(signal.aborted ? 'Measurement cancelled' : String(error));
    } finally {
      document.removeEventListener('visibilitychange', interrupt);
      dialog.close();
      job = undefined;
      if (!props.app.stage.destroyed && !p.asset.view.destroyed) {
        props.app.render();
        if (resume) p.play();
      }
    }
  };
  return <section class="benchmark">
    <details>
      <summary>{t('Playback load test')}</summary>
      <p>{t('Loop at 1× with shared textures. Baseline, typical and peak counts. Each runs for 3 s after 1 s warm-up.')}</p>
      <p>{t('Start all copies together or at different points in the clip.')}</p>
      <form novalidate onSubmit={e => { e.preventDefault(); if (!countError()) void run(); }}>
        <label>{t('Typical')}<input type="number" max={maxCopies} min="1" required value={Number.isNaN(typical()) ? '' : typical()}
          aria-invalid={counts().invalidTypical} aria-describedby={counts().invalidTypical ? 'count-error' : undefined}
          onInput={e => setTypical(e.currentTarget.valueAsNumber)}/></label>
        <label>{t('Peak')}<input type="number" max={maxCopies} min={counts().invalidTypical ? 1 : typical()} required value={Number.isNaN(peak()) ? '' : peak()}
          aria-invalid={counts().invalidPeak} aria-describedby={counts().invalidPeak ? 'count-error' : counts().warn ? 'count-warning' : undefined}
          onInput={e => setPeak(e.currentTarget.valueAsNumber)}/></label>
        <Show when={countError()}>{error =>
          <div id="count-error" role="alert" ref={node => queueMicrotask(() => node.scrollIntoView({ block: 'nearest' }))}>
            {error()}
          </div>}
        </Show>
        <Show when={counts().warn}>
          <div id="count-warning" role="status" ref={node => queueMicrotask(() => node.scrollIntoView({ block: 'nearest' }))}>
            {t('Running this many copies may freeze the tab.')}
          </div>
        </Show>
        <label><input type="checkbox" checked={stagger()} onChange={e => setStagger(e.currentTarget.checked)}/>{t('Stagger starts')}</label>
        <button class="border" disabled={props.disabled || !props.player.duration() || !!countError()}>{t('Measure FPS')}</button>
      </form>
      <small>{diagnostic(message())}</small>
      <dialog ref={dialog} onCancel={e => { e.preventDefault(); job?.abort(); }}>
        {diagnostic(message())} <button class="border" onClick={() => job?.abort()}>{t('Cancel')}</button>
      </dialog>
      <Show when={result()}>{data => <>
        <p>{data().clip} · {data().skin} · {t(data().stagger ? 'staggered' : 'simultaneous')}</p>
        <table>
          <thead><tr><th>{t('Copies')}</th><th>FPS</th><th>{t('p50 ms')}</th><th>{t('p95 ms')}</th></tr></thead>
          <tbody><For each={data().measurements}>{row =>
            <tr><td>{row.count}</td><td>{numberText(row.fps, 1)}</td><td>{numberText(row.median, 1)}</td><td>{numberText(row.p95, 1)}</td></tr>}
          </For></tbody>
        </table>
        <p>{t('FPS is frames per second. p50 and p95 show the frame time that 50% and 95% of frames stayed within.')}</p>
        <a download="playback.json" href={'data:application/json,' + encodeURIComponent(JSON.stringify(data(), null, 2))}>{t('Save measurements')}</a>
      </>}</Show>
    </details>
  </section>;
};
