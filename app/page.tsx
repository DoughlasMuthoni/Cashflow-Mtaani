"use client";

import { useEffect, useMemo, useState } from "react";
import { Bike, Briefcase, Coins, Flame, GraduationCap, Medal, PiggyBank, Store, TrendingUp, Wallet } from "lucide-react";
import { Card, StatCard } from "@/components/ui";
import { badgeCatalog, characters, leaderboardMock } from "@/data/game-data";
import {
  fetchLeaderboard,
  getCurrentAuthEmail,
  loadGameFromCloud,
  saveGameToCloud,
  signInWithEmail,
  signOutCurrentUser,
  signUpWithEmail,
  submitLeaderboardScore,
} from "@/lib/cloud";
import { trackEvent, sponsorSnapshot } from "@/lib/analytics";
import { clamp, createInitialGame, currentChallengeForMonth, evaluateBadges, getNextWeightedEvent, netWorth, scoreMonth, wealthLabel } from "@/lib/game-utils";
import type { CharacterConfig, Choice, EventCard, GameState } from "@/lib/types";

type Screen = "welcome" | "select" | "detail" | "dashboard" | "event" | "outcome" | "challenge" | "leaderboard" | "summary";
type AuthMode = "sign_in" | "sign_up";

const STORAGE_KEY = "cashflow-mtaani-mvp-save-v3";
const inputClassName = "mt-3 w-full rounded-2xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none";
const iconMap: Record<string, JSX.Element> = {
  campo: <GraduationCap className="h-5 w-5" />,
  hustler: <Wallet className="h-5 w-5" />,
  intern: <Briefcase className="h-5 w-5" />,
  biashara: <Store className="h-5 w-5" />,
  nduthi: <Bike className="h-5 w-5" />,
};

export default function Page() {
  const [screen, setScreen] = useState<Screen>("welcome");
  const [selected, setSelected] = useState<CharacterConfig | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>(leaderboardMock);
  const [cloudMessage, setCloudMessage] = useState("");
  const [authMode, setAuthMode] = useState<AuthMode>("sign_up");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authMessage, setAuthMessage] = useState("");
  const [authUserEmail, setAuthUserEmail] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  async function refreshAuthState() {
    const email = await getCurrentAuthEmail();
    setAuthUserEmail(email);
    return email;
  }

  useEffect(() => {
    let isMounted = true;

    trackEvent("session_start");

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as GameState;
        if (isMounted) {
          setGame(parsed);
          setSelected(parsed.chosenCharacter ?? null);
          setScreen(parsed.chosenCharacter ? "dashboard" : "welcome");
        }
      }
    } catch {}

    refreshAuthState().catch(() => null);

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    if (game) localStorage.setItem(STORAGE_KEY, JSON.stringify(game));
  }, [game]);

  const event = useMemo<EventCard | null>(() => (game?.chosenCharacter ? getNextWeightedEvent(game) : null), [game]);
  const unlockedBadges = badgeCatalog.filter((b: any) => game?.badgeKeys.includes(b.key));
  const cloudReady = Boolean(authUserEmail);

  const startGame = (character: CharacterConfig) => {
    const initial = createInitialGame(character);
    setSelected(character);
    setGame(initial);
    setScreen("dashboard");
    trackEvent("character_selected", { character: character.key });
  };

  const applyChoice = (choice: Choice) => {
    if (!game) return;
    const next: GameState = {
      ...game,
      cash: game.cash + (choice.effect.cash ?? 0),
      stress: clamp(game.stress + (choice.effect.stress ?? 0)),
      savings: Math.max(0, game.savings + (choice.effect.savings ?? 0)),
      debt: Math.max(0, game.debt + (choice.effect.debt ?? 0)),
      iq: clamp(game.iq + (choice.effect.iq ?? 0)),
      hustle: clamp(game.hustle + (choice.effect.hustle ?? 0)),
      reputation: clamp(game.reputation + (choice.effect.reputation ?? 0)),
      xp: Math.max(0, game.xp + (choice.effect.xp ?? 0)),
      streak: Math.max(0, game.streak + (choice.effect.streak ?? 0)),
      monthlyIncome: game.monthlyIncome + ((choice.effect.cash ?? 0) > 0 ? (choice.effect.cash ?? 0) : 0),
      monthlyExpenses: game.monthlyExpenses + ((choice.effect.cash ?? 0) < 0 ? Math.abs(choice.effect.cash ?? 0) : 0),
      completedEvents: game.completedEvents + 1,
      lastReaction: choice.reaction,
      lastLesson: choice.lesson,
      recentEventIds: [...game.recentEventIds, event?.id ?? "unknown"].slice(-8),
    };
    next.badgeKeys = evaluateBadges(next);
    setGame(next);
    trackEvent("choice_made", { event_id: event?.id, choice_text: choice.text, snapshot: sponsorSnapshot(next) });
    if (next.week >= 4) {
      setScreen("summary");
      return;
    }
    next.week = game.week + 1;
    setGame(next);
    setScreen("outcome");
  };

  const continueAfterOutcome = async () => {
    if (!game) return;
    if (game.week === 2) return setScreen("challenge");
    if (game.week === 3) {
      setScreen("leaderboard");
      trackEvent("leaderboard_viewed", { month: game.month });
      const remote = await fetchLeaderboard();
      if (remote.length) setLeaderboard(remote);
      return;
    }
    setScreen("dashboard");
  };

  const nextMonth = async () => {
    if (!game) return;
    const score = scoreMonth(game);
    await submitLeaderboardScore(score, game.nickname || "Mtaani Player", game);
    trackEvent("month_completed", { score, snapshot: sponsorSnapshot(game) });
    const updated: GameState = {
      ...game,
      month: game.month + 1,
      week: 1,
      monthlyIncome: 0,
      monthlyExpenses: 0,
      completedEvents: 0,
      stress: clamp(game.stress - 6),
    };
    updated.badgeKeys = evaluateBadges(updated);
    setGame(updated);
    setScreen("dashboard");
  };

  const handleAuthSubmit = async () => {
    const email = authEmail.trim();
    const password = authPassword.trim();

    if (!email || !password) {
      setAuthMessage("Email and password are required.");
      return;
    }

    setAuthLoading(true);
    const nickname = game?.nickname?.trim() || "Mtaani Player";
    const result = authMode === "sign_up"
      ? await signUpWithEmail(email, password, nickname)
      : await signInWithEmail(email, password, nickname);

    await refreshAuthState();

    if (result.ok) {
      setAuthMessage(
        result.reason ?? (authMode === "sign_up" ? "Account created. Cloud save is ready." : "Signed in. Cloud save is ready.")
      );
      if (!result.reason) {
        setCloudMessage(authMode === "sign_up" ? "Account created. Cloud save iko ready." : "Cloud save imejiunga na account yako.");
      }
      setAuthPassword("");
    } else {
      setAuthMessage(`Auth failed: ${result.reason}`);
    }

    setAuthLoading(false);
  };

  const handleSignOut = async () => {
    setAuthLoading(true);
    const result = await signOutCurrentUser();
    if (result.ok) {
      setAuthUserEmail(null);
      setAuthMessage("Signed out.");
      setCloudMessage("Cloud save account imetoka.");
    } else {
      setAuthMessage(`Sign out failed: ${result.reason}`);
    }
    setAuthLoading(false);
  };

  const saveCloud = async () => {
    if (!game) return;
    const result = await saveGameToCloud(game);
    setCloudMessage(result.ok ? "Cloud save iko sawa." : `Cloud save imekataa: ${result.reason}`);
    if (!result.ok && result.reason) {
      setAuthMessage(result.reason);
    }
    trackEvent("cloud_save", { ok: result.ok });
  };

  const loadCloud = async () => {
    const result = await loadGameFromCloud();
    if (!result.game) {
      const message = result.reason === "No cloud save found yet."
        ? "Hakuna cloud save imepatikana bado."
        : `Cloud load imekataa: ${result.reason}`;
      setCloudMessage(message);
      if (result.reason && result.reason !== "No cloud save found yet.") {
        setAuthMessage(result.reason);
      }
      return;
    }
    setGame(result.game);
    setSelected(result.game.chosenCharacter ?? null);
    setScreen("dashboard");
    setCloudMessage("Cloud load imeingia safi.");
    trackEvent("cloud_load", { ok: true });
  };

  const authCardContent = authUserEmail ? (
    <>
      <div className="mt-4 rounded-2xl border border-emerald-900/60 bg-emerald-950/30 p-4 text-sm text-emerald-100">
        Signed in as <span className="font-semibold">{authUserEmail}</span>
      </div>
      <div className="mt-4 flex gap-2 flex-wrap">
        <button className="btn-secondary" onClick={loadCloud}>Load Cloud Save</button>
        <button className="btn-secondary" onClick={handleSignOut} disabled={authLoading}>Sign Out</button>
      </div>
    </>
  ) : (
    <>
      <div className="mt-5 inline-flex rounded-2xl border border-slate-800 p-1">
        <button
          className={`rounded-xl px-4 py-2 text-sm ${authMode === "sign_up" ? "bg-slate-100 text-slate-950" : "text-slate-300"}`}
          onClick={() => setAuthMode("sign_up")}
          type="button"
        >
          Create Account
        </button>
        <button
          className={`rounded-xl px-4 py-2 text-sm ${authMode === "sign_in" ? "bg-slate-100 text-slate-950" : "text-slate-300"}`}
          onClick={() => setAuthMode("sign_in")}
          type="button"
        >
          Sign In
        </button>
      </div>
      <input
        type="email"
        value={authEmail}
        onChange={(e) => setAuthEmail(e.target.value)}
        className={inputClassName}
        placeholder="Email address"
      />
      <input
        type="password"
        value={authPassword}
        onChange={(e) => setAuthPassword(e.target.value)}
        className={inputClassName}
        placeholder="Password"
      />
      <button className="btn-primary mt-4 w-full" onClick={handleAuthSubmit} disabled={authLoading} type="button">
        {authLoading ? "Please wait..." : authMode === "sign_up" ? "Create Cloud Account" : "Sign In to Cloud Save"}
      </button>
    </>
  );

  return (
    <main className="mx-auto min-h-screen max-w-7xl p-4 md:p-8">
      {screen === "welcome" && (
        <div className="grid gap-6 md:grid-cols-2">
          <Card className="p-8">
            <h1 className="text-4xl font-bold">Cashflow Mtaani</h1>
            <p className="mt-4 text-lg text-slate-300">Secure bag. Avoid pressure. Build your lane.</p>
            <div className="mt-5 grid gap-3">
              <div className="rounded-2xl border border-slate-800 p-4">Mtaani kila move ya pesa ikona consequence.</div>
              <div className="rounded-2xl border border-slate-800 p-4">Spend vibaya, pressure inapanda.</div>
              <div className="rounded-2xl border border-slate-800 p-4">Plan smart, cashflow inaanza kushika.</div>
            </div>
            <div className="mt-6 flex gap-3 flex-wrap">
              <button className="btn-primary" onClick={() => setScreen("select")}>Start Game</button>
              <button className="btn-secondary" onClick={loadCloud} disabled={!cloudReady}>Load Cloud Save</button>
            </div>
            {cloudMessage && <p className="mt-3 text-sm text-slate-400">{cloudMessage}</p>}
          </Card>

          <Card className="p-8">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <div className="text-sm uppercase tracking-[0.2em] text-slate-500">Cloud Access</div>
                <h2 className="mt-2 text-2xl font-bold">Use email auth for save and sync</h2>
              </div>
              <span className="badge">{cloudReady ? "Signed In" : "Supabase Auth"}</span>
            </div>
            <p className="mt-3 text-sm text-slate-400">
              Create an account or sign in to save progress, load it on another device, and submit leaderboard runs with a real user session.
            </p>
            {authCardContent}
            {authMessage && <p className="mt-3 text-sm text-slate-400">{authMessage}</p>}
            <div className="mt-6 grid grid-cols-2 gap-4">
              <div className="rounded-3xl border border-slate-800 p-5"><Coins className="mb-3 h-8 w-8" /><div className="font-semibold">Earn Doh</div><div className="mt-1 text-sm text-slate-400">Salary, gigs, biashara, nduthi, side hustle.</div></div>
              <div className="rounded-3xl border border-slate-800 p-5"><PiggyBank className="mb-3 h-8 w-8" /><div className="font-semibold">Build Buffer</div><div className="mt-1 text-sm text-slate-400">Emergency fund first. Pressure later.</div></div>
              <div className="rounded-3xl border border-slate-800 p-5"><TrendingUp className="mb-3 h-8 w-8" /><div className="font-semibold">Grow Smart</div><div className="mt-1 text-sm text-slate-400">Hustle, save, invest, repeat.</div></div>
              <div className="rounded-3xl border border-slate-800 p-5"><Flame className="mb-3 h-8 w-8" /><div className="font-semibold">Sponsor-ready</div><div className="mt-1 text-sm text-slate-400">Engagement and challenge surfaces are built in.</div></div>
            </div>
          </Card>
        </div>
      )}

      {screen === "select" && (
        <div className="space-y-6">
          <div><h1 className="text-3xl font-bold">Chagua Character Yako</h1><p className="mt-2 text-slate-400">Kila mmoja ako na pressure yake. Chagua lane yako uone kama utaeza kusecure bag bila kujichoma.</p></div>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {characters.map((character: any) => (
              <Card key={character.key} className="p-5">
                <div className="flex items-center justify-between"><div className="flex items-center gap-2 text-lg font-semibold">{iconMap[character.key]} {character.name}</div><span className="badge">{character.difficulty}</span></div>
                <p className="mt-3 text-sm text-slate-400">{character.tagline}</p>
                <div className="mt-3 text-sm">Perk: <span className="font-medium">{character.specialPerk}</span></div>
                <button className="btn-primary mt-4 w-full" onClick={() => { setSelected(character); setScreen("detail"); }}>Angalia Stats</button>
              </Card>
            ))}
          </div>
        </div>
      )}

      {screen === "detail" && selected && (
        <Card className="p-8">
          <div className="flex items-center justify-between gap-4 flex-wrap"><div><div className="flex items-center gap-2 text-3xl font-bold">{iconMap[selected.key]} {selected.name}</div><p className="mt-2 text-slate-400">{selected.intro}</p></div><span className="badge">{selected.difficulty}</span></div>
          <div className="mt-6 grid gap-3 md:grid-cols-3"><StatCard label="Cash" value={`KSh ${selected.stats.cash.toLocaleString()}`} /><StatCard label="Debt" value={`KSh ${selected.stats.debt.toLocaleString()}`} /><StatCard label="Savings" value={`KSh ${selected.stats.savings.toLocaleString()}`} /></div>
          <div className="mt-6 flex gap-3"><button className="btn-secondary" onClick={() => setScreen("select")}>Rudi</button><button className="btn-primary" onClick={() => startGame(selected)}>Start Hii Life</button></div>
        </Card>
      )}

      {screen === "dashboard" && game && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4 flex-wrap"><div><h1 className="text-3xl font-bold">Month {game.month} - Week {game.week}</h1><p className="mt-2 text-slate-400">{game.chosenCharacter?.name}: {game.chosenCharacter?.tagline}</p></div><div className="flex gap-2 flex-wrap"><span className="badge">{wealthLabel(netWorth(game))}</span><span className="badge">XP {game.xp}</span><span className="badge">Streak {game.streak}</span></div></div>
          <div className="grid gap-3 md:grid-cols-3 xl:grid-cols-6"><StatCard label="Cash" value={`KSh ${game.cash.toLocaleString()}`} /><StatCard label="Savings" value={`KSh ${game.savings.toLocaleString()}`} /><StatCard label="Debt" value={`KSh ${game.debt.toLocaleString()}`} /><StatCard label="Net Worth" value={`KSh ${netWorth(game).toLocaleString()}`} /><StatCard label="Income" value={`KSh ${game.monthlyIncome.toLocaleString()}`} /><StatCard label="Expenses" value={`KSh ${game.monthlyExpenses.toLocaleString()}`} /></div>
          <div className="grid gap-4 lg:grid-cols-3"><Card className="p-6 lg:col-span-2"><div className="flex items-center justify-between gap-4 flex-wrap"><div><div className="text-lg font-semibold">Cheza Round</div><div className="mt-1 text-sm text-slate-400">Msee, next move ndio itaamua kama pressure inapanda ama bag inaanza kushika.</div></div><button className="btn-primary" onClick={() => { trackEvent("event_viewed", { event_id: event?.id, snapshot: sponsorSnapshot(game) }); setScreen("event"); }}>Next Event</button></div></Card><Card className="p-6 border-dashed"><div className="text-sm text-slate-400">Challenge ya mwezi</div><div className="mt-2 font-semibold">{currentChallengeForMonth(game.month)}</div><div className="mt-2 text-xs text-slate-500">Sponsor-ready slot: weekly challenge branding can live here cleanly.</div></Card></div>
          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-6 lg:col-span-2"><div className="flex items-center gap-2 font-semibold"><Medal className="h-4 w-4" /> Badges</div>{unlockedBadges.length ? <div className="mt-3 flex gap-2 flex-wrap">{unlockedBadges.map((badge: any) => <span key={badge.key} className="badge">{badge.title}</span>)}</div> : <div className="mt-3 text-sm text-slate-400">Bado hakuna badge. Jipange proper round chache zijazo.</div>}</Card>
            <Card className="p-6">
              <div className="font-semibold">Cloud & Profile</div>
              <input value={game.nickname ?? ""} onChange={(e) => setGame({ ...game, nickname: e.target.value })} className={inputClassName} placeholder="Nickname ya leaderboard" />
              <div className="mt-3 text-sm text-slate-400">
                {cloudReady ? `Cloud account: ${authUserEmail}` : "Create an account or sign in below before using cloud save."}
              </div>
              {!cloudReady && (
                <>
                  <div className="mt-4 inline-flex rounded-2xl border border-slate-800 p-1">
                    <button
                      className={`rounded-xl px-4 py-2 text-sm ${authMode === "sign_up" ? "bg-slate-100 text-slate-950" : "text-slate-300"}`}
                      onClick={() => setAuthMode("sign_up")}
                      type="button"
                    >
                      Create Account
                    </button>
                    <button
                      className={`rounded-xl px-4 py-2 text-sm ${authMode === "sign_in" ? "bg-slate-100 text-slate-950" : "text-slate-300"}`}
                      onClick={() => setAuthMode("sign_in")}
                      type="button"
                    >
                      Sign In
                    </button>
                  </div>
                  <input type="email" value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} className={inputClassName} placeholder="Email address" />
                  <input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} className={inputClassName} placeholder="Password" />
                  <button className="btn-primary mt-4 w-full" onClick={handleAuthSubmit} disabled={authLoading} type="button">
                    {authLoading ? "Please wait..." : authMode === "sign_up" ? "Create Cloud Account" : "Sign In to Cloud Save"}
                  </button>
                </>
              )}
              {cloudReady && (
                <div className="mt-3 flex gap-2 flex-wrap">
                  <button className="btn-secondary" onClick={handleSignOut} disabled={authLoading}>Sign Out</button>
                </div>
              )}
              <div className="mt-4 flex gap-2 flex-wrap">
                <button className="btn-secondary" onClick={saveCloud} disabled={!cloudReady}>Save Cloud</button>
                <button className="btn-secondary" onClick={loadCloud} disabled={!cloudReady}>Load Cloud</button>
              </div>
              {authMessage && <div className="mt-3 text-xs text-slate-400">{authMessage}</div>}
              {cloudMessage && <div className="mt-2 text-xs text-slate-400">{cloudMessage}</div>}
            </Card>
          </div>
        </div>
      )}

      {screen === "event" && event && (
        <Card className="p-8"><div className="flex items-center justify-between gap-4 flex-wrap"><h1 className="text-3xl font-bold">{event.title}</h1><div className="flex gap-2"><span className="badge">{event.tag}</span><span className="badge">{event.rarity}</span></div></div><p className="mt-4 text-lg text-slate-300">{event.body}</p><div className="mt-6 grid gap-3">{event.choices.map((choice: any, i: number) => <button key={i} className="btn-secondary justify-start p-4 text-left h-auto" onClick={() => applyChoice(choice)}>{choice.text}</button>)}</div></Card>
      )}

      {screen === "outcome" && game && (
        <Card className="p-8"><div className="text-3xl font-bold">Umeamua hivi</div><div className="mt-3 text-xl">{game.lastReaction}</div><div className="mt-4 rounded-2xl border border-slate-800 p-4 text-slate-300">{game.lastLesson}</div><div className="mt-6 grid gap-3 md:grid-cols-4"><StatCard label="Cash" value={`KSh ${game.cash.toLocaleString()}`} /><StatCard label="Savings" value={`KSh ${game.savings.toLocaleString()}`} /><StatCard label="Debt" value={`KSh ${game.debt.toLocaleString()}`} /><StatCard label="Stress" value={`${game.stress}%`} /></div><button className="btn-primary mt-6" onClick={continueAfterOutcome}>Next Move</button></Card>
      )}

      {screen === "challenge" && game && (
        <Card className="p-8"><div className="text-3xl font-bold">Challenge ya Leo</div><div className="mt-4 rounded-2xl border border-slate-800 p-4 text-lg">{currentChallengeForMonth(game.month)}</div><div className="mt-4 grid gap-3 md:grid-cols-3"><div className="rounded-2xl border border-slate-800 p-4"><PiggyBank className="mb-2 h-5 w-5" /><div className="font-semibold">Reward</div><div className="text-sm text-slate-400">XP boost + badge progress</div></div><div className="rounded-2xl border border-slate-800 p-4"><TrendingUp className="mb-2 h-5 w-5" /><div className="font-semibold">Flex</div><div className="text-sm text-slate-400">Shows up in future sponsor-ready challenge hub</div></div><div className="rounded-2xl border border-slate-800 p-4"><Flame className="mb-2 h-5 w-5" /><div className="font-semibold">Rule</div><div className="text-sm text-slate-400">No pay-to-win. Smart moves first.</div></div></div><button className="btn-primary mt-6" onClick={() => setScreen("dashboard")}>Continue Game</button></Card>
      )}

      {screen === "leaderboard" && (
        <Card className="p-8"><div className="flex items-center justify-between gap-4 flex-wrap"><div className="text-3xl font-bold">Mtaa Leaderboard</div><span className="badge">Sponsor-safe social slot</span></div><div className="mt-5 space-y-3">{leaderboard.map((row: any, index: number) => <div key={`${row.nickname || row.name}-${index}`} className="rounded-2xl border border-slate-800 p-4 flex items-center justify-between gap-3"><div><div className="font-semibold">{index + 1}. {row.nickname || row.name}</div><div className="text-sm text-slate-400">{row.badge || row.chosen_character || "Leaderboard Player"}</div></div><div className="font-semibold">KSh {(row.score || row.net_worth || 0).toLocaleString()}</div></div>)}</div><button className="btn-primary mt-6" onClick={() => setScreen("dashboard")}>Back to Game</button></Card>
      )}

      {screen === "summary" && game && (
        <Card className="p-8"><div className="text-3xl font-bold">Month Complete</div><div className="mt-3 text-lg">{netWorth(game) > 0 ? "Cashflow yako iko positive. Umeonyesha rada safi." : "Pressure imekupita hii mwezi. Reset akili, then urudi stronger."}</div><div className="mt-6 grid gap-3 md:grid-cols-3 xl:grid-cols-6"><StatCard label="Income" value={`KSh ${game.monthlyIncome.toLocaleString()}`} /><StatCard label="Expenses" value={`KSh ${game.monthlyExpenses.toLocaleString()}`} /><StatCard label="Savings" value={`KSh ${game.savings.toLocaleString()}`} /><StatCard label="Debt" value={`KSh ${game.debt.toLocaleString()}`} /><StatCard label="Stress" value={`${game.stress}%`} /><StatCard label="Score" value={scoreMonth(game).toString()} /></div><div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3"><div className="rounded-2xl border border-slate-800 p-4"><div className="font-semibold">Wealth Level</div><div className="mt-2 text-2xl font-bold">{wealthLabel(netWorth(game))}</div></div><div className="rounded-2xl border border-slate-800 p-4"><div className="font-semibold">Lesson ya Mwezi</div><div className="mt-2 text-slate-300">Bag haisecuriwi na vibes, inasecuriwa na moves.</div></div><div className="rounded-2xl border border-slate-800 p-4"><div className="font-semibold">Badges</div><div className="mt-2 text-slate-300">{unlockedBadges.length ? unlockedBadges.map((b: any) => b.title).join(", ") : "Bado hakuna badge unlock ya maana."}</div></div></div><div className="mt-5 rounded-2xl border border-dashed border-slate-700 p-4 text-sm text-slate-400">Sponsor slot idea: monthly branded challenge recap, savings mission partner, or campus leaderboard season sponsor.</div><div className="mt-6 flex gap-3 flex-wrap"><button className="btn-primary" onClick={nextMonth}>Next Month</button><button className="btn-secondary" onClick={() => { localStorage.removeItem(STORAGE_KEY); setGame(null); setSelected(null); setScreen("select"); }}>Change Character</button></div></Card>
      )}
    </main>
  );
}
