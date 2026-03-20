import { supabase } from "@/lib/supabase";
import type { AnalyticsEventName, GameState } from "@/lib/types";

export async function getAnalyticsUserId() {
  if (!supabase) return null;
  const { data } = await supabase.auth.getUser();
  return data.user?.id ?? null;
}

export async function trackEvent(
  name: AnalyticsEventName,
  payload: Record<string, unknown> = {}
) {
  try {
    const userId = await getAnalyticsUserId();
    await fetch("/api/analytics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_name: name,
        payload,
        user_id: userId,
      }),
    });
  } catch {
    // silent on purpose for MVP
  }
}

export function sponsorSnapshot(game: GameState | null) {
  if (!game) return null;
  return {
    month: game.month,
    week: game.week,
    net_worth: game.cash + game.savings - game.debt,
    stress: game.stress,
    xp: game.xp,
    character: game.chosenCharacter?.key ?? null,
  };
}
