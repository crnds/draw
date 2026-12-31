import clsx from "clsx";
import { useEffect, useMemo } from "react";
import { createPortal } from "react-dom";

import { isInputLike, KEYS } from "@excalidraw/common";

import { useCreatePortalContainer } from "../hooks/useCreatePortalContainer";
import { useKeyboardInsets } from "../hooks/useKeyboardInsets";

import "./Modal.scss";

import type { AppState } from "../types";

export const Modal: React.FC<{
  className?: string;
  children: React.ReactNode;
  maxWidth?: number;
  onCloseRequest(): void;
  labelledBy: string;
  theme?: AppState["theme"];
  closeOnClickOutside?: boolean;
}> = (props) => {
  const { closeOnClickOutside = true } = props;
  const modalRoot = useCreatePortalContainer({
    className: "excalidraw-modal-container",
  });

  const keyboardInsets = useKeyboardInsets(modalRoot);
  useEffect(() => {
    if (!modalRoot || !keyboardInsets) {
      return;
    }
    // the dialog got shorter: its focused field may be scrolled out of it
    const { activeElement } = modalRoot.ownerDocument;
    if (isInputLike(activeElement) && modalRoot.contains(activeElement)) {
      activeElement.scrollIntoView({ block: "nearest" });
    }
  }, [modalRoot, keyboardInsets]);

  const animationsDisabled = useMemo(
    () =>
      modalRoot?.ownerDocument.body.classList.contains(
        "excalidraw-animations-disabled",
      ) ?? false,
    [modalRoot],
  );

  if (!modalRoot) {
    return null;
  }

  const handleKeydown = (event: React.KeyboardEvent) => {
    if (event.key === KEYS.ESCAPE) {
      event.preventDefault();
      event.nativeEvent.stopImmediatePropagation();
      event.stopPropagation();
      props.onCloseRequest();
    }
  };

  return createPortal(
    <div
      className={clsx("Modal", props.className, {
        "animations-disabled": animationsDisabled,
        "Modal--above-keyboard": keyboardInsets,
      })}
      style={
        keyboardInsets
          ? { top: keyboardInsets.top, bottom: keyboardInsets.bottom }
          : undefined
      }
      role="dialog"
      aria-modal="true"
      onKeyDown={handleKeydown}
      aria-labelledby={props.labelledBy}
    >
      <div
        className="Modal__background"
        onClick={closeOnClickOutside ? props.onCloseRequest : undefined}
      />
      <div
        className="Modal__content"
        style={{ "--max-width": `${props.maxWidth}px` }}
        tabIndex={0}
      >
        {props.children}
      </div>
    </div>,
    modalRoot,
  );
};
