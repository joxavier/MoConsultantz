import { permanentRedirect } from "next/navigation";

// About Us is now part of the home page (the "About Mo" section). The
// middleware redirects /about too; this covers any direct route.
export default function AboutPage() {
  permanentRedirect("https://modevz.ca/#about");
}
