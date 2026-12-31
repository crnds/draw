import clsx from "clsx";
import React, { useEffect, useState } from "react";

import {
  isElbowArrow,
  isImageElement,
  isLinearElement,
  isStickyNoteElement,
  isTextElement,
} from "@excalidraw/element";

import { actionFinalize } from "../actions";
import { t } from "../i18n";

import { useApp, useEditorInterface } from "./App.context";

import "./TouchActions.scss";

import type { ActionManager } from "../actions/manager";
import type { AppClassProperties, UIAppState } from "../types";

/** what holding Shift does to what's being drawn or is selected, if anything */
const getShiftLabel = (appState: UIAppState, app: AppClassProperties) => {
  if (
    appState.viewModeEnabled ||
    appState.editingTextElement ||
    appState.croppingElementId ||
    appState.openDialog
  ) {
    return null;
  }

  switch (appState.activeTool.type) {
    case "line":
      return t("labels.snapAngle");
    case "arrow":
      return appState.currentItemArrowType === "elbow"
        ? null
        : t("labels.snapAngle");
    case "rectangle":
    case "diamond":
    case "ellipse":
    case "frame":
      return t("labels.keepProportions");
    case "selection":
    case "lasso":
      break;
    default:
      return null;
  }

  const elements = app.scene
    .getSelectedElements(appState)
    .filter((element) => !element.locked);
  // (text always keeps its proportions)
  if (!elements.length || elements.every(isTextElement)) {
    return null;
  }
  if (elements.length === 1) {
    const [element] = elements;
    if (isElbowArrow(element)) {
      return null;
    }
    if (isLinearElement(element)) {
      return t("labels.snapAngle");
    }
    // these keep their proportions unless Shift is held
    if (isImageElement(element) || isStickyNoteElement(element)) {
      return t("labels.resizeFreely");
    }
  }
  return t("labels.keepProportions");
};

/**
 * What to offer on a touch screen in place of the keys there aren't:
 * finishing a line drawn point by point, and holding Shift.
 */
export const useTouchActions = (
  appState: UIAppState,
  actionManager: ActionManager,
): React.ReactNode => {
  const app = useApp();
  const { isTouchScreen } = useEditorInterface();
  const [isShiftLocked, setIsShiftLocked] = useState(false);

  const isTouch = isTouchScreen && !appState.zenModeEnabled;
  const shiftLabel = isTouch ? getShiftLabel(appState, app) : null;

  // each kind of what's drawn or selected starts with it off
  useEffect(() => {
    setIsShiftLocked(false);
  }, [shiftLabel]);

  useEffect(() => {
    app.modifiers.isShiftLocked = isShiftLocked;
    return () => {
      app.modifiers.isShiftLocked = false;
    };
  }, [app, isShiftLocked]);

  const isDrawingPoints = isTouch && !!appState.multiElement;

  if (!shiftLabel && !isDrawingPoints) {
    return null;
  }

  return (
    <div className="touch-actions">
      {shiftLabel && (
        <button
          type="button"
          className={clsx("touch-actions__button", {
            "touch-actions__button--on": isShiftLocked,
          })}
          aria-pressed={isShiftLocked}
          data-testid="touch-shift-lock"
          onClick={() => setIsShiftLocked((isLocked) => !isLocked)}
        >
          {shiftLabel}
        </button>
      )}
      {isDrawingPoints && (
        <button
          type="button"
          className="touch-actions__button touch-actions__button--primary"
          data-testid="touch-done"
          onClick={() => actionManager.executeAction(actionFinalize)}
        >
          {t("buttons.done")}
        </button>
      )}
    </div>
  );
};
