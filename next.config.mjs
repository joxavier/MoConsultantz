import createMDX from "@next/mdx";

const imageHosts = [
  "images.unsplash.com",
  "encrypted-tbn0.gstatic.com",
  "scontent.cdninstagram.com",
  "instagram.fyzd1-3.fna.fbcdn.net",
  "instagram.fyzd1-2.fna.fbcdn.net",
  "scontent-yyz1-1.cdninstagram.com",
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  pageExtensions: ["js", "jsx", "md", "mdx", "ts", "tsx"],
  images: {
    remotePatterns: imageHosts.map((hostname) => ({
      protocol: "https",
      hostname,
    })),
  },
};

const withMDX = createMDX();

export default withMDX(nextConfig);