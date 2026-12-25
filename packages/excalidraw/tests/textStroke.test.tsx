import React from "react";

import { COLOR_PALETTE } from "@excalidraw/common";
import { getTextStroke } from "@excalidraw/element";

import type { ExcalidrawTextElement } from "@excalidraw/element/types";

import {
  actionChangeTextStrokeColor,
  actionCopyStyles,
  actionPasteStyles,
} from "../actions";
import { restoreElements } from "../data/restore";
import { CaptureUpdateAction, Excalidraw } from "../index";
import { exportScene } from "../scene/export";

import { API } from "./helpers/api";
import { Keyboard } from "./helpers/ui";
import { act, fireEvent, render, screen } from "./test-utils";

const { h } = window;

const RED = "#ff0000";

const setTextStroke = (color: string) =>
  act(() => {
    h.app.actionManager.executeAction(actionChangeTextStrokeColor, "ui", {
      color,
    });
  });

const getText = (id: string) =>
  h.elements.find((element) => element.id === id) as ExcalidrawTextElement;

describe("text stroke", () => {
  beforeEach(async () => {
    await render(<Excalidraw handleKeyboardGlobally={true} />);
  });

  it("is off by default and offered for texts only", () => {
    const text = API.createElement({ type: "text", text: "hi" });
    const rect = API.createElement({ type: "rectangle" });
    API.setElements([text, rect]);
    expect(getTextStroke(text)).toBe(null);

    API.setSelectedElements([rect]);
    expect(screen.queryByLabelText("Text stroke")).toBe(null);

    API.setSelectedElements([text]);
    expect(screen.queryByLabelText("Text stroke")).not.toBe(null);
    expect(screen.queryByLabelText("Text color")).not.toBe(null);
  });

  it("changes the stroke and not the text color, and undoes", () => {
    const text = API.createElement({ type: "text", text: "hi" });
    API.updateScene({
      elements: [text],
      captureUpdate: CaptureUpdateAction.NEVER,
    });
    API.setSelectedElements([text]);

    setTextStroke(RED);
    expect(getText(text.id).textStrokeColor).toBe(RED);
    expect(getText(text.id).strokeColor).toBe(text.strokeColor);
    expect(h.state.currentItemTextStrokeColor).toBe(RED);

    Keyboard.undo();
    expect(getText(text.id).textStrokeColor).toBe(COLOR_PALETTE.transparent);
  });

  it("strokes the label of a selected container", () => {
    const [rect, label] = API.createTextContainer();
    API.setElements([rect, label]);
    API.setSelectedElements([rect]);

    setTextStroke(RED);
    expect(getText(label.id).textStrokeColor).toBe(RED);
    expect(h.elements[0]).not.toHaveProperty("textStrokeColor");
  });

  it("offers a width once there's a stroke, scaling with the font", () => {
    const text = API.createElement({ type: "text", text: "hi", fontSize: 20 });
    API.setElements([text]);
    API.setSelectedElements([text]);
    expect(screen.queryByTestId("textStrokeWidth-bold")).toBe(null);

    setTextStroke(RED);
    const widths = (["thin", "medium", "bold", "extraBold"] as const).map(
      (key) => {
        fireEvent.click(screen.getByTestId(`textStrokeWidth-${key}`));
        expect(getText(text.id).textStrokeWidth).toBe(key);
        expect(h.state.currentItemTextStrokeWidth).toBe(key);
        return getTextStroke(getText(text.id))!.width;
      },
    );
    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(new Set(widths).size).toBe(4);
    expect(getTextStroke({ ...getText(text.id), fontSize: 40 })!.width).toBe(
      widths[3] * 2,
    );
  });

  it("is copied with the styles", () => {
    const source = API.createElement({ type: "text", text: "a" });
    const target = API.createElement({ type: "text", text: "b" });
    API.setElements([source, target]);
    API.setSelectedElements([source]);
    setTextStroke(RED);
    fireEvent.click(screen.getByTestId("textStrokeWidth-extraBold"));
    act(() => h.app.actionManager.executeAction(actionCopyStyles));
    API.setSelectedElements([target]);
    act(() => h.app.actionManager.executeAction(actionPasteStyles));
    expect(getText(target.id).textStrokeColor).toBe(RED);
    expect(getText(target.id).textStrokeWidth).toBe("extraBold");
  });

  it("survives restore, and is off for texts saved without one", () => {
    const text = API.createElement({ type: "text", text: "hi" });
    const { textStrokeColor, textStrokeWidth, ...legacy } = text;
    const [stroked, restored] = restoreElements(
      [
        { ...text, textStrokeColor: RED },
        { ...legacy, id: "legacy" },
      ],
      null,
    ) as ExcalidrawTextElement[];
    expect(stroked.textStrokeColor).toBe(RED);
    expect(restored.textStrokeColor).toBe(COLOR_PALETTE.transparent);
    expect(restored.textStrokeWidth).toBe("medium");
  });

  it("is exported to SVG beneath the fill of every line", async () => {
    const text = {
      ...API.createElement({ type: "text", text: "a\nb" }),
      textStrokeColor: RED,
    };
    const svg = await exportScene({
      type: "svg",
      data: { elements: [text], appState: {}, files: {} },
      config: { skipInliningFonts: true },
    });
    const nodes = [...svg.querySelectorAll("text")];
    expect(nodes.map((node) => node.textContent)).toEqual(["a", "b", "a", "b"]);
    expect(nodes.map((node) => node.getAttribute("stroke"))).toEqual([
      RED,
      RED,
      null,
      null,
    ]);
  });
});
