import { saveReport } from './export.ts';
import { diagnostic, findingText } from './diagnostics.ts';
import { t } from './i18n.ts';
import { createMemo, createSignal, For, Show } from 'solid-js';
import { ChevronRight, CircleAlert, CircleCheck, CircleHelp, Download, Folder, Search, X } from 'lucide-solid';
import type { Status } from '../core/index.ts';
import { type Branch, type LocalDelivery, target, tree } from './delivery.ts';
import type { ReviewSession } from './review.ts';

export type Navigate = (file: string, focus?: { clip?: string; skin?: string }) => void;
type Panel = { review: ReviewSession; path: string; navigate: Navigate };

/**
 * Renders nested export paths. Failed previews remain selectable for diagnosis.
 *
 * Показывает вложенные пути. Экспорты с ошибками можно выбрать для диагностики.
 */
export const Assets = (props: Panel & { delivery: LocalDelivery }) => {
  const [query, setQuery] = createSignal('');
  const [onlyChanges, setOnlyChanges] = createSignal(false);
  const choices = createMemo(() => {
    const diff = props.review.diff();
    return diff && onlyChanges() ? props.delivery.choices.filter(path => diff.changed.has(path)) : props.delivery.choices;
  });
  const branches = createMemo(() => tree(choices(), query()));
  const branch = (node: Branch) => <>
    <For each={[...node.folders]}>{([name, child]) =>
      <details open>
        <summary><ChevronRight/><Folder/>{name}</summary>
        <div class="nested">{branch(child)}</div>
      </details>}
    </For>
    <For each={node.files}>{file => {
      const error = () => {
        const problem = props.review.errors().get(file);
        if (problem || /\.png$/i.test(file)) return problem;
        const atlas = props.review.options().config?.variants[file]?.atlas ?? file.replace(/\.[^.]+$/, '.atlas');
        if (!props.delivery.files.has(atlas)) return 'Missing ' + atlas;
      };
      const status = () => error() ? 'mismatch' : props.review.statuses().get(file);
      return <button class="leaf" title={error() ? diagnostic(error()!) : file} aria-current={props.path === file}
        onClick={() => props.navigate(file)}>
        <span>{file.split('/').at(-1)}</span>
        <Show when={status() === 'mismatch'}><CircleAlert class="mismatch"/></Show>
        <Show when={status() === 'pass'}><CircleCheck class="pass"/></Show>
        <Show when={status() === 'unverified'}><CircleHelp class="unverified"/></Show>
      </button>;
    }}</For>
  </>;
  return <div class="assets">
    <h2>{t('Assets')} <small>{choices().length}</small></h2>
    <label class="search"><Search/><input type="search" placeholder={t('Search assets')} value={query()}
      onInput={e => setQuery(e.currentTarget.value)}/></label>
    <Show when={props.review.diff()}>
      <label class="only-changes"><input type="checkbox" checked={onlyChanges()}
        onChange={e => setOnlyChanges(e.currentTarget.checked)}/>{t('Changes only')}</label>
    </Show>
    <div class="branches">
      <Show when={branches().files.length || branches().folders.size} fallback={<p>{t('No matches')}</p>}>
        {branch(branches())}
      </Show>
    </div>
  </div>;
};

const tabs = { mismatch: 'Problems', unverified: 'Unverified', pass: 'Passed', not_applicable: 'N/A' } as const;


/**
 * Keeps recommendations and global findings separate from per-export failures.
 *
 * Отделяет рекомендации и общие замечания от ошибок отдельных экспортов.
 */
export const Findings = (props: Panel & { close: () => void }) => {
  const session = props.review;
  const [selected, setSelected] = createSignal(false);
  const [tab, setTab] = createSignal<Status | 'ideas'>('mismatch');
  const rows = createMemo(() => (session.report()?.results ?? []).filter(row => {
    const paths = session.index().get(row.file);
    return !selected() || !paths || paths.has(props.path);
  }));
  const hints = createMemo(() => session.hints().filter(group => {
    return !selected() || group.matches.some(item => item.file === props.path);
  }));
  return <div class="findings">
    <div class="tabs">
      <For each={Object.keys(tabs) as Status[]}>{key =>
        <button aria-pressed={tab() === key} onClick={() => setTab(key)}>
          {t(tabs[key])} <small class={key}>{rows().filter(row => row.status === key).length}</small>
        </button>}
      </For>
      <button aria-pressed={tab() === 'ideas'} onClick={() => setTab('ideas')}>{t('Suggestions')} {hints().length}</button>
      <label><input type="checkbox" checked={selected()} onChange={e => setSelected(e.currentTarget.checked)}/>
        {t('Selected + global')}</label>
      <button aria-label={t('Download report.json')} disabled={!session.report()} onClick={() => {
        saveReport(session.report()!);
        session.saved();
      }}>
        <Download/>{t('Report')}
      </button>
      <button aria-label={t('Hide results')} onClick={props.close}><X/></button>
    </div>
    <div class="rows">
      <Show when={session.failure()}><p role="alert">{diagnostic(session.failure())}</p></Show>
      <Show when={!session.running()} fallback={<p role="status">{t('Checking the delivery…')}</p>}>
        <Show when={session.report()} fallback={<p>{t('Run checks to review the entire delivery.')}</p>}>
          <Show when={tab() !== 'ideas'} fallback={
            <div class="suggestions">
              <p>{t('JSON timeline similarities only. Confirm visually before changing an export.')}</p>
              <For each={hints()} fallback={<p>{t('No matching groups.')}</p>}>{group =>
                <div>{diagnostic(group.reason)}
                  <For each={group.matches}>{item =>
                    <button onClick={() => props.navigate(item.file, { clip: item.clip })}>{item.file} · {item.clip}</button>}
                  </For>
                </div>}
              </For>
            </div>
          }>
            <For each={rows().filter(row => row.status === tab())} fallback={<p>{t('No results in this category.')}</p>}>{row => {
              const matches = session.index().get(row.file);
              const path = () => matches?.size === 1 ? [...matches][0] : matches?.has(props.path) ? props.path : undefined;
              return <button class="row" disabled={!path()} onClick={() => {
                const file = path();
                if (file) props.navigate(file, target(row));
              }}>
                <strong class={row.status}>{row.check}</strong>
                <span>{row.file === '.' ? t('Delivery') : row.file}</span>
                <span title={row.detail}>{findingText(row)}</span>
              </button>;
            }}</For>
          </Show>
        </Show>
      </Show>
    </div>
  </div>;
};

/**
 * Resizes a dock by pointer or arrow keys. The caller clamps the available space.
 *
 * Меняет размер панели мышью или стрелками. Ограничения задаёт родитель.
 */
export const Divider = (props: { side: 'left' | 'right' | 'bottom'; size: number; resize: (size: number) => void }) => {
  const bottom = props.side === 'bottom';
  const sign = props.side === 'left' ? 1 : -1;
  let start = 0;
  const coord = (e: PointerEvent) => bottom ? e.clientY : e.clientX;
  return <div class="divider" role="separator" tabindex="0" aria-label={t(`Resize ${props.side}`)}
    aria-orientation={bottom ? 'horizontal' : 'vertical'} aria-valuenow={props.size}
    onPointerDown={e => {
      start = props.size - sign * coord(e);
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) props.resize(start + sign * coord(e));
    }}
    onKeyDown={e => {
      const [less, more] = bottom ? ['ArrowUp', 'ArrowDown'] : ['ArrowLeft', 'ArrowRight'];
      if (e.key === less || e.key === more) {
        e.preventDefault();
        props.resize(props.size + (e.key === less ? -16 : 16) * sign);
      }
    }}/>;
};
