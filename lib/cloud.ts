import { supabase } from "@/lib/supabase";
import type { GameState } from "@/lib/types";

type AuthActionResult = {
  ok: boolean;
  reason: string | null;
  email?: string | null;
};

type EnsureProfileResult = {
  userId: string | null;
  reason: string | null;
  email: string | null;
};

type LoadCloudResult = {
  game: GameState | null;
  reason: string | null;
};

const AUTH_REQUIRED_MESSAGE = "Sign in or create an account first.";

async function upsertPlayerProfile(userId: string, nickname?: string) {
  if (!supabase) return { ok: false, reason: "supabase_not_configured" };

  const { error } = await supabase.from("player_profiles").upsert(
    {
      user_id: userId,
      nickname: nickname?.trim() || "Mtaani Player",
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "user_id" }
  );

  return { ok: !error, reason: error?.message ?? null };
}

async function getCurrentUserRecord() {
  if (!supabase) {
    return { user: null, reason: "supabase_not_configured" };
  }

  const { data, error } = await supabase.auth.getUser();
  if (error) {
    return { user: null, reason: error.message };
  }

  return {
    user: data.user ?? null,
    reason: data.user ? null : AUTH_REQUIRED_MESSAGE,
  };
}

async function ensureSignedInProfile(nickname?: string): Promise<EnsureProfileResult> {
  const current = await getCurrentUserRecord();
  const user = current.user;

  if (!user) {
    return {
      userId: null,
      email: null,
      reason: current.reason ?? AUTH_REQUIRED_MESSAGE,
    };
  }

  const profile = await upsertPlayerProfile(user.id, nickname);
  if (!profile.ok) {
    return {
      userId: null,
      email: user.email ?? null,
      reason: profile.reason,
    };
  }

  return {
    userId: user.id,
    email: user.email ?? null,
    reason: null,
  };
}

export async function getCurrentAuthEmail() {
  const current = await getCurrentUserRecord();
  return current.user?.email ?? null;
}

export async function signUpWithEmail(email: string, password: string, nickname?: string): Promise<AuthActionResult> {
  if (!supabase) return { ok: false, reason: "supabase_not_configured" };

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
  });

  if (error) {
    return { ok: false, reason: error.message, email: null };
  }

  if (data.user) {
    const profile = await upsertPlayerProfile(data.user.id, nickname);
    if (!profile.ok) {
      return { ok: false, reason: profile.reason, email: data.user.email ?? email };
    }
  }

  return {
    ok: true,
    reason: data.session ? null : "Account created. Check your email to confirm, then sign in.",
    email: data.user?.email ?? email,
  };
}

export async function signInWithEmail(email: string, password: string, nickname?: string): Promise<AuthActionResult> {
  if (!supabase) return { ok: false, reason: "supabase_not_configured" };

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { ok: false, reason: error.message, email: null };
  }

  const profile = await upsertPlayerProfile(data.user.id, nickname);
  if (!profile.ok) {
    return { ok: false, reason: profile.reason, email: data.user.email ?? email };
  }

  return { ok: true, reason: null, email: data.user.email ?? email };
}

export async function signOutCurrentUser(): Promise<AuthActionResult> {
  if (!supabase) return { ok: false, reason: "supabase_not_configured" };

  const { error } = await supabase.auth.signOut();
  return { ok: !error, reason: error?.message ?? null, email: null };
}

export async function saveGameToCloud(game: GameState) {
  if (!supabase) return { ok: false, reason: "supabase_not_configured" };

  const profile = await ensureSignedInProfile(game.nickname);
  if (!profile.userId) return { ok: false, reason: profile.reason ?? AUTH_REQUIRED_MESSAGE };

  const { error } = await supabase
    .from("game_saves")
    .upsert(
      {
        user_id: profile.userId,
        nickname: game.nickname ?? "Mtaani Player",
        game_state: game,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

  return { ok: !error, reason: error?.message ?? null };
}

export async function loadGameFromCloud(): Promise<LoadCloudResult> {
  if (!supabase) return { game: null, reason: "supabase_not_configured" };

  const profile = await ensureSignedInProfile();
  if (!profile.userId) return { game: null, reason: profile.reason ?? AUTH_REQUIRED_MESSAGE };

  const { data, error } = await supabase
    .from("game_saves")
    .select("game_state")
    .eq("user_id", profile.userId)
    .single();

  if (error) {
    if (error.code === "PGRST116") {
      return { game: null, reason: "No cloud save found yet." };
    }
    return { game: null, reason: error.message };
  }

  return {
    game: (data?.game_state as GameState | undefined) ?? null,
    reason: data?.game_state ? null : "No cloud save found yet.",
  };
}

export async function submitLeaderboardScore(score: number, nickname: string, game: GameState) {
  if (!supabase) return { ok: false, reason: "supabase_not_configured" };

  const profile = await ensureSignedInProfile(nickname);
  if (!profile.userId) return { ok: false, reason: profile.reason ?? AUTH_REQUIRED_MESSAGE };

  const response = await fetch("/api/leaderboard", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      user_id: profile.userId,
      nickname,
      score,
      month_reached: game.month,
      net_worth: game.cash + game.savings - game.debt,
      chosen_character: game.chosenCharacter?.key ?? null,
    }),
  });

  return response.json().catch(() => ({ ok: false, reason: "invalid_response" }));
}

export async function fetchLeaderboard(limit = 20) {
  const response = await fetch(`/api/leaderboard?limit=${limit}`);
  const data = await response.json().catch(() => ({ ok: false, rows: [] }));
  return data?.rows ?? [];
}
