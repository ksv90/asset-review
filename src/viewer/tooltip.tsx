import { onCleanup, onMount } from 'solid-js';

/**
 * Shows a shared popover for hovered or keyboard-focused controls, including in fullscreen.
 *
 * Показывает общую подсказку при наведении или фокусе с клавиатуры, в том числе на весь экран.
 */
export const Tooltip = () => {
  let bubble!: HTMLDivElement;
  let active: HTMLElement | undefined;
  let timer: number;

  const hide = () => {
    window.clearTimeout(timer);
    active = undefined;
    bubble.hidePopover();
  };

  const show = (event: PointerEvent | FocusEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const control = target.closest<HTMLElement>('a[aria-label], button[aria-label], input[aria-label], select[aria-label], [data-tip]');
    if (!control || control === active) return;
    if ('pointerType' in event && (event.pointerType === 'touch' || event.buttons)) return;
    if (event.type === 'focusin' && !control.matches(':focus-visible')) return;
    hide();
    active = control;
    timer = window.setTimeout(() => {
      if (!control.isConnected) return;
      bubble.textContent = control.dataset.tip || control.ariaLabel;
      bubble.showPopover();
      const rect = control.getBoundingClientRect();
      const { width, height } = bubble.getBoundingClientRect();
      const center = rect.left + (rect.width - width) / 2;
      const below = rect.bottom + 8;
      bubble.style.left = Math.max(8, Math.min(center, innerWidth - width - 8)) + 'px';
      bubble.style.top = (below + height <= innerHeight - 8 ? below : rect.top - height - 8) + 'px';
    }, 250);
  };

  const leave = (event: PointerEvent | FocusEvent) => {
    if (event.relatedTarget instanceof Node && active?.contains(event.relatedTarget)) return;
    hide();
  };

  onMount(() => {
    const controller = new AbortController();
    const { signal } = controller;
    document.addEventListener('pointerover', show, { signal });
    document.addEventListener('pointerout', leave, { signal });
    document.addEventListener('focusin', show, { signal });
    document.addEventListener('focusout', leave, { signal });
    for (const type of ['pointerdown', 'keydown', 'scroll', 'resize', 'blur']) {
      window.addEventListener(type, hide, { signal, capture: true });
    }
    onCleanup(() => {
      controller.abort();
      window.clearTimeout(timer);
    });
  });

  return <div ref={bubble} popover="manual" role="tooltip" class="tooltip"/>;
};
