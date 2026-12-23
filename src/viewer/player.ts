import { createSignal } from 'solid-js';
import { advance, stepTime } from './time.ts';
import type { Preview } from './preview.ts';

/**
 * Owns playback time for a single instance. Seeking to the end keeps the last pose visible.
 *
 * Управляет временем экземпляра. Перемотка в конец сохраняет последнюю позу на экране.
 */
export const createPlayer = (asset: Preview, render: () => void) => {
  const { spine, clips, skins } = asset;
  const [clip, setClip] = createSignal(clips.find(c => c.name === 'idle') ?? clips[0]);
  const [skin, setSkin] = createSignal(skins.includes('default') ? 'default' : skins[0]);
  const [loop, setLoop] = createSignal(true);
  const [speed, setSpeed] = createSignal(1);
  const [playing, setPlaying] = createSignal(false);
  const [time, setTime] = createSignal(0);
  const fps = spine?.skeleton.data.fps || 30;
  const duration = () => clip()?.duration ?? 0;
  let frame = 0;
  let last = 0;
  const pause = () => {
    cancelAnimationFrame(frame);
    setPlaying(false);
  };
  const tick = (now: number) => {
    const dt = Math.max(0, now - last) / 1000 * speed();
    last = now;
    const next = advance(time(), dt, duration(), loop());
    spine?.update(next.delta);
    setTime(next.time);
    render();
    if (next.ended) pause();
    else frame = requestAnimationFrame(tick);
  };
  const play = () => {
    if (!duration() || playing()) return;
    if (time() >= duration()) seek(0);
    last = performance.now();
    setPlaying(true);
    frame = requestAnimationFrame(tick);
  };
  const seek = (seconds: number) => {
    pause();
    if (!spine) return;
    spine.state.clearTracks();
    if (skin()) spine.skeleton.setSkinByName(skin());
    spine.skeleton.setToSetupPose();
    setTime(Math.min(duration(), Math.max(0, seconds)));
    if (clip()) {
      const entry = spine.state.setAnimation(0, clip().name, loop() && time() < duration());
      entry.trackTime = time();
    }
    spine.update(0);
    render();
  };
  const restart = () => {
    seek(0);
    play();
  };
  const refresh = () => {
    const resume = playing();
    seek(time());
    if (resume) play();
  };
  return {
    asset, clip, skin, duration, time, playing, loop, speed, fps,
    step(direction: -1 | 1) {
      seek(stepTime(time(), duration(), fps, direction));
    },
    pause, play, restart, seek, setSpeed,
    /**
     * Follows an external comparison clock without rebuilding the track on every tick.
     *
     * Следует внешним часам сравнения без пересоздания трека на каждом кадре.
     */
    follow(seconds: number) {
      if (seconds < time()) return seek(seconds);
      if (seconds === time()) return;
      spine?.update(seconds - time());
      setTime(seconds);
      render();
    },
    selectClip(name: string, autoplay = true) {
      setClip(clips.find(c => c.name === name)!);
      seek(0);
      if (autoplay) play();
    },
    selectSkin(name: string) {
      setSkin(name);
      refresh();
    },
    toggleLoop() {
      setLoop(!loop());
      refresh();
    },
    destroy() {
      pause();
      asset.dispose();
    },
  };
};

export type Player = ReturnType<typeof createPlayer>;
