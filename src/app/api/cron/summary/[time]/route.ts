import { timingSafeEqual } from "node:crypto";

import { purgeExpiredBorrowerData } from "@/lib/borrower-data-retention";
import { isSummaryTime } from "@/lib/notification-kinds";
import { mailConfigured } from "@/lib/notifications";
import { sendSummaries } from "@/lib/summary-email";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// vercel cron sends the CRON_SECRET as a bearer token
function authorized(request: Request) {
  const secret = process.env.CRON_SECRET;
  const sent = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return Boolean(secret) && sent.length === expected.length && timingSafeEqual(sent, expected);
}

export async function GET(request: Request, { params }: { params: Promise<{ time: string }> }) {
  if (!authorized(request)) {
    return new Response(null, { status: 401 });
  }
  const { time } = await params;
  if (!isSummaryTime(time)) {
    return new Response(null, { status: 404 });
  }
  // the dashboard runs this too, the cron covers days nobody signs in
  let redacted = 0;
  try {
    redacted = (await purgeExpiredBorrowerData()).count;
  } catch (error) {
    console.error("Unable to redact expired borrower details", error);
  }
  if (!mailConfigured()) {
    return Response.json({ redacted, sent: 0, reason: "mail not set up" });
  }
  return Response.json({ redacted, sent: await sendSummaries(time) });
}
