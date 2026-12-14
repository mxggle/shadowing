import { useEffect, type RefObject } from "react";

// How many popovers are open. While any is, <html data-menu> is set and the cards in the top-right corner
// (update notice, the 3-day question; class `corner-card`) step aside: they are fixed above everything and
// would otherwise cover the top of a menu, which then can't be clicked (feedback #10).
let openMenus = 0;

/** Marks a popover as open while `open` is true (see `corner-card` in index.css). */
export function useMenuOpen(open: boolean) {
  useEffect(() => {
    if (!open) return;
    openMenus += 1;
    document.documentElement.dataset.menu = "";
    return () => {
      openMenus -= 1;
      if (openMenus === 0) delete document.documentElement.dataset.menu;
    };
  }, [open]);
}

/**
 * Closes a popover on Esc or a click outside `root`. Esc is caught in the
 * capture phase so it closes the popover instead of also clearing the loop.
 */
export function useDismiss(open: boolean, close: () => void, root: RefObject<HTMLElement | null>) {
  useMenuOpen(open);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.preventDefault();
      e.stopImmediatePropagation();
      close();
    };
    const onPointer = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open, close, root]);
}
