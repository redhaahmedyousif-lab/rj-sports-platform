import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  images: {
    // شعارات الفرق والدوريات المخزّنة في Supabase Storage
    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
      // شعارات الفرق التي تنشئها المزامنة من API-Football
      { protocol: "https", hostname: "media.api-sports.io" },
    ],
  },
};

export default nextConfig;
