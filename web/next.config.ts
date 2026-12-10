import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
      "*.geojson": {
        loaders: ["./geojson-loader.cjs"],
        as: "*.js",
      },
    },
  },
};

export default nextConfig;
