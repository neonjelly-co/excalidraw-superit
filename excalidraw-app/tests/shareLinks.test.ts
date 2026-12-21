import { vi } from "vitest";

import { API } from "@excalidraw/excalidraw/tests/helpers/api";

import type { FileId } from "@excalidraw/element/types";
import type {
  AppState,
  BinaryFileData,
  DataURL,
} from "@excalidraw/excalidraw/types";

import {
  exportToBackend,
  getAppUrl,
  getCollaborationLink,
  getCollaborationLinkData,
  importFromBackend,
} from "../data";
import { FIREBASE_STORAGE_PREFIXES } from "../app_constants";
import { loadFilesFromFirebase } from "../data/firebase";

vi.hoisted(() => {
  // the storage service on the app's own address
  vi.stubEnv("APP_BACKEND_V2_GET_URL", "/api/v2/scenes/");
  vi.stubEnv("APP_BACKEND_V2_POST_URL", "/api/v2/scenes/");
});

const { origin } = window.location;

const createSnapshot = async () => {
  const fetchMock = vi.fn(
    async (_url: string, _init?: RequestInit) =>
      new Response(JSON.stringify({ id: "1234567890123456" })),
  );
  vi.stubGlobal("fetch", fetchMock);
  const result = await exportToBackend([], {} as Partial<AppState>, {});
  return { result, fetchMock };
};

describe("shared links", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    window.history.replaceState({}, "", "/");
  });

  it.each(["/", "/?lang=hu#room=abc,def", "/share/#room=abc,def"])(
    "should put a snapshot link under /share/ when created at %s",
    async (address) => {
      window.history.replaceState({}, "", address);

      const { result } = await createSnapshot();

      expect(result.errorMessage).toBeNull();
      expect(result.url).toMatch(
        new RegExp(`^${origin}/share/#json=1234567890123456,[\\w-]{22}$`),
      );
    },
  );

  it("should keep room links under /share/", () => {
    const data = { roomId: "abc", roomKey: "a".repeat(22) };
    const link = getCollaborationLink(data);

    expect(link).toBe(`${origin}/share/#room=abc,${data.roomKey}`);
    expect(getCollaborationLinkData(link)).toEqual(data);
  });

  it("should leave a visitor under the path they are allowed to load", () => {
    expect(getAppUrl()).toBe(origin);

    window.history.replaceState({}, "", "/share/#json=1,key");
    expect(getAppUrl()).toBe(`${origin}/share/`);
  });

  const file: BinaryFileData = {
    id: "image" as FileId,
    dataURL: "data:image/svg+xml;base64,PHN2Zy8+" as DataURL,
    mimeType: "image/svg+xml",
    created: 1,
  };
  const exportImage = () =>
    exportToBackend(
      [API.createElement({ type: "image", fileId: file.id })],
      {},
      { [file.id]: file },
    );

  it("opens a snapshot and its image from the same origin", async () => {
    const sceneId = "1234567890123456";
    const scenes = "/api/v2/scenes/";
    const files = `${FIREBASE_STORAGE_PREFIXES.shareLinkFiles}/${sceneId}`;
    const imagePath = `/api/v2${files}/${file.id}`;
    const stored = new Map<string, ArrayBuffer>();
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      if (url === scenes && init?.method === "POST") {
        stored.set(scenes + sceneId, init.body as ArrayBuffer);
        return Response.json({ id: sceneId });
      }
      if (url === imagePath && init?.method === "PUT") {
        const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as ArrayBuffer);
          reader.onerror = () => reject(reader.error);
          reader.readAsArrayBuffer(init.body as Blob);
        });
        stored.set(imagePath, bytes);
        return new Response(null);
      }
      return stored.has(url)
        ? new Response(stored.get(url))
        : new Response(null, { status: 404 });
    });

    const { url } = await exportImage();
    expect(url).toBeTruthy();
    const [id, key] = new URL(url!).hash.slice("#json=".length).split(",");
    const scene = await importFromBackend(id, key);
    expect(scene.elements).toMatchObject([{ type: "image", fileId: file.id }]);
    const { loadedFiles } = await loadFilesFromFirebase(files, key, [file.id]);
    expect(loadedFiles).toMatchObject([{ id: file.id, dataURL: file.dataURL }]);
  });

  it("reports failure when an image cannot be uploaded", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ id: "1234567890123456" }))
        .mockResolvedValueOnce(new Response(null, { status: 503 })),
    );
    expect((await exportImage()).url).toBeNull();
  });
});
