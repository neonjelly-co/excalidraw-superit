import { ExcalidrawFontFace } from "@excalidraw/excalidraw/fonts/ExcalidrawFontFace";
import {
  act,
  fireEvent,
  render,
  screen,
} from "@excalidraw/excalidraw/tests/test-utils";

import fs from "fs";
import path from "path";

import ExcalidrawApp from "../App";

/** What the Superit build leaves out, in case an upstream merge adds it back. */
describe("outside services", () => {
  beforeEach(async () => {
    await render(<ExcalidrawApp />);
  });

  it("should offer Mermaid but no AI", async () => {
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

  it("should load no script, style or font from another server", async () => {
    const { woff2BrowserPlugin } = await import(
      "../../scripts/woff2/woff2-vite-plugins"
    );
    const plugin = woff2BrowserPlugin() as any;
    plugin.config({}, { command: "build" });
    const read = (file: string) =>
      fs.readFileSync(path.resolve(__dirname, file), "utf8");
    const page = plugin.transform(
      read("../index.html"),
      "/excalidraw-app/index.html",
    );
    expect(page).toContain('EXCALIDRAW_ASSET_PATH = "/"');

    // the page may name excalidraw.com in what it says about itself
    const outside = [...page.matchAll(/<(link|script)\b[^>]*>/g)]
      .map(([tag]) => tag)
      .filter((tag) => /https?:/.test(tag) && !tag.includes("canonical"));
    expect(outside).toEqual([]);
    expect(page + read("../../public/404.html")).not.toMatch(
      /simpleanalytics|digitaloceanspaces|googleapis|gstatic/,
    );
    expect(
      plugin.transform("", "/packages/excalidraw/fonts/fonts.css"),
    ).toBeUndefined();
  });

  it("should not ask a public CDN for a font its own server didn't give", () => {
    const font = new ExcalidrawFontFace("Excalifont", "/fonts/a.woff2");
    expect(font.urls).toHaveLength(1);
    expect(String(font.urls[0])).not.toMatch(/^https:/);
  });
});
