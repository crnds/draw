import { clamp } from "@excalidraw/math";

/**
 * The least height (px) taken from the layout viewport that counts as a
 * virtual keyboard: more than a browser's collapsing address bar and
 * toolbars, less than the shortest keyboard.
 */
const MIN_KEYBOARD_HEIGHT = 120;

export type KeyboardInsets = {
  /** how much of the editor's top is out of view: iOS slides the page up to
   * reveal the focused field */
  top: number;
  /** how much of the editor's bottom the keyboard covers */
  bottom: number;
};

/**
 * What an open virtual keyboard leaves out of view of the editor, in px;
 * `null` when there's none, or when the browser shrinks the page for it (the
 * editor then fits above it on its own).
 */
export const getKeyboardInsets = (
  container: HTMLElement,
): KeyboardInsets | null => {
  const ownerDocument = container.ownerDocument;
  const visualViewport = ownerDocument.defaultView?.visualViewport;
  if (
    !visualViewport ||
    // pinch-zoomed: the visual viewport is smaller without a keyboard, too
    visualViewport.scale > 1.01 ||
    ownerDocument.documentElement.clientHeight - visualViewport.height <
      MIN_KEYBOARD_HEIGHT
  ) {
    return null;
  }
  const { top, bottom, height } = container.getBoundingClientRect();
  const { offsetTop } = visualViewport;
  return {
    // no more than the page was slid by: an editor may start above the
    // viewport on its own, in a scrolled page
    top: clamp(offsetTop - top, 0, offsetTop),
    bottom: clamp(bottom - (offsetTop + visualViewport.height), 0, height),
  };
};

/** Calls back whenever `getKeyboardInsets` may have changed. */
export const onKeyboardInsetsChange = (
  ownerWindow: Window,
  callback: () => void,
) => {
  const visualViewport = ownerWindow.visualViewport;
  visualViewport?.addEventListener("resize", callback);
  visualViewport?.addEventListener("scroll", callback);
  return () => {
    visualViewport?.removeEventListener("resize", callback);
    visualViewport?.removeEventListener("scroll", callback);
  };
};
