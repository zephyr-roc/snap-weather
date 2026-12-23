import { defineConfig } from "vite";
import vinext from "vinext";
import { cloudflare } from "@cloudflare/vite-plugin";

const isEdgeOne = process.env.DEPLOY_TARGET === "edgeone";

export default defineConfig({
  plugins: isEdgeOne
    ? [vinext()]
    : [
        vinext(),
        cloudflare({
          viteEnvironment: {
            name: "rsc",
            childEnvironments: ["ssr"],
          },
        }),
      ],
});
