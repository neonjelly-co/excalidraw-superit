import { useOnExcalidrawStateChange } from "@excalidraw/excalidraw";

import { cacheMermaidChunks } from "../data/cacheMermaidChunks";

/**
 * Keeps what the Mermaid dialog needs for offline use, once somebody opens it.
 *
 * This stands in for upstream's `AI.tsx`. The Superit build has no AI features:
 * they send drawings to another server.
 */
export const MermaidOffline = () => {
  useOnExcalidrawStateChange(
    (appState) => appState.openDialog?.name === "ttd",
    (isTTDDialogOpen) => {
      if (isTTDDialogOpen) {
        cacheMermaidChunks();
      }
    },
  );
  return null;
};
