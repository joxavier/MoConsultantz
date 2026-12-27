import { NextRequest, NextResponse } from "next/server";
import { addToNewsletter } from "@/lib/newsletter";
import { projectForHost } from "@/lib/platform/projects";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Newsletter signup (the footer form). Stored in ClickHouse, or the Google
// Sheet until ClickHouse is set up (src/lib/newsletter.ts).
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    if (!EMAIL_PATTERN.test(email) || email.length > 200) {
      return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
    }
    await addToNewsletter(email, "footer", projectForHost(request.headers.get("host")) === "blot" ? "blot" : "mo");
    return NextResponse.json({ message: "Successfully subscribed!" }, { status: 200 });
  } catch (error: any) {
    console.error("Error subscribing:", error?.message || error);
    return NextResponse.json({ error: "Failed to subscribe. Please try again." }, { status: 500 });
  }
}
