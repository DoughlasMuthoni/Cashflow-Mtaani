import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase } from "@/lib/server-supabase";
import { getRequestFingerprint, isValidNickname } from "@/lib/server-security";
import type { CharacterKey } from "@/lib/types";

const ALLOWED_CHARACTERS: CharacterKey[] = ["campo", "hustler", "intern", "biashara", "nduthi"];
const MAX_LIMIT = 50;

export async function GET(request: NextRequest) {
  const supabase = getServerSupabase();
  const url = new URL(request.url);
  const limitRaw = Number(url.searchParams.get("limit") ?? "20");
  const limit = Number.isFinite(limitRaw) ? Math.min(Math.max(limitRaw, 1), MAX_LIMIT) : 20;

  const { data, error } = await supabase
    .from("leaderboard_scores")
    .select("nickname, score, month_reached, net_worth, chosen_character, created_at")
    .order("score", { ascending: false })
    .limit(limit);

  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true, rows: data ?? [] });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const nickname = typeof body?.nickname === "string" ? body.nickname.trim() : "";
    const userId = typeof body?.user_id === "string" ? body.user_id : null;
    const score = Number(body?.score ?? 0);
    const monthReached = Number(body?.month_reached ?? 1);
    const netWorth = Number(body?.net_worth ?? 0);
    const chosenCharacter = body?.chosen_character as CharacterKey | null;

    if (!userId) return NextResponse.json({ ok: false, error: "missing_user_id" }, { status: 400 });
    if (!isValidNickname(nickname)) return NextResponse.json({ ok: false, error: "invalid_nickname" }, { status: 400 });
    if (!Number.isFinite(score) || score < 0 || score > 1000000) return NextResponse.json({ ok: false, error: "invalid_score" }, { status: 400 });
    if (!Number.isFinite(monthReached) || monthReached < 1 || monthReached > 120) return NextResponse.json({ ok: false, error: "invalid_month" }, { status: 400 });
    if (!Number.isFinite(netWorth) || netWorth < -1000000 || netWorth > 10000000) return NextResponse.json({ ok: false, error: "invalid_net_worth" }, { status: 400 });
    if (chosenCharacter && !ALLOWED_CHARACTERS.includes(chosenCharacter)) return NextResponse.json({ ok: false, error: "invalid_character" }, { status: 400 });

    const supabase = getServerSupabase();
    const requestFingerprint = getRequestFingerprint(request);
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const tenMinutesAgo = new Date(Date.now() - 10 * 60 * 1000).toISOString();

    const { count: fingerprintCount, error: countError } = await supabase
      .from("leaderboard_scores")
      .select("id", { count: "exact", head: true })
      .eq("request_fingerprint", requestFingerprint)
      .gte("created_at", oneHourAgo);

    if (countError) return NextResponse.json({ ok: false, error: countError.message }, { status: 500 });
    if ((fingerprintCount ?? 0) >= 5) return NextResponse.json({ ok: false, error: "rate_limited" }, { status: 429 });

    const { count: duplicateCount, error: dupError } = await supabase
      .from("leaderboard_scores")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("score", score)
      .eq("month_reached", monthReached)
      .gte("created_at", tenMinutesAgo);

    if (dupError) return NextResponse.json({ ok: false, error: dupError.message }, { status: 500 });
    if ((duplicateCount ?? 0) > 0) return NextResponse.json({ ok: true, deduped: true });

    const { error } = await supabase.from("leaderboard_scores").insert({
      user_id: userId,
      nickname,
      score,
      month_reached: monthReached,
      net_worth: netWorth,
      chosen_character: chosenCharacter,
      request_fingerprint: requestFingerprint,
    });

    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json({ ok: false, error: error instanceof Error ? error.message : "unknown_error" }, { status: 500 });
  }
}

