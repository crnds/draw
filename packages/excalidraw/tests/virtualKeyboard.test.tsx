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

  it("focuses the text editor while the touch which opened it ends", async () => {
    fireEvent.click(screen.getByTestId("toolbar-text"));
    const canvas = h.app.interactiveCanvas!;
    const touch = { clientX: 100, clientY: 100 };
    const pointer = { ...touch, pointerType: "touch", pointerId: 1 };

    fireEvent.pointerDown(canvas, pointer);
    fireEvent.touchStart(canvas, { touches: [touch] });
    fireEvent.pointerUp(canvas, pointer);
    const editor = await getTextEditor();
    const focus = vi.spyOn(editor, "focus");

    // iOS opens the keyboard only for a focus within this event
    fireEvent.touchEnd(canvas, { touches: [] });
    expect(focus).toHaveBeenCalledTimes(1);

    // nothing to focus once the text is finished
    act(() => h.app.text.submit());
    focus.mockClear();
    fireEvent.touchEnd(canvas, { touches: [] });
    expect(focus).not.toHaveBeenCalled();
  });

  it("centers the edited text above the keyboard until typing", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const bottomBar = getBottomBar();
    bottomBar.getBoundingClientRect = () =>
      new DOMRect(0, HEIGHT - parseFloat(bottomBar.style.bottom || "0"));
    const editor = await editText();
    const text = h.elements[0];
    const getCenter = () => text.y + text.height / 2 + h.state.scrollY;

    // the browser slides the page while the keyboard opens
    await setVisualViewport({ height: 400, offsetTop: 80 });
    await waitFor(() => expect(getCenter()).toBeCloseTo((80 + 480) / 2, 0));
    expect(scrollTo).toHaveBeenCalledWith(0, 0);
    // and the slide is undone
    await setVisualViewport({ offsetTop: 0 });
    await waitFor(() => expect(getCenter()).toBeCloseTo(400 / 2, 0));

    // in view: stays where it is from now on
    fireEvent.input(editor, { target: { value: "typed" } });
    const { scrollY } = h.state;
    await setVisualViewport({ height: 440 });
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(h.state.scrollY).toBe(scrollY);
    scrollTo.mockRestore();
  });

  it("keeps the link field above the keyboard", async () => {
    vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    const bottomBar = getBottomBar();
    bottomBar.getBoundingClientRect = () =>
      new DOMRect(0, HEIGHT - parseFloat(bottomBar.style.bottom || "0"));
    const rect = API.createElement({ type: "rectangle", y: 650, height: 50 });
    API.setElements([rect]);
    API.setSelectedElements([rect]);
    act(() => h.setState({ showHyperlinkPopup: "editor" }));

    await setVisualViewport({ height: 400 });
    // the field, 85px above the element, centered along with it
    await waitFor(() =>
      expect(rect.y - 85 + (85 + 50) / 2 + h.state.scrollY).toBeCloseTo(200, 0),
    );
  });

  it("fits dialogs above the keyboard", async () => {
    act(() => h.setState({ openDialog: { name: "help" } }));
    const dialog = await screen.findByRole("dialog");
    await setVisualViewport({ height: 400, offsetTop: 50 });
    expect(dialog.style.top).toBe("50px");
    expect(dialog.style.bottom).toBe("300px");
    await setVisualViewport({ height: HEIGHT, offsetTop: 0 });
    expect(dialog.style.bottom).toBe("");
  });

  describe("on tablets", () => {
    beforeEach(async () => {
      mockBoundingClientRect({
        width: 820,
        right: 820,
        height: HEIGHT,
        bottom: HEIGHT,
      });
      fireEvent.resize(window);
      await waitFor(() =>
        expect(h.app.editorInterface.formFactor).toBe("tablet"),
      );
      act(() => {
        fireEvent.pointerDown(h.app.interactiveCanvas!, {
          pointerType: "touch",
        });
        fireEvent.pointerUp(h.app.interactiveCanvas!, { pointerType: "touch" });
      });
    });

    it("fits the UI above the keyboard", async () => {
      await setVisualViewport({ height: 400 });
      const regions = document.querySelector<HTMLElement>(".exc-regions")!;
      expect(regions.style.getPropertyValue("--exc-keyboard-bottom")).toBe(
        "350px",
      );
    });

    it("keeps typing when pressing the text options, and undo ends it", async () => {
      const editor = await editText();
      fireEvent.input(editor, { target: { value: "typed" } });
      expect(fireEvent.mouseDown(screen.getByTitle("Text align"))).toBe(false);

      const undo = screen.getByLabelText("Undo");
      expect(fireEvent.mouseDown(undo)).toBe(false);
      expect(h.state.editingTextElement).not.toBe(null);
      fireEvent.click(undo);
      expect(h.state.editingTextElement).toBe(null);
    });
  });
});
