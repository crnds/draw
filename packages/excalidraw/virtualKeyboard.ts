import { isInputLike } from "@excalidraw/common";
import { clamp } from "@excalidraw/math";

import type React from "react";

/**
 * The least height (px) taken from the layout viewport that counts as a
 * virtual keyboard: more than a browser's collapsing address bar and
 * toolbars, less than the shortest keyboard.
 */
const MIN_KEYBOARD_HEIGHT = 120;

/** how long (ms) after its last move a virtual keyboard counts as at rest */
export const KEYBOARD_SETTLE_TIMEOUT = 100;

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
    // (a slide shows in `offsetTop`, or as a scrolled page, or as both)
    top: clamp(offsetTop - top, 0, height),
    bottom: clamp(bottom - (offsetTop + visualViewport.height), 0, height),
  };
};

/**
 * Slides the page back to where it was before the browser revealed the focused
 * field, for an editor which keeps the field in view on its own. Leaves a page
 * alone which scrolls by itself: its position is the user's.
 */
export const undoKeyboardSlide = (ownerWindow: Window) => {
  const root = ownerWindow.document.documentElement;
  const isScrollable =
    root.scrollHeight > root.clientHeight + 1 &&
    ownerWindow.getComputedStyle(root).overflowY !== "hidden";
  if (
    !isScrollable &&
    (ownerWindow.scrollY || ownerWindow.visualViewport?.offsetTop)
  ) {
    ownerWindow.scrollTo(0, 0);
  }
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

/**
 * For the `mousedown` on a control: keeps the focus, and with it the virtual
 * keyboard, in the text editor. Fields can still take the focus.
 */
export const keepFocusInTextEditor = (event: React.MouseEvent) => {
  const { activeElement } = event.currentTarget.ownerDocument;
  if (
    activeElement?.classList.contains("excalidraw-wysiwyg") &&
    !isInputLike(event.target)
  ) {
    event.preventDefault();
  }
};
