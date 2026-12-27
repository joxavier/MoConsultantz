import { NextRequest, NextResponse } from "next/server";
import { removeFromNewsletter } from "@/lib/newsletter";
import { projectForHost } from "@/lib/platform/projects";

// Newsletter unsubscribe. ClickHouse, or the Google Sheet's Newsletter tab
// until ClickHouse is set up (src/lib/newsletter.ts).
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    const email = typeof body?.email === "string" ? body.email.trim() : "";
    if (!email.includes("@") || email.length > 200) {
      return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
    }
    const removed = await removeFromNewsletter(email, projectForHost(request.headers.get("host")) === "blot" ? "blot" : "mo");
    if (!removed) {
      return NextResponse.json({ error: "Email address not found in our subscriber list." }, { status: 404 });
    }
    return NextResponse.json({ message: "Successfully unsubscribed" }, { status: 200 });
  } catch (error: any) {
    console.error("Error unsubscribing:", error?.message || error);
    return NextResponse.json({ error: "Failed to unsubscribe. Please try again later." }, { status: 500 });
  }
}
