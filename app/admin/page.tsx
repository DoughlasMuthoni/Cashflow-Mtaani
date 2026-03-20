"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { fetchSponsorDashboardSummary, type SponsorDashboardSummary } from "@/lib/admin";
import { Card, StatCard } from "@/components/ui";

const EMPTY: SponsorDashboardSummary = {
  totalEvents: 0,
  uniquePlayers: 0,
  totalMonthCompleted: 0,
  totalCloudSaves: 0,
  avgNetWorth: 0,
  avgStress: 0,
  monthlyEvents: [],
  eventBreakdown: [],
  characterBreakdown: [],
  dailyMetrics: [],
};

export default function AdminPage() {
  const [data, setData] = useState<SponsorDashboardSummary>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    async function run() {
      setLoading(true);
      setError(null);
      try {
        const summary = await fetchSponsorDashboardSummary();
        if (isMounted) setData(summary);
      } catch (err) {
        if (isMounted) setError(err instanceof Error ? err.message : "Failed to load sponsor dashboard.");
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    run();
    return () => {
      isMounted = false;
    };
  }, []);

  const topEvents = useMemo(() => data.eventBreakdown.slice(0, 8), [data.eventBreakdown]);
  const topCharacters = useMemo(() => data.characterBreakdown.slice(0, 6), [data.characterBreakdown]);
  const recentDaily = useMemo(() => data.dailyMetrics.slice(0, 12), [data.dailyMetrics]);

  return (
    <main className="mx-auto max-w-7xl p-6 md:p-10 text-white">
      <div className="mb-8 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl md:text-4xl font-bold">Sponsor / Admin Dashboard</h1>
          <p className="mt-2 text-slate-400">
            Live reporting surface for sponsor-ready engagement, completion, and character-level traction.
          </p>
        </div>
        <div className="flex gap-3">
          <Link href="/" className="btn-secondary">Back to Game</Link>
        </div>
      </div>

      {loading ? (
        <Card className="p-8 text-slate-300">Loading sponsor dashboard...</Card>
      ) : error ? (
        <Card className="p-8 text-red-300">{error}</Card>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-6">
            <StatCard label="Total Events" value={data.totalEvents.toLocaleString()} />
            <StatCard label="Unique Players" value={data.uniquePlayers.toLocaleString()} />
            <StatCard label="Month Completed" value={data.totalMonthCompleted.toLocaleString()} />
            <StatCard label="Cloud Saves" value={data.totalCloudSaves.toLocaleString()} />
            <StatCard label="Avg Net Worth" value={`KSh ${Math.round(data.avgNetWorth).toLocaleString()}`} />
            <StatCard label="Avg Stress" value={`${Math.round(data.avgStress)}%`} />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-xl font-semibold">Monthly Rollup</h2>
              <div className="mt-4 space-y-3">
                {data.monthlyEvents.length ? data.monthlyEvents.map((row) => (
                  <div key={row.month_key} className="rounded-2xl border border-slate-800 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div className="font-medium">{row.month_key}</div>
                      <div className="text-sm text-slate-400">{row.unique_players.toLocaleString()} players</div>
                    </div>
                    <div className="mt-2 text-2xl font-bold">{row.total_events.toLocaleString()} events</div>
                  </div>
                )) : <div className="text-slate-400">No monthly rollup data yet.</div>}
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-xl font-semibold">Top Event Types</h2>
              <div className="mt-4 space-y-3">
                {topEvents.length ? topEvents.map((row) => (
                  <div key={row.event_name} className="rounded-2xl border border-slate-800 p-4 flex items-center justify-between gap-3">
                    <div>
                      <div className="font-medium">{row.event_name}</div>
                      <div className="text-sm text-slate-400">{row.unique_players.toLocaleString()} unique players</div>
                    </div>
                    <div className="text-xl font-bold">{row.total_events.toLocaleString()}</div>
                  </div>
                )) : <div className="text-slate-400">No event data yet.</div>}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-xl font-semibold">Character Traction</h2>
              <div className="mt-4 space-y-3">
                {topCharacters.length ? topCharacters.map((row) => (
                  <div key={row.character_key} className="rounded-2xl border border-slate-800 p-4 flex items-center justify-between gap-3">
                    <div className="font-medium capitalize">{row.character_key.replace(/_/g, " ")}</div>
                    <div className="text-xl font-bold">{row.total_events.toLocaleString()}</div>
                  </div>
                )) : <div className="text-slate-400">No character data yet.</div>}
              </div>
            </Card>

            <Card className="p-6">
              <h2 className="text-xl font-semibold">Recent Daily Metrics</h2>
              <div className="mt-4 space-y-3">
                {recentDaily.length ? recentDaily.map((row, idx) => (
                  <div key={`${row.metric_date}-${row.event_name}-${idx}`} className="rounded-2xl border border-slate-800 p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-medium">{row.event_name}</div>
                        <div className="text-sm text-slate-400">{row.metric_date} • {row.character_key ?? "unknown"}</div>
                      </div>
                      <div className="text-xl font-bold">{row.count_value.toLocaleString()}</div>
                    </div>
                  </div>
                )) : <div className="text-slate-400">No daily metrics yet.</div>}
              </div>
            </Card>
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Card className="p-6 border-dashed">
              <h3 className="font-semibold">Challenge Hub Sponsor</h3>
              <p className="mt-2 text-sm text-slate-400">
                Best sponsor slot for clean educational branding with completion metrics.
              </p>
            </Card>
            <Card className="p-6 border-dashed">
              <h3 className="font-semibold">Month Summary Sponsor</h3>
              <p className="mt-2 text-sm text-slate-400">
                Strong position for recap storytelling tied to cashflow learning outcomes.
              </p>
            </Card>
            <Card className="p-6 border-dashed">
              <h3 className="font-semibold">Campus Season Sponsor</h3>
              <p className="mt-2 text-sm text-slate-400">
                Future expansion surface for competitions, cohorts, and county/campus reporting.
              </p>
            </Card>
          </div>
        </div>
      )}
    </main>
  );
}
