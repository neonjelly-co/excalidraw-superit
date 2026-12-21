import {
  act,
  fireEvent,
  render,
  screen,
} from "@excalidraw/excalidraw/tests/test-utils";

import ExcalidrawApp from "../App";

/** What the Superit build leaves out, in case an upstream merge adds it back. */
describe("outside services", () => {
  beforeEach(async () => {
    await render(<ExcalidrawApp />);
  });

  it("should offer Mermaid but no AI unless it is switched on", async () => {
    fireEvent.click(
      document.querySelector(".App-toolbar__extra-tools-trigger")!,
    );

    expect(
      await screen.findByText("Mermaid to Excalidraw"),
    ).toBeInTheDocument();
    expect(screen.queryByText("Text to diagram")).toBeNull();
    expect(screen.queryByTestId("toolbar-magicframe")).toBeNull();
  });

  it("should not offer to export to Excalidraw+", async () => {
    act(() => {
      window.h.app.setAppState({ openDialog: { name: "jsonExport" } });
    });

    expect(await screen.findByText("Shareable link")).toBeInTheDocument();
    expect(screen.queryByText("Excalidraw+")).toBeNull();
  });
});
