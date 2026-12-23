import { createMemo, createSignal, onCleanup } from 'solid-js';
import type { FrameNote } from '../core/schemas/visual.ts';
import type { Report, Status } from '../core/index.ts';
import type { optionsSchema } from '../core/schemas/options.ts';
import { owners, type LocalDelivery } from './delivery.ts';
import type { Suggestion } from './suggestions.ts';
import type { Revision } from '../core/schemas/revision.ts';
import type { differences } from './revisions.ts';
import { t } from './i18n.ts';
import type { Input, Request } from './review.worker.ts';

type Output = { report: Report; hints: Suggestion[]; diff?: ReturnType<typeof differences> } | { error: string };

/**
 * Scopes report state to a delivery, independently of the selected preview.
 *
 * Связывает состояние проверки с поставкой независимо от выбранного экспорта.
 */
export const createReview = () => {
  const [technical, setReport] = createSignal<Report>();
  const [notes, setNotes] = createSignal<FrameNote[]>([]);
  const [dirty, setDirty] = createSignal(false);
  const report = createMemo(() => {
    const data = technical();
    return data && notes().length ? { ...data, visual: notes() } : data;
  });
  const beforeUnload = (event: BeforeUnloadEvent) => {
    if (dirty()) event.preventDefault();
  };
  window.addEventListener('beforeunload', beforeUnload);
  onCleanup(() => window.removeEventListener('beforeunload', beforeUnload));
  const [hints, setHints] = createSignal<Suggestion[]>([]);
  const [running, setRunning] = createSignal(false);
  const [failure, setFailure] = createSignal('');
  const [options, setOptions] = createSignal<ReturnType<typeof optionsSchema.parse>>({});
  const [label, setLabel] = createSignal('');
  const [errors, setErrors] = createSignal(new Map<string, string>());
  const index = createMemo(() => {
    const result = technical();
    return result ? owners(result) : new Map<string, Set<string>>();
  });
  const statuses = createMemo(() => {
    const result = new Map<string, Status>();
    const rank = { mismatch: 3, unverified: 2, pass: 1, not_applicable: 0 };
    for (const row of technical()?.results ?? []) {
      for (const file of index().get(row.file) ?? []) {
        if (rank[row.status] > rank[result.get(file) ?? 'not_applicable']) result.set(file, row.status);
      }
    }
    return result;
  });
  const [baseline, setBaseline] = createSignal<{ data: Revision; source?: LocalDelivery; label: string; imported: boolean }>();
  const [diff, setDiff] = createSignal<ReturnType<typeof differences>>();
  const [reading, setReading] = createSignal(false);
  const [problem, setProblem] = createSignal('');
  let reader: Worker | undefined;
  const stopReading = () => {
    reader?.terminate();
    reader = undefined;
    setReading(false);
  };
  let worker: Worker | undefined;
  const cancel = () => {
    worker?.terminate();
    worker = undefined;
    setRunning(false);
  };
  let revision = 0;
  const reset = (keepNotes = false) => {
    if (!keepNotes) {
      setNotes([]);
      setDirty(false);
    }
    stopReading();
    setProblem('');
    setBaseline(undefined);
    revision++;
    cancel();
    setReport(undefined);
    setDiff(undefined);
    setHints([]);
    setErrors(new Map());
    setOptions({});
    setLabel('');
    setFailure('');
  };
  const run = (delivery: LocalDelivery) => {
    cancel();
    setFailure('');
    setReport(undefined);
    setDiff(undefined);
    setHints([]);
    setRunning(true);
    const stop = (reason: string) => {
      cancel();
      setFailure(reason);
    };
    try {
      const task = new Worker(new URL('./review.worker.ts', import.meta.url), { type: 'module' });
      worker = task;
      task.onerror = event => {
        if (task === worker) stop(event.message || 'Could not start checks.');
      };
      task.onmessage = ({ data }: MessageEvent<Output>) => {
        if (task !== worker) return;
        if ('error' in data) return stop(data.error);
        setReport(data.report);
        setDiff(data.diff);
        setHints(data.hints);
        cancel();
      };
      const previous = baseline()?.data;
      task.postMessage({ files: delivery.files, options: options(),
        previous: previous && { ...previous, visual: undefined } } satisfies Request);
    } catch (error) {
      stop(String(error));
    }
  };
  const configure = async (file?: File) => {
    const id = ++revision;
    const data = file ? JSON.parse(await file.text()) : {};
    const next = data && typeof data === 'object' && ['complete', 'source', 'runtime', 'variants'].some(k => k in data)
      ? { config: data } : data;
    const { optionsSchema } = await import('../core/schemas/options.ts');
    if (revision !== id) return;
    const parsed = optionsSchema.parse(next);
    reset(true);
    setOptions(parsed);
    setLabel(file?.name ?? '');
  };
  const clearComparison = (current: LocalDelivery) => {
    stopReading();
    setBaseline(undefined);
    setProblem('');
    run(current);
  };
  const compare = (current: LocalDelivery, input: LocalDelivery | File) => {
    stopReading();
    setProblem('');
    setReading(true);
    const fail = (message: string) => {
      setProblem(message);
      stopReading();
    };
    const invalid = t('Cannot read the previous version. Select an export folder or its report.json.');
    try {
      const task = new Worker(new URL('./review.worker.ts', import.meta.url), { type: 'module' });
      reader = task;
      task.onerror = () => { if (reader === task) fail(invalid); };
      task.onmessage = ({ data }: MessageEvent<Revision | null>) => {
        if (reader !== task) return;
        if (!data) return fail(invalid);
        const prior = baseline();
        if (prior && prior.data.snapshot !== data.snapshot) {
          return fail(t('The folder and report differ. Clear the comparison to choose another version.'));
        }
        stopReading();
        if (prior && !(input instanceof File)) {
          setBaseline({ ...prior, source: input });
          return;
        }
        setBaseline(input instanceof File ? { data, imported: true, label: input.name, source: prior?.source }
          : { data, imported: false, source: input, label: input.root });
        run(current);
      };
      task.postMessage(input instanceof File ? { report: input }
        : { files: input.files, config: options().config } satisfies Input);
    } catch {
      fail(invalid);
    }
  };
  onCleanup(stopReading);
  onCleanup(cancel);
  return {
    compare, clearComparison, baseline, diff, reading, problem, setProblem, stopReading,
    report, hints, index, statuses, running, failure, setFailure, errors, setErrors,
    run, cancel, reset, options, label, configure, notes, dirty,
    replaceNotes(items: FrameNote[], modified = true) {
      setNotes(items);
      setDirty(modified);
    },
    saved() { setDirty(false); },
  };
};

export type ReviewSession = ReturnType<typeof createReview>;
