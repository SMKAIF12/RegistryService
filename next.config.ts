import type { NextConfig } from "next";
import path from "path";

const tailwindcssPath = path.resolve("node_modules/tailwindcss");

const nextConfig: NextConfig = {
  turbopack: {
    root: path.resolve("."),
    resolveAlias: {
      tailwindcss: tailwindcssPath,
    },
  },
};

export default nextConfig;
