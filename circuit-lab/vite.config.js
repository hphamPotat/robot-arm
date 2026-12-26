import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { circuitFiles } from "./server/circuits.js";

export default defineConfig({
  plugins: [circuitFiles(fileURLToPath(new URL("./circuits/custom", import.meta.url)))],
});
