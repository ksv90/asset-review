import { createMemo, createSignal, onCleanup, Show } from 'solid-js';
import { Copy, Download, Share2, X } from 'lucide-solid';
import { t } from './i18n.ts';
import { download } from './export.ts';

type Props = { register: (show: (prepare: () => Promise<File>) => void) => void };

/**
 * Prepares a file before the share gesture so the browser still has user activation.
 *
 * Готовит файл до нажатия кнопки отправки, чтобы браузер сохранил жест пользователя.
 */
export const ShareDialog = (props: Props) => {
  let dialog!: HTMLDialogElement;
  let generation = 0;
  const [file, setFile] = createSignal<File>();
  const [url, setUrl] = createSignal('');
  const [error, setError] = createSignal<Parameters<typeof t>[0]>();
  const [copied, setCopied] = createSignal(false);
  const [sending, setSending] = createSignal(false);
  const clear = () => {
    generation++;
    if (url()) URL.revokeObjectURL(url());
    setUrl('');
    setFile(undefined);
    setError(undefined);
    setCopied(false);
    setSending(false);
  };
  onCleanup(clear);
  props.register(async prepare => {
    clear();
    const id = generation;
    dialog.showModal();
    try {
      const prepared = await prepare();
      if (generation !== id) return;
      setUrl(URL.createObjectURL(prepared));
      setFile(prepared);
    } catch {
      if (generation === id) setError('Could not prepare the file.');
    }
  });
  const canShare = createMemo(() => {
    const item = file();
    if (!item || typeof navigator.share !== 'function') return false;
    try {
      return navigator.canShare?.({ files: [item] }) ?? false;
    } catch {
      return false;
    }
  });
  const send = async (item: File) => {
    setSending(true);
    setError(undefined);
    try {
      await navigator.share({ files: [item] });
      if (file() === item) dialog.close();
    } catch (reason) {
      if (file() === item && !(reason instanceof DOMException && reason.name === 'AbortError')) {
        setError('Sharing failed. Download the file and attach it to your message.');
      }
    } finally {
      if (file() === item) setSending(false);
    }
  };
  const copy = async (item: File) => {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': item })]);
      if (file() === item) setCopied(true);
    } catch {
      if (file() === item) setError('Could not copy the image. Download the file instead.');
    }
  };
  return <dialog class="notes share-dialog" ref={dialog} aria-labelledby="share-title" onClose={clear}>
    <div class="notes-head">
      <h2 id="share-title">{t('Share')}</h2>
      <button aria-label={t('Close')} onClick={() => dialog.close()}><X/></button>
    </div>
    <Show when={error()}>{message => <p role="alert">{t(message())}</p>}</Show>
    <Show when={file()} keyed fallback={!error() && <p role="status">{t('Preparing file…')}</p>}>{item => <>
      <p>{item.name}</p>
      <Show when={item.type === 'image/png'} fallback={<p>{t('The PDF includes the checks and all saved frame notes and screenshots.')}</p>}>
        <img src={url()} alt={item.name}/>
      </Show>
      <p>{canShare()
        ? t('Choose Telegram in the share menu. If it is missing, download the file and attach it in the chat.')
        : t('To send via Telegram, download the file and attach it in the chat.')}</p>
      <fieldset disabled={sending()}>
        <Show when={canShare()}>
          <button class="primary" onClick={() => void send(item)}><Share2/>{t('Share')}</button>
        </Show>
        <button class={canShare() ? 'border' : 'primary'} onClick={() => download(item.name, item)}>
          <Download/>{t('Download file')}
        </button>
        <Show when={item.type === 'image/png' && typeof navigator.clipboard?.write === 'function' && typeof ClipboardItem !== 'undefined'}>
          <button class="border" onClick={() => void copy(item)}><Copy/>{t(copied() ? 'Copied' : 'Copy image')}</button>
        </Show>
      </fieldset>
    </>}</Show>
  </dialog>;
};
