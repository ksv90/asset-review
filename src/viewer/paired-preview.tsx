import { createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js';
import { Minus, Pause, Play, Plus, Scan } from 'lucide-solid';
import type { LocalDelivery } from './delivery.ts';
import type { ReviewSession } from './review.ts';
import { fitPose } from './camera.ts';
import { t, numberText } from './i18n.ts';
import { createPlayer, type Player } from './player.ts';
import type { createCanvas } from './preview.ts';
import { diagnostic } from './diagnostics.ts';
import { pairedTime } from './time.ts';

type Props = { review: ReviewSession; current: LocalDelivery; path: string };
type Pair = NonNullable<ReturnType<ReviewSession['diff']>>['pairs'][number];
type Side = { app: Awaited<ReturnType<typeof createCanvas>>; player: Player };

/**
 * Releases both renderers when the selected variant changes or the comparison closes.
 *
 * Освобождает оба рендерера при смене варианта или закрытии сравнения.
 */
export const PairedPreview = (props: Props) => {
  const pairs = props.review.diff()!.pairs;
  const [index, setIndex] = createSignal(Math.max(0, pairs.findIndex(p => p.next?.file === props.path)));
  return <Show when={pairs.length} fallback={<p>{t('No animations to compare')}</p>}>
    <select aria-label={t('Variant')} value={index()} onChange={e => setIndex(Number(e.currentTarget.value))}>
      <For each={pairs}>{(pair, i) => <option value={i()}>{(pair.next ?? pair.old)!.key}
        {(!pair.next || !pair.old) && ' · ' + t('No counterpart')}</option>}</For>
    </select>
    <Show when={pairs[index()]} keyed>{pair => <Stage {...props} pair={pair}/>}</Show>
  </Show>;
};

/**
 * Shares a root-space camera and one clock across independent canvases. CSS opacity blends
 * complete frames without changing the alpha of individual Spine attachments.
 *
 * У двух холстов общая камера в координатах корня и одни часы. Прозрачность применяется
 * к готовому кадру целиком и сохраняет соотношение цветов вложений Spine.
 */
const Stage = (props: Props & { pair: Pair }) => {
  const hosts: HTMLDivElement[] = [];
  const [sides, setSides] = createSignal<(Side | undefined)[]>([]);
  const [errors, setErrors] = createSignal(['', '']);
  const [overlay, setOverlay] = createSignal(false);
  const [opacity, setOpacity] = createSignal(0.5);
  const [relative, setRelative] = createSignal(false);
  const [playing, setPlaying] = createSignal(false);
  const [time, setTime] = createSignal(0);
  const [scale, setScale] = createSignal(1);
  const [clip, setClip] = createSignal('');
  const [skin, setSkin] = createSignal('');
  const players = createMemo(() => sides().flatMap(s => s ? [s.player] : []));
  const clips = createMemo(() => [...new Set(players().flatMap(p => p.asset.clips.map(c => c.name)))]);
  const skins = createMemo(() => [...new Set(players().flatMap(p => p.asset.skins))]);
  const available = (p: Player) => (!clip() || p.asset.clips.some(c => c.name === clip())) &&
    (!skin() || p.asset.skins.includes(skin()));
  const active = createMemo(() => players().filter(available));
  const duration = createMemo(() => Math.max(0, ...active().map(p => p.duration())));
  let closed = false;
  let fitted = false;
  let x = 0;
  let y = 0;
  let frame = 0;
  let last = 0;
  const pause = () => {
    cancelAnimationFrame(frame);
    setPlaying(false);
  };
  const seek = (seconds: number, playing = false) => {
    setTime(seconds);
    for (const p of active()) {
      const local = pairedTime(seconds, duration(), p.duration(), relative());
      if (playing) p.follow(local);
      else p.seek(local);
    }
  };
  const tick = (now: number) => {
    seek((time() + (now - last) / 1000) % duration(), true);
    last = now;
    frame = requestAnimationFrame(tick);
  };
  const camera = (zoom = scale()) => {
    setScale(zoom);
    sides().forEach((side, i) => {
      if (!side) return;
      const { app } = side;
      const { clientWidth: w, clientHeight: h } = hosts[i];
      if (!w || !h) return;
      if (app.screen.width !== w || app.screen.height !== h) app.renderer.resize(w, h);
      app.stage.scale.set(zoom);
      app.stage.position.set(w / 2 - x * zoom, h / 2 - y * zoom);
      app.render();
    });
  };
  const zoomBy = (factor: number) => {
    fitted = false;
    camera(Math.max(0.01, Math.min(32, scale() * factor)));
  };
  const center = (fit: boolean) => {
    fitted = fit;
    const bounds = active().map(p => p.asset.spine!.skeleton.getBoundsRect())
      .filter(b => b.width > 0 && b.height > 0 && Number.isFinite(b.width + b.height));
    const left = bounds.length ? Math.min(...bounds.map(b => b.x)) : 0;
    const top = bounds.length ? Math.min(...bounds.map(b => b.y)) : 0;
    const width = Math.max(left, ...bounds.map(b => b.x + b.width)) - left;
    const height = Math.max(top, ...bounds.map(b => b.y + b.height)) - top;
    x = left + width / 2;
    y = top + height / 2;
    camera(fit ? fitPose(hosts[0].clientWidth, hosts[0].clientHeight, { x: left, y: top, width, height }).scale : 1);
  };
  const reset = () => {
    pause();
    for (const p of active()) {
      if (skin()) p.selectSkin(skin());
      if (clip()) p.selectClip(clip(), false);
    }
    seek(0);
  };
  const resize = new ResizeObserver(() => fitted ? center(true) : camera());
  const dispose = (side?: Side) => {
    side?.player.destroy();
    side?.app.destroy(true);
  };
  onCleanup(() => {
    closed = true;
    pause();
    resize.disconnect();
    sides().forEach(dispose);
  });
  onMount(async () => {
    const sources = [props.review.baseline()!.source!, props.current];
    const config = props.review.options().config;
    const loaded = await Promise.all([props.pair.old, props.pair.next].map(async (item, i) => {
      if (!item) return;
      let asset;
      let app;
      try {
        const preview = await import('./preview.ts');
        const { defaults } = await import('../core/schemas/config.ts');
        if (closed) return;
        asset = await preview.loadPreview(sources[i].files, item.file, {
          ...defaults, ...config?.variants[item.file], atlas: item.atlas,
        });
        if (closed) { asset.dispose(); return; }
        app = await preview.createCanvas(hosts[i]);
        const player = createPlayer(asset, () => app!.render());
        app.stage.addChild(asset.view);
        player.toggleLoop();
        return { app, player };
      } catch (error) {
        asset?.dispose();
        app?.destroy(true);
        setErrors(previous => previous.map((text, j) => i === j ? diagnostic(error instanceof Error ? error.message : String(error)) : text));
      }
    }));
    if (closed) { loaded.forEach(dispose); return; }
    setSides(loaded);
    const common = (names: string[], test: (p: Player, name: string) => boolean, preferred: string) =>
      [preferred, ...names].find(name => names.includes(name) && players().every(p => test(p, name))) ?? names[0] ?? '';
    setSkin(common(skins(), (p, name) => p.asset.skins.includes(name), 'default'));
    setClip(common(clips(), (p, name) => p.asset.clips.some(c => c.name === name), 'idle'));
    reset();
    center(false);
    hosts.forEach(host => resize.observe(host));
  });
  const label = (i: number) => {
    const side = sides()[i];
    if (!(i ? props.pair.next : props.pair.old)) return t('No counterpart');
    if (!side) return errors()[i] || t('Opening export…');
    if (!available(side.player)) return t('Clip or skin missing');
    return numberText(side.player.time(), 3) + ' / ' + numberText(side.player.duration(), 3) + '\u00a0' + t('s');
  };
  return <>
    <div class="revision-actions">
      <Show when={clips().length}><select aria-label={t('Clips')} value={clip()} onChange={e => { setClip(e.currentTarget.value); reset(); }}>
        <For each={clips()}>{name => <option>{name}</option>}</For></select></Show>
      <Show when={skins().length}><select aria-label={t('Skin')} value={skin()} onChange={e => { setSkin(e.currentTarget.value); reset(); }}>
        <For each={skins()}>{name => <option>{name}</option>}</For></select></Show>
      <button aria-pressed={overlay()} onClick={() => setOverlay(!overlay())}>{t('Overlay')}</button>
      <Show when={overlay()}><input aria-label={t('Opacity')} type="range" min="0" max="1" step="0.01" value={opacity()}
        onInput={e => setOpacity(e.currentTarget.valueAsNumber)}/></Show>
      <button aria-label={t('Zoom out')} onClick={() => zoomBy(0.8)}><Minus/></button>
      <button onClick={() => center(false)}>{Math.round(scale() * 100)}%</button>
      <button aria-label={t('Zoom in')} onClick={() => zoomBy(1.25)}><Plus/></button>
      <button aria-label={t('Fit')} onClick={() => center(true)}><Scan/></button>
    </div>
    <div class="revision-id"><span>{t('Previous')} · {label(0)}</span><span>{t('Current')} · {label(1)}</span></div>
    <div class="paired" classList={{ overlay: overlay() }}
      onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)}
      onPointerMove={e => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
        fitted = false;
        x -= e.movementX / scale();
        y -= e.movementY / scale();
        camera();
      }}>
      <For each={[0, 1]}>{i => <div ref={el => { hosts[i] = el; }}
        style={{ opacity: !sides()[i] || !available(sides()[i]!.player) ? 0 : i && overlay() ? opacity() : 1 }}/>}</For>
    </div>
    <div class="revision-actions timeline">
      <button disabled={!duration()} aria-label={t(playing() ? 'Pause' : 'Play')} onClick={() => {
        if (playing()) return pause();
        last = performance.now();
        setPlaying(true);
        frame = requestAnimationFrame(tick);
      }}><Show when={playing()} fallback={<Play/>}><Pause/></Show></button>
      <input type="range" aria-label={t('Playback position')} min="0" max={duration()} step="any" value={time()}
        onInput={e => { pause(); seek(e.currentTarget.valueAsNumber); }}/>
      <Show when={active().some(p => p.duration() !== duration())}>
        <span>{t('Different durations')}</span>
        <button aria-pressed={relative()} onClick={() => { setRelative(!relative()); seek(time()); }}>{t('Relative time')}</button>
      </Show>
    </div>
  </>;
};
