import { NextRequest, NextResponse } from "next/server";
import { getServerSupabase, hasServerSupabaseEnv } from "@/lib/server-supabase";

function isAuthorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null;
  const vercelCron = req.headers.get("x-vercel-cron");

  if (secret) {
    return bearer === secret;
  }

  return vercelCron === "1" || process.env.NODE_ENV !== "production";
}

async function runRollup() {
  if (!hasServerSupabaseEnv) {
    return NextResponse.json(
      { ok: false, error: "Missing Supabase server environment variables." },
      { status: 500 },
    );
  }

  const supabase = getServerSupabase();
  const { error } = await supabase.rpc("rollup_sponsor_metrics");

  if (error) {
    return NextResponse.json(
      { ok: false, error: error.message },
      { status: 500 },
    );
  }

  return NextResponse.json({ ok: true, message: "Sponsor metrics rollup completed." });
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return runRollup();
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }
  return runRollup();
}
