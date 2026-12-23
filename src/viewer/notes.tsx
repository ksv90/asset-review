import { createSignal, For, Show } from 'solid-js';
import { ShareDialog } from './share-dialog.tsx';
import { frameFile } from './share.ts';
import { Share2, Camera, Download, FileUp, Printer, X } from 'lucide-solid';
import type { FrameNote } from '../core/schemas/visual.ts';
import type { ReviewSession } from './review.ts';
import { numberText, t } from './i18n.ts';
import { diagnostic } from './diagnostics.ts';
import { printReport, saveArchive, saveReport } from './export.ts';

/**
 * Maps current and historical frame decisions to translation keys.
 *
 * Связывает решения по текущим и прежним кадрам с ключами перевода.
 */
export const decisions = {
  question: 'Comments', mismatch: 'Issue', pass: 'Verified', unverified: 'Unverified', not_applicable: 'N/A',
} as const;

/**
 * Formats a frame location using the active language.
 *
 * Форматирует данные кадра на выбранном языке.
 */
export const caption = (note: FrameNote) => {
  return [note.file, note.clip, note.skin, numberText(note.time, 3) + ' ' + t('s')].filter(Boolean).join(' · ');
};

type Props = {
  review: ReviewSession;
  ready: () => void;
  restore: (note: FrameNote) => void;
  register: (show: (frame?: FrameNote) => void) => void;
};

/**
 * Holds a single editable draft. A screenshot remains attached to its original ID when edited.
 *
 * Хранит один редактируемый черновик. При правке снимок сохраняет исходный код замечания.
 */
export const Notes = (props: Props) => {
  const session = props.review;
  const [draft, setDraft] = createSignal<FrameNote>();
  const [text, setText] = createSignal('');
  const [decision, setDecision] = createSignal<FrameNote['decision']>('question');
  const [error, setError] = createSignal<Parameters<typeof t>[0]>();
  const [busy, setBusy] = createSignal(false);
  let share!: (prepare: () => Promise<File>) => void;
  let dialog!: HTMLDialogElement;
  let input!: HTMLInputElement;
  const edit = (note?: FrameNote) => {
    setError(undefined);
    setText(note?.note ?? '');
    setDecision(note?.decision ?? 'question');
    setDraft(note);
  };
  props.register(frame => {
    edit(frame);
    dialog.showModal();
    props.ready();
  });
  const close = () => {
    const current = draft();
    if (current) {
      if ((text() !== current.note || decision() !== current.decision) && !confirm(t('Discard this draft?'))) return;
      edit();
    } else dialog.close();
  };
  const shareFrame = (note: FrameNote) => share(() => frameFile(note,
    note.id + ' · ' + t(decisions[note.decision]), caption(note)));
  const withEdits = (frame: FrameNote) => ({ ...frame, note: text().trim(), decision: decision() });
  const submit = () => {
    const current = draft();
    if (!current || !text().trim() || !session.report()) return;
    const updated = withEdits(current);
    const notes = session.notes().slice();
    const index = notes.findIndex(item => item.id === current.id);
    if (index === -1) notes.push(updated);
    else notes[index] = updated;
    session.replaceNotes(notes);
    edit();
  };
  const restore = async (file: File) => {
    const report = session.report();
    if (!report) return;
    setBusy(true);
    setError(undefined);
    try {
      const { readNotes } = await import('../core/visual.ts');
      const data = JSON.parse(await file.text());
      const notes = readNotes(report, data);
      if (session.notes().length && !confirm(t('Replace current notes with the imported notes?'))) return;
      session.replaceNotes(notes, false);
    } catch (reason) {
      setError(reason instanceof Error && reason.message === 'Different delivery snapshot'
        ? 'Report belongs to a different delivery.' : 'Invalid visual report.');
    } finally {
      setBusy(false);
    }
  };
  const output = async (kind: 'json' | 'zip' | 'pdf') => {
    const report = session.report();
    if (!report) return;
    setBusy(true);
    setError(undefined);
    try {
      if (kind === 'zip') await saveArchive(report);
      if (kind === 'pdf') await printReport(report);
      if (kind === 'json') {
        saveReport(report);
        session.saved();
      }
    } catch {
      setError('Could not export the report.');
    } finally {
      setBusy(false);
    }
  };
  return <dialog class="notes" ref={dialog} aria-labelledby="notes-title"
    onCancel={e => { e.preventDefault(); if (!busy()) close(); }}>
    <ShareDialog register={show => { share = show; }}/>
    <div class="notes-head">
      <h2 id="notes-title">{draft() ? t('Review a frame') : t('Frame notes')}</h2>
      <small>{session.report() && t('Snapshot') + ' ' + session.report()!.snapshot.slice(0, 12)}</small>
      <button disabled={busy()} aria-label={t('Close')} onClick={close}><X/></button>
    </div>
    <Show when={session.running()}><p role="status">{t('Checking the delivery…')}</p></Show>
    <Show when={session.failure()}><div role="alert">
      {diagnostic(session.failure())}<button onClick={props.ready}>{t('Retry')}</button>
    </div></Show>
    <Show when={error()}>{reason => <p role="alert">{t(reason())}</p>}</Show>
    <Show when={draft()} keyed fallback={<>
      <div class="note-list">
        <For each={session.notes()} fallback={<p>{t('Select a frame using the camera above the preview.')}</p>}>{note =>
          <article>
            <button class="thumb" aria-label={t('Open frame')} onClick={() => { dialog.close(); props.restore(note); }}>
              <img src={note.image} alt={note.id}/>
            </button>
            <div>
              <b>{note.id} · {t(decisions[note.decision])}</b>
              <small>{caption(note)}</small>
              <p>{note.note}</p>
              <button onClick={() => { dialog.close(); props.restore(note); }}>{t('Open frame')}</button>
              <button onClick={() => shareFrame(note)}><Share2/>{t('Share')}</button>
              <button onClick={() => edit(note)}>{t('Edit')}</button>
              <button onClick={() => {
                if (confirm(t('Delete this note and screenshot?'))) {
                  session.replaceNotes(session.notes().filter(item => item.id !== note.id));
                }
              }}>{t('Delete')}</button>
            </div>
          </article>}
        </For>
      </div>
      <input type="file" hidden accept=".json" ref={input} onChange={event => {
        const file = event.currentTarget.files?.[0];
        if (file) void restore(file);
        event.currentTarget.value = '';
      }}/>
      <fieldset disabled={busy() || !session.report()}>
        <button class="border" onClick={() => input.click()}><FileUp/>{t('Import report')}</button>
        <button class="primary" onClick={() => void output('json')}><Download/>{t('Save JSON')}</button>
        <button class="border" onClick={() => void output('zip')}>{t('Markdown + PNG')}</button>
        <button class="border" onClick={() => void output('pdf')}><Printer/>{t('Print / PDF')}</button>
        <button class="border" onClick={() => {
          const report = session.report();
          if (report) share(async () => (await import('./pdf.ts')).reportFile(report));
        }}><Share2/>{t('Share PDF')}</button>
      </fieldset>
      <small>{t('Save JSON to reopen these notes with the same files.')} {t('Print and Markdown summaries use Russian.')}</small>
    </>}>{frame =>
      <form onSubmit={e => { e.preventDefault(); submit(); }}>
        <img src={frame.image} alt={frame.id}/>
        <small>{caption(frame)}</small>
        <label>{t('Decision')}
          <select value={decision()} onChange={e => setDecision(e.currentTarget.value as FrameNote['decision'])}>
            <For each={Object.keys(decisions) as FrameNote['decision'][]}>{key =>
              <option value={key} selected={key === decision()}>{t(decisions[key])}</option>}
            </For>
          </select>
        </label>
        <label>{t('Comment')}
          <textarea autofocus required maxlength="2000" value={text()} placeholder={t('What did you see? What needs clarification?')}
            onInput={e => setText(e.currentTarget.value)}/>
        </label>
        <div>
          <button class="border share-frame" type="button" onClick={() => shareFrame(withEdits(frame))}>
            <Share2/>{t('Share')}
          </button>
          <button type="button" onClick={close}>{t('Cancel')}</button>
          <button class="primary" disabled={!session.report() || !text().trim()}><Camera/>{t('Save note')}</button>
        </div>
      </form>}
    </Show>
  </dialog>;
};
