import { defineConfig, searchForWorkspaceRoot } from "vite";
import { fileURLToPath } from "node:url";

export default defineConfig({
  root: "demo",
  // QuickJS's WASM lives in the workspace's hoisted node_modules directory.
  server: { fs: { allow: [searchForWorkspaceRoot(fileURLToPath(new URL(".", import.meta.url)))] }, proxy: { "/api": process.env.NARRATION_API_TARGET ?? "http://127.0.0.1:8080" } },
  build: { outDir: "../dist/demo", emptyOutDir: false, rollupOptions: { input: {
    main: fileURLToPath(new URL('./demo/index.html', import.meta.url)),
    plant: fileURLToPath(new URL('./demo/plant.html', import.meta.url)),
    lighting: fileURLToPath(new URL('./demo/lighting.html', import.meta.url)),
    explanatory: fileURLToPath(new URL('./demo/explanatory.html', import.meta.url)),
  } } },
});
