import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [{
    name: "st841-vite-entry",
    transformIndexHtml: {
      order: "pre",
      handler: (html) => html
        .replace("./public/favicon.svg", "./favicon.svg")
        .replace(/<link rel="stylesheet" href="\.\/web\/style\.css[^"]*" \/>\s*/, "")
        .replace(/\.\/web\/main\.js[^"]*/, "/src/main.ts"),
    },
  }],
  build: { emptyOutDir: true },
  server: { port: 5173, strictPort: true, host: true },
});
