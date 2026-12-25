import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), video[controls], audio[controls], [tabindex="0"]';
const openDialogs: HTMLElement[] = [];

/**
 * Keyboard behaviour for an overlay: focus moves in on open and back on close,
 * Tab stays inside, and Escape closes only the topmost overlay.
 * Attach the ref to an element with `role="dialog"` and `tabIndex={-1}`.
 */
export function useDialog<T extends HTMLElement>(isOpen: boolean, onClose: () => void) {
  const ref = useRef<T>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  useEffect(() => {
    const dialog = ref.current;
    if (!isOpen || !dialog) return;
    const previous = document.activeElement;
    openDialogs.push(dialog);
    dialog.focus({ preventScroll: true });

    // Players have several controls behind one element, so only the browser knows
    // when Tab leaves them. Focus that ends up outside is then brought back.
    let leavingPlayer: 'forwards' | 'backwards' | undefined;
    // Controls for another screen size are in the page but cannot take focus.
    const isVisible = (element: HTMLElement) => {
      for (let node: Element | null = element; node; node = node.parentElement) if (getComputedStyle(node).display === 'none') return false;
      return true;
    };
    const focusables = () => [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(isVisible);
    const onFocusIn = (event: FocusEvent) => {
      if (!leavingPlayer || openDialogs[openDialogs.length - 1] !== dialog || dialog.contains(event.target as Node)) return;
      const items = focusables();
      (leavingPlayer === 'forwards' ? items[0] : items[items.length - 1])?.focus();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== dialog) return;
      if (event.key === 'Escape') {
        if (event.defaultPrevented) return;
        event.preventDefault();
        close.current();
      } else if (event.key === 'Tab') {
        const items = focusables();
        const active = document.activeElement;
        leavingPlayer = undefined;
        if (active instanceof HTMLMediaElement && dialog.contains(active)) {
          leavingPlayer = event.shiftKey ? 'backwards' : 'forwards';
          return;
        }
        const outside = !dialog.contains(active) || active === dialog;
        const target = event.shiftKey
          ? (outside || active === items[0]) && items[items.length - 1]
          : (!dialog.contains(active) || active === items[items.length - 1]) && items[0];
        if (target) {
          event.preventDefault();
          target.focus();
        }
      }
    };
    // Some controls inside a player keep Escape to themselves, so it is caught on the way in.
    const onPlayerEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && event.target instanceof HTMLMediaElement && !document.fullscreenElement) onKeyDown(event);
    };
    document.addEventListener('keydown', onPlayerEscape, true);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onPlayerEscape, true);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      openDialogs.splice(openDialogs.indexOf(dialog), 1);
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true });
    };
  }, [isOpen]);

  return ref;
}
