import { copyFile } from "node:fs/promises";
import { defineConfig } from "vite";

/** Everything in one file, so nothing has to be installed on the server. */
export default defineConfig({
  build: {
    ssr: "src/index.ts",
    target: "node24",
    emptyOutDir: true,
    rolldownOptions: {
      external: ["@azure/functions-core"], // Azure provides this one.
      output: { entryFileNames: "index.js" },
    },
  },
  ssr: { noExternal: true },
  plugins: [
    {
      name: "copy-settings",
      async writeBundle() {
        for (const name of ["host.json", "package.json"]) await copyFile(name, `dist/${name}`);
      },
    },
  ],
});
