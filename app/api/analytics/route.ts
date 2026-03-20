import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/server-supabase";
import { getRequestFingerprint, payloadHash } from "@/lib/server-security";
import type { AnalyticsEventName } from "@/lib/types";

const ALLOWED_EVENTS: AnalyticsEventName[] = [
  "session_start",
  "character_selected",
  "event_viewed",
  "choice_made",
  "month_completed",
  "leaderboard_viewed",
  "cloud_save",
  "cloud_load",
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const eventName = body?.event_name as AnalyticsEventName | undefined;
    const payload = typeof body?.payload === "object" && body.payload ? body.payload : {};
    const userId = typeof body?.user_id === "string" ? body.user_id : null;

    if (!eventName || !ALLOWED_EVENTS.includes(eventName)) {
      return NextResponse.json({ ok: false, error: "invalid_event_name" }, { status: 400 });
    }

    const supabase = getServerSupabase();
    const requestFingerprint = getRequestFingerprint(request);
    const bodySize = JSON.stringify(payload).length;

    if (bodySize > 8000) {
      return NextResponse.json({ ok: false, error: "payload_too_large" }, { status: 413 });
    }

    const now = new Date();
    const oneMinuteAgo = new Date(now.getTime() - 60 * 1000).toISOString();
    const tenSecondsAgo = new Date(now.getTime() - 10 * 1000).toISOString();
    const thisPayloadHash = payloadHash(payload);

    const { count: rateCount, error: rateError } = await supabase
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .eq("request_fingerprint", requestFingerprint)
      .gte("created_at", oneMinuteAgo);

    if (rateError) {
      return NextResponse.json({ ok: false, error: rateError.message }, { status: 500 });
    }
    if ((rateCount ?? 0) >= 60) {
      return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });
    }

    const { count: duplicateCount, error: duplicateError } = await supabase
      .from("analytics_events")
      .select("id", { count: "exact", head: true })
      .eq("request_fingerprint", requestFingerprint)
      .eq("event_name", eventName)
      .eq("payload_hash", thisPayloadHash)
      .gte("created_at", tenSecondsAgo);

    if (duplicateError) {
      return NextResponse.json({ ok: false, error: duplicateError.message }, { status: 500 });
    }
    if ((duplicateCount ?? 0) > 0) {
      return NextResponse.json({ ok: true, deduped: true });
    }

    const { error } = await supabase.from("analytics_events").insert({
      user_id: userId,
      event_name: eventName,
      payload,
      request_fingerprint: requestFingerprint,
      payload_hash: thisPayloadHash,
    });

    if (error) {
      return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "unknown_error" },
      { status: 500 }
    );
  }
}

