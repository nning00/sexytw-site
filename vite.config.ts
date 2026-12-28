import vinext from "vinext";
import { defineConfig } from "vite";
import { prepareCovers } from "./scripts/cover-build.mjs";

const workerConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
};

export default defineConfig(async () => {
  const { cloudflare } = await import("@cloudflare/vite-plugin");
  let covers: ReturnType<typeof prepareCovers> | undefined;
  const moduleId = "virtual:sexytw-covers";
  return {
    plugins: [
      {
        name: "sexytw-server-covers",
        resolveId(id: string) { if (id === moduleId) return "\0" + moduleId; },
        async load(id: string) {
          if (id !== "\0" + moduleId) return;
          if (this.environment.name === "client") throw Error("Covers are server only");
          covers ??= prepareCovers();
          return "export default " + JSON.stringify(await covers);
        },
      },
      vinext(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: workerConfig,
      }),
    ],
  };
});
