import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import { resultFiles } from "./server/results";

export default defineConfig({
  plugins: [resultFiles(fileURLToPath(new URL("./results", import.meta.url)))],
  // Saving a result must not reload the page you are reading it on.
  server: { watch: { ignored: ["**/results/**"] } },
});
