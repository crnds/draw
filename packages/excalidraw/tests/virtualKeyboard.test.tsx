import React from "react";

import { Excalidraw } from "../index";
import { getKeyboardInsets } from "../virtualKeyboard";

import { API } from "./helpers/api";
import { Keyboard } from "./helpers/ui";
import { getTextEditor } from "./queries/dom";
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

const WIDTH = 375;
const HEIGHT = 750;

class FakeVisualViewport extends EventTarget {
  height = HEIGHT;
  offsetTop = 0;
  scale = 1;
}

describe("virtual keyboard", () => {
  let visualViewport: FakeVisualViewport;

  const setVisualViewport = (next: Partial<FakeVisualViewport>) =>
    act(async () => {
      Object.assign(visualViewport, next);
      visualViewport.dispatchEvent(new Event("resize"));
    });

  const getBottomBar = () =>
    document.querySelector<HTMLElement>(".App-bottom-bar")!;

  beforeEach(async () => {
    visualViewport = new FakeVisualViewport();
    vi.stubGlobal("visualViewport", visualViewport);
    Object.defineProperty(document.documentElement, "clientHeight", {
      configurable: true,
      value: HEIGHT,
    });
    mockBoundingClientRect({
      width: WIDTH,
      right: WIDTH,
      height: HEIGHT,
      bottom: HEIGHT,
    });
    await render(<Excalidraw handleKeyboardGlobally={true} />);
    fireEvent.resize(window);
    await waitFor(() => expect(h.app.editorInterface.formFactor).toBe("phone"));
  });

  afterEach(() => {
    restoreOriginalGetBoundingClientRect();
    vi.unstubAllGlobals();
    delete (document.documentElement as any).clientHeight;
  });

  const editText = async () => {
    const text = API.createElement({ type: "text", text: "hi" });
    API.setElements([text]);
    API.setSelectedElements([text]);
    Keyboard.keyPress("Enter");
    return getTextEditor();
  };

  it("raises the bottom bar above the keyboard, and puts it back", async () => {
    await setVisualViewport({ height: 400 });
    expect(getBottomBar().style.bottom).toBe("350px");

    // slid up by the browser, too
    await setVisualViewport({ offsetTop: 100 });
    expect(getBottomBar().style.bottom).toBe("250px");

    await setVisualViewport({ height: HEIGHT, offsetTop: 0 });
    expect(getBottomBar().style.bottom).toBe("");
  });

  it("doesn't take browser toolbars or a pinch-zoom for a keyboard", () => {
    const container = document.querySelector<HTMLElement>(".excalidraw")!;
    visualViewport.height = HEIGHT - 90;
    expect(getKeyboardInsets(container)).toBe(null);
    visualViewport.height = HEIGHT / 2;
    visualViewport.scale = 2;
    expect(getKeyboardInsets(container)).toBe(null);
  });

  it("keeps the editor focused when pressing the text options", async () => {
    const editor = await editText();
    const option = screen.getByLabelText("Text stroke");
    // `false`: default prevented, which is what'd move the focus
    expect(fireEvent.mouseDown(option)).toBe(false);
    expect(h.state.editingTextElement).not.toBe(null);
    expect(editor.isConnected).toBe(true);
  });

  it("finishes the text and switches the tool when picking one", async () => {
    const editor = await editText();
    fireEvent.input(editor, { target: { value: "typed" } });

    const tool = screen.getByTestId("toolbar-rectangle");
    expect(fireEvent.mouseDown(tool)).toBe(false);
    expect(h.state.editingTextElement).not.toBe(null);
    fireEvent.click(tool);

    expect(h.state.editingTextElement).toBe(null);
    expect(h.elements[0]).toMatchObject({ text: "typed" });
    expect(h.state.activeTool.type).toBe("rectangle");
  });
});
