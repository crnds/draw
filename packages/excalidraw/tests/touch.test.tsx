import React from "react";

import { KEYS } from "@excalidraw/common";

import type { ExcalidrawLinearElement } from "@excalidraw/element/types";

import { Excalidraw } from "../index";

import { API } from "./helpers/api";
import {
  act,
  fireEvent,
  mockBoundingClientRect,
  render,
  restoreOriginalGetBoundingClientRect,
  screen,
  waitFor,
} from "./test-utils";

const { h } = window;

describe("touch screens", () => {
  const canvas = () => h.app.interactiveCanvas!;

  const touch = (x: number, y: number, pointerId = 1) => ({
    clientX: x,
    clientY: y,
    pointerId,
    pointerType: "touch",
  });

  const tap = (x: number, y: number) => {
    fireEvent.pointerDown(canvas(), touch(x, y));
    fireEvent.pointerUp(canvas(), touch(x, y));
  };

  const drag = (from: [number, number], to: [number, number]) => {
    fireEvent.pointerDown(canvas(), touch(...from));
    fireEvent.pointerMove(canvas(), touch(...to));
    fireEvent.pointerUp(canvas(), touch(...to));
  };

  const getPoints = () =>
    (h.elements[0] as ExcalidrawLinearElement).points.map(([x, y]) => [x, y]);

  beforeEach(async () => {
    mockBoundingClientRect({
      width: 820,
      right: 820,
      height: 1180,
      bottom: 1180,
    });
    await render(<Excalidraw handleKeyboardGlobally={true} />);
    fireEvent.resize(window);
    await waitFor(() =>
      expect(h.app.editorInterface.formFactor).toBe("tablet"),
    );
  });

  afterEach(() => {
    restoreOriginalGetBoundingClientRect();
  });

  describe("lines and arrows point by point", () => {
    it("adds a point with each tap, until Done", () => {
      act(() => h.app.setActiveTool({ type: "arrow" }));
      tap(100, 100);
      expect(h.state.multiElement).not.toBe(null);
      tap(200, 150);
      tap(300, 100);
      fireEvent.click(screen.getByTestId("touch-done"));

      expect(h.state.multiElement).toBe(null);
      expect(getPoints()).toEqual([
        [0, 0],
        [100, 50],
        [200, 0],
      ]);
      expect(screen.queryByTestId("touch-done")).toBe(null);
    });

    it("finishes on tapping the last point again", () => {
      act(() => h.app.setActiveTool({ type: "arrow" }));
      tap(100, 100);
      tap(200, 150);
      tap(210, 160);
      expect(h.state.multiElement).toBe(null);
      expect(getPoints()).toEqual([
        [0, 0],
        [100, 50],
      ]);
    });

    it("closes a line on tapping its first point", () => {
      act(() => h.app.setActiveTool({ type: "line" }));
      tap(100, 100);
      tap(200, 150);
      tap(300, 100);
      tap(112, 108);
      expect(h.state.multiElement).toBe(null);
      expect(getPoints()[3]).toEqual([0, 0]);
      expect((h.elements[0] as any).polygon).toBe(true);
    });

    it("doesn't add a point with a pinch", () => {
      act(() => h.app.setActiveTool({ type: "arrow" }));
      tap(100, 100);
      tap(200, 150);

      fireEvent.pointerDown(canvas(), touch(300, 300, 1));
      fireEvent.pointerDown(canvas(), touch(400, 300, 2));
      fireEvent.pointerUp(canvas(), touch(400, 300, 2));
      fireEvent.pointerMove(canvas(), touch(320, 300, 1));
      fireEvent.pointerUp(canvas(), touch(320, 300, 1));

      expect(getPoints()).toEqual([
        [0, 0],
        [100, 50],
      ]);
      expect(h.state.multiElement).not.toBe(null);
    });

    it("doesn't start an arrow with a pinch", () => {
      act(() => h.app.setActiveTool({ type: "arrow" }));
      fireEvent.pointerDown(canvas(), touch(300, 300, 1));
      fireEvent.pointerDown(canvas(), touch(400, 300, 2));
      fireEvent.pointerUp(canvas(), touch(400, 300, 2));
      fireEvent.pointerUp(canvas(), touch(300, 300, 1));

      expect(h.elements.filter((element) => !element.isDeleted)).toEqual([]);
      expect(h.state.multiElement).toBe(null);
      expect(h.state.activeTool.type).toBe("arrow");
    });
  });

  it("keeps proportions with the switch on", () => {
    act(() => h.app.setActiveTool({ type: "rectangle" }));
    // (makes it a touch screen)
    fireEvent.pointerDown(document.querySelector(".App-toolbar")!, {
      pointerType: "touch",
    });
    fireEvent.click(screen.getByTestId("touch-shift-lock"));
    drag([100, 100], [250, 140]);
    expect(h.elements[0].width).toBe(150);
    expect(h.elements[0].height).toBe(150);

    fireEvent.click(screen.getByTestId("touch-shift-lock"));
    act(() => h.app.setActiveTool({ type: "rectangle" }));
    drag([100, 400], [250, 440]);
    expect(h.elements[1].height).toBe(40);
  });

  it("adds a connected shape from the long-press menu", async () => {
    const rect = API.createElement({
      type: "rectangle",
      x: 100,
      y: 100,
      width: 100,
      height: 50,
      backgroundColor: "red",
    });
    API.setElements([rect]);
    act(() =>
      h.app.contextMenu.open({
        clientX: 150,
        clientY: 125,
        pointerType: "touch",
      }),
    );
    // the most used ones aren't in a submenu
    expect(await screen.findByTestId("deleteSelectedElements")).not.toBe(null);
    fireEvent.keyDown(screen.getByTestId("addConnectedShape"), {
      key: KEYS.ENTER,
    });
    fireEvent.click(await screen.findByTestId("addFlowchartNodeRight"));

    await waitFor(() => expect(h.elements.length).toBe(3));
    const node = h.elements.find(
      (element) => element.type === "rectangle" && element.id !== rect.id,
    )!;
    expect(node.x).toBeGreaterThan(200);
    expect(h.state.selectedElementIds).toEqual({ [node.id]: true });
    expect(h.elements.some((element) => element.type === "arrow")).toBe(true);
  });

  it("shows hints without keys", () => {
    act(() => h.app.setActiveTool({ type: "arrow" }));
    tap(100, 100);
    const hint = document.querySelector(".HintViewer")!;
    expect(hint.textContent).toContain("Tap");
    expect(hint.querySelector("kbd")).toBe(null);
  });
});
