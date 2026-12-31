import { useLayoutEffect, useState } from "react";

import { useExcalidrawContainer } from "../components/App.context";
import { getKeyboardInsets, onKeyboardInsetsChange } from "../virtualKeyboard";

import type { KeyboardInsets } from "../virtualKeyboard";

/** see `getKeyboardInsets`; of the editor, or of another element given */
export const useKeyboardInsets = (
  element?: HTMLElement | null,
): KeyboardInsets | null => {
  const { container: editorContainer } = useExcalidrawContainer();
  const container = element ?? editorContainer;
  const [insets, setInsets] = useState<KeyboardInsets | null>(null);

  useLayoutEffect(() => {
    const ownerWindow = container?.ownerDocument.defaultView;
    if (!container || !ownerWindow) {
      return;
    }
    const update = () => {
      const next = getKeyboardInsets(container);
      setInsets((prev) =>
        prev?.top === next?.top && prev?.bottom === next?.bottom ? prev : next,
      );
    };
    update();
    return onKeyboardInsetsChange(ownerWindow, update);
  }, [container]);

  return insets;
};
