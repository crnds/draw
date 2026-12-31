import { isFlowchartNodeElement } from "@excalidraw/element";
import { CaptureUpdateAction } from "@excalidraw/history";

import type { LinkDirection } from "@excalidraw/element";

import { register } from "./register";

import type { AppClassProperties, AppState } from "../types";
import type { TranslationKeys } from "../i18n";
import type { ActionName } from "./types";

const getSelectedNode = (
  appState: Pick<AppState, "selectedElementIds">,
  app: AppClassProperties,
) => {
  const selectedElements = app.scene.getSelectedElements(appState);
  const node = selectedElements.length === 1 ? selectedElements[0] : null;
  return node && !node.locked && isFlowchartNodeElement(node) ? node : null;
};

/** Ctrl/Cmd + arrow keys, for touch screens */
const registerAddFlowchartNode = (
  name: ActionName,
  label: TranslationKeys,
  direction: LinkDirection,
) =>
  register({
    name,
    label,
    trackEvent: { category: "element" },
    predicate: (_elements, appState, _props, app) =>
      !!getSelectedNode(appState, app),
    perform: (_elements, appState, _value, app) => {
      const node = getSelectedNode(appState, app);
      if (node) {
        app.flowchart.addNode(node, direction);
      }
      // (captured by the above)
      return { captureUpdate: CaptureUpdateAction.EVENTUALLY };
    },
  });

export const actionAddFlowchartNodeUp = registerAddFlowchartNode(
  "addFlowchartNodeUp",
  "labels.connectedShapeUp",
  "up",
);
export const actionAddFlowchartNodeRight = registerAddFlowchartNode(
  "addFlowchartNodeRight",
  "labels.connectedShapeRight",
  "right",
);
export const actionAddFlowchartNodeDown = registerAddFlowchartNode(
  "addFlowchartNodeDown",
  "labels.connectedShapeDown",
  "down",
);
export const actionAddFlowchartNodeLeft = registerAddFlowchartNode(
  "addFlowchartNodeLeft",
  "labels.connectedShapeLeft",
  "left",
);
