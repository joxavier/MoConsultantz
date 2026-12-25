import type { Metadata } from "next";

// A redirect to Google, not a page to find in search.
export const metadata: Metadata = {
  title: "Continue with Google",
  robots: { index: false, follow: false },
};

export default function GoogleSignInLayout({ children }: { children: React.ReactNode }) {
  return children;
}
