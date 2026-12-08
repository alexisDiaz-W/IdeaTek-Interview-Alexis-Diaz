import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // The "Load sample data" action reads this file at runtime, so ship it with the server bundle.
  outputFileTracingIncludes: {
    "/": ["./example_ideatek_data.csv"],
  },
};

export default nextConfig;
