import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reserve audit",
  robots: { index: false, follow: false },
};

export default function AuditLayout({ children }: { children: React.ReactNode }) {
  return children;
}
