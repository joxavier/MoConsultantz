import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import {
  BUDGET_OPTIONS,
  EMAIL_PATTERN,
  GOAL_OPTIONS,
  INTAKE_FAILED,
  TIMELINE_OPTIONS,
  getRecommendation,
  labelFor,
  type Budget,
  type Goal,
  type Timeline,
} from "@/lib/intake";
import { clientIp, rateLimited } from "@/lib/moAuth";

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const line = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "");
const pick = <T extends string>(options: { value: T }[], value: unknown) => options.find((option) => option.value === value)?.value;

// The 2-minute assessment on /start. The lead is emailed to Josh and nothing
// else keeps a copy, so it only succeeds once that email has been accepted.
export async function POST(req: NextRequest) {
  if (rateLimited(`intake:${clientIp(req)}`, 10, 15 * 60)) {
    return NextResponse.json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });
  }
  const body = await req.json().catch(() => null);
  const name = line(body?.name, 120);
  const email = line(body?.email, 200);
  const company = line(body?.company, 200);
  const phone = line(body?.phone, 40);
  const goal = pick<Goal>(GOAL_OPTIONS, body?.goal);
  const budget = pick<Budget>(BUDGET_OPTIONS, body?.budget);
  const timeline = pick<Timeline>(TIMELINE_OPTIONS, body?.timeline);

  if (!name || !EMAIL_PATTERN.test(email)) {
    return NextResponse.json({ error: "Please enter your name and a valid email address." }, { status: 400 });
  }
  if (!goal || !budget || !timeline) {
    return NextResponse.json({ error: "Please choose a goal, budget and timeline." }, { status: 400 });
  }

  const { recommendation, downgraded, underMinimum } = getRecommendation(goal, budget);
  const rows: [string, string][] = [
    ["Name", name],
    ["Email", email],
    ["Company", company || "-"],
    ["Phone", phone || "-"],
    ["Goal", labelFor(GOAL_OPTIONS, goal)],
    ["Budget", labelFor(BUDGET_OPTIONS, budget)],
    ["Timeline", labelFor(TIMELINE_OPTIONS, timeline)],
    ["Recommended", `${recommendation.title}${downgraded ? " (downgraded from requested goal based on budget)" : ""}`],
  ];

  let resend: Resend;
  try {
    resend = new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: "Assessment <bookings@modevz.ca>",
      to: "josh@modevz.ca",
      replyTo: email,
      subject: `New assessment lead - ${name}${underMinimum ? " (under budget minimum)" : ""}`,
      html: `
        <h2>New Assessment Submission</h2>
        ${rows.map(([label, value]) => `<p><strong>${label}:</strong> ${escapeHtml(value)}</p>`).join("\n")}
        ${underMinimum ? "<p><strong>Note:</strong> Budget is below the $5,000 minimum engagement size.</p>" : ""}
      `,
    });
    if (error) throw new Error(error.message);
  } catch (error: any) {
    console.error("Assessment lead not sent:", error?.message || error);
    return NextResponse.json({ error: INTAKE_FAILED }, { status: 502 });
  }

  // The visitor's copy. The lead is already in, so a failure here isn't an
  // error; the page just doesn't say it was emailed.
  let emailed = false;
  if (!underMinimum) {
    try {
      const { error } = await resend.emails.send({
        from: "Joshua Xavier <josh@modevz.ca>",
        to: email,
        subject: "Your MoDevz recommendation",
        html: `
          <h2>Thanks, ${escapeHtml(name)}.</h2>
          <p>Based on what you shared, the best starting point is the <strong>${recommendation.title}</strong>.</p>
          <p>${recommendation.blurb}</p>
          <p><a href="https://modevz.ca${recommendation.href}">View this service</a></p>
        `,
      });
      if (error) throw new Error(error.message);
      emailed = true;
    } catch (error: any) {
      console.error("Assessment recommendation not emailed:", error?.message || error);
    }
  }

  return NextResponse.json({ success: true, recommendation, downgraded, underMinimum, emailed });
}
