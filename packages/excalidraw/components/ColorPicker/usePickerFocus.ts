import { useCallback } from "react";

import { useEditorInterface } from "../App.context";

/**
 * Focuses a part of the color picker, for its keyboard shortcuts — unless
 * text is being typed on a touch screen: taking the focus from the text
 * editor would close the virtual keyboard.
 */
export const usePickerFocus = () => {
  const { isTouchScreen } = useEditorInterface();
  return useCallback(
    (element: HTMLElement | null) => {
      const activeElement = element?.ownerDocument.activeElement;
      if (
        isTouchScreen &&
        activeElement?.classList.contains("excalidraw-wysiwyg")
      ) {
        return;
      }
      element?.focus();
    },
    [isTouchScreen],
  );
};
