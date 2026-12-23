import { createSignal, For, Show } from 'solid-js';
import { Columns2, FileUp, FolderOpen, X } from 'lucide-solid';
import type { FrameNote } from '../core/schemas/visual.ts';
import { frameTarget, openDelivery, type LocalDelivery } from './delivery.ts';
import { caption, decisions } from './notes.tsx';
import { t, numberText } from './i18n.ts';
import type { ReviewSession } from './review.ts';
import type { Navigate } from './panels.tsx';
import { PairedPreview } from './paired-preview.tsx';

const tabs = ['Files', 'Public API', 'Previous comments', 'Preview'] as const;
const size = (n?: number) => {
  if (n === undefined) return '—';
  if (Math.abs(n) < 1024) return n + ' ' + t('B');
  return Math.abs(n) < 1048576 ? numberText(n / 1024, 2) + ' ' + t('KiB') : numberText(n / 1048576, 2) + ' ' + t('MiB');
};
const delta = (a?: number, b?: number) => a === undefined || b === undefined || a === b ? ''
  : ' (' + (b > a ? '+' : '') + size(b - a) + ')';
const member = (value?: string) => {
  if (!value) return '—';
  if (value === 'present') return t('Present');
  const [seconds, events]: [number, { time: number; name: string; int?: number; float?: number; string?: string }[]] = JSON.parse(value);
  return [numberText(seconds) + ' ' + t('s'), ...events.map(event => {
    const payload = Object.entries(event).filter(([key, val]) => key !== 'name' && key !== 'time' && val)
      .map(([key, val]) => key + '=' + val);
    return event.name + ' @ ' + numberText(event.time) + ' ' + t('s') + (payload.length ? ' (' + payload.join(', ') + ')' : '');
  })].join(' · ');
};
const publicName = (name: string) => {
  if (name === 'Variant' || name === 'Unverified') return t(name);
  const kinds = ['clip', 'skin', 'event', 'attachment', 'constraint', 'slot', 'bone'] as const;
  const kind = kinds.find(k => name.startsWith(k + ' '));
  return kind ? t(kind) + name.slice(kind.length) : name;
};

type Props = { review: ReviewSession; current: LocalDelivery; path: string; pause: () => void;
  navigate: Navigate; restore: (note: FrameNote) => void };

/**
 * Keeps previous evidence read-only. Only the current delivery can receive new decisions.
 *
 * Прежние замечания доступны для чтения. Новые решения относятся только к текущей поставке.
 */
export const Comparison = (props: Props) => {
  const session = props.review;
  let modal!: HTMLDialogElement;
  let report!: HTMLInputElement;
  let folder!: HTMLInputElement;
  const [visible, setVisible] = createSignal(false);
  const [tab, select] = createSignal<typeof tabs[number]>('Files');
  const baseline = session.baseline;
  const choose = (input: HTMLInputElement) => {
    const entries = Array.from(input.files ?? [], file => [file.webkitRelativePath, file] as const);
    input.value = '';
    if (!entries.length) return;
    try {
      session.compare(props.current, input === folder ? openDelivery(entries) : entries[0][1]);
    } catch {
      session.setProblem(t('Cannot read the previous version. Select an export folder or its report.json.'));
    }
  };
  return <>
    <button class="border" aria-label={t('Compare versions')} aria-pressed={!!baseline()} onClick={() => {
      props.pause();
      setVisible(true);
      modal.showModal();
    }}><Columns2/>{t('Compare')}</button>
    <dialog class="notes revisions" ref={modal} aria-label={t('Compare versions')}
      onClose={() => { setVisible(false); session.stopReading(); }}
      onDragOver={e => { e.stopPropagation(); e.preventDefault(); }}
      onDrop={e => { e.stopPropagation(); e.preventDefault(); }}>
      <div class="notes-head"><h2>{t('Compare versions')}</h2>
        <button aria-label={t('Close')} onClick={() => modal.close()}><X/></button></div>
      <input hidden type="file" ref={report} accept=".json" onChange={e => choose(e.currentTarget)}/>
      <input hidden type="file" multiple ref={el => { folder = el; el.webkitdirectory = true; }} onChange={e => choose(e.currentTarget)}/>
      <Show when={visible()}>
        <div class="revision-id">
          <span>{t('Previous')} · {baseline()?.label || '—'} <code>{baseline()?.data.snapshot.slice(0, 10)}</code></span>
          <span>{t('Current')} · {props.current.root || t('Local files')} <code>{session.report()?.snapshot.slice(0, 10)}</code></span>
        </div>
        <Show when={!baseline()}><p>{t('Open the earlier report for changes and comments, or its folder for synchronized playback. You can add both.')}</p></Show>
        <div class="revision-actions">
          <Show when={!baseline()?.imported}>
            <button class="border" disabled={session.reading()} onClick={() => report.click()}><FileUp/>{t('Previous report.json')}</button>
          </Show>
          <Show when={!baseline()?.source}>
            <button class="border" disabled={session.reading()} onClick={() => folder.click()}><FolderOpen/>{t('Previous folder')}</button>
          </Show>
          <Show when={baseline()}><button onClick={() => { select('Files'); session.clearComparison(props.current); }}>{t('Clear comparison')}</button></Show>
        </div>
        <Show when={session.reading() || session.running()}><p role="status">{t('Checking files…')}</p></Show>
        <Show when={session.problem() || session.failure()}><p role="alert">{session.problem() || session.failure()}</p></Show>
        <Show when={baseline() && !session.diff() && !session.running()}>
          <button class="border" onClick={() => session.run(props.current)}>{t('Run checks')}</button>
        </Show>
        <Show when={session.diff()} keyed>{diff => <>
          <div class="revision-metrics">
            <span>{t('File size')} <b>{size(diff.previous.bytes)} → {size(diff.current.bytes)}</b>{delta(diff.previous.bytes, diff.current.bytes)}</span>
            <span>{t('Atlas memory · RGBA8')} <b>{size(diff.previous.memory)} → {size(diff.current.memory)}</b>{delta(diff.previous.memory, diff.current.memory)}</span>
          </div>
          <div class="revision-actions">
            <For each={tabs}>{(key, i) => <button aria-pressed={tab() === key} onClick={() => select(key)}>
              {t(key)} {[diff.files.length, diff.api.length, baseline()?.data.visual?.length ?? 0][i()]}
            </button>}</For>
          </div>
          <div class="revision-content">
            <Show when={tab() === 'Files'}>
              <Show when={diff.files.some(f => f.kind === 'Missing')}><p>{t('The current delivery is partial. Missing files may still exist.')}</p></Show>
              <Show when={!diff.files.length}><p>{t('No file changes')}</p></Show>
              <For each={diff.files}>{item => {
                const path = item.next?.path ?? item.old!.path;
                const target = props.current.choices.includes(path) ? path : session.index().get(path)?.values().next().value;
                const detail = (file: typeof item.old, side: typeof diff.previous) => {
                  const image = file && side.sizes.get(file.path);
                  return size(file?.bytes) + (image ? ' · ' + image.width + '×' + image.height : '');
                };
                return <div class="revision-row">
                  <strong>{t(item.kind)}</strong>
                  <div>{item.kind === 'Moved' && item.old!.path + ' → '}{path}
                    <small>{detail(item.old, diff.previous)} → {detail(item.next, diff.current)}{delta(item.old?.bytes, item.next?.bytes)}</small>
                  </div>
                  <Show when={item.next && target}><button onClick={() => { modal.close(); props.navigate(target!); }}>{t('Open current')}</button></Show>
                </div>;
              }}</For>
            </Show>
            <Show when={tab() === 'Public API'}>
              <Show when={!diff.api.length}><p>{t('No API changes')}</p></Show>
              <For each={diff.api}>{row => <div class="revision-row">
                <strong classList={{ mismatch: !!row.left && !row.right }}>{t(!row.left && !row.right ? 'Unverified'
                  : !row.left ? 'Added' : row.right ? 'Modified' : row.name === 'Variant' && !session.report()?.complete ? 'Missing' : 'Removed')}</strong>
                <div>{publicName(row.name)}
                  <small>{row.key} {row.snapshot && ' · ' + row.snapshot.slice(0, 10)}</small>
                  <Show when={row.left || row.right}>{member(row.left)} → {member(row.right)}</Show></div>
              </div>}</For>
            </Show>
            <Show when={tab() === 'Previous comments'}>
              <div class="note-list"><For each={baseline()?.data.visual} fallback={<p>{t('No previous comments')}</p>}>{note => {
                const frame = frameTarget(baseline()!.data, session.report()!, note);
                return <article><img src={note.image} alt={note.id}/><div>
                  <b>{t(decisions[note.decision])}</b> · {note.id}<small>{caption(note)}</small><p>{note.note}</p>
                  <Show when={frame} fallback={<small>{t('Frame unavailable in this export.')}</small>}>
                    <button onClick={() => { modal.close(); props.restore(frame!); }}>{t('Open current frame')}</button>
                  </Show>
                </div></article>;
              }}</For></div>
            </Show>
            <Show when={tab() === 'Preview'}>
              <Show when={baseline()?.source} fallback={<p>{t('Add the previous folder to play both versions.')}</p>}>
                <PairedPreview {...props} />
              </Show>
            </Show>
          </div>
        </>}</Show>
      </Show>
    </dialog>
  </>;
};
