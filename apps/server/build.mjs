// Bundles the server into dist/index.js. Our own workspace code (@ownstream/shared, which is
// TypeScript source) is bundled in; npm dependencies stay external and come from node_modules.
import { build } from "esbuild";

await build({
  entryPoints: ["src/index.ts"],
  outfile: "dist/index.js",
  bundle: true,
  platform: "node",
  target: "node24",
  format: "esm",
  sourcemap: true,
  logLevel: "info",
  plugins: [
    {
      name: "externalize-npm-deps",
      setup(b) {
        b.onResolve({ filter: /^[^./]/ }, (args) => {
          if (args.path.startsWith("@ownstream/")) return undefined; // bundle workspace packages
          return { path: args.path, external: true };
        });
      },
    },
  ],
});
