import { supabase } from "@/lib/supabase";

export type SponsorDashboardSummary = {
  totalEvents: number;
  uniquePlayers: number;
  totalMonthCompleted: number;
  totalCloudSaves: number;
  avgNetWorth: number;
  avgStress: number;
  monthlyEvents: Array<{ month_key: string; total_events: number; unique_players: number }>;
  eventBreakdown: Array<{ event_name: string; total_events: number; unique_players: number }>;
  characterBreakdown: Array<{ character_key: string; total_events: number }>;
  dailyMetrics: Array<{ metric_date: string; character_key: string | null; event_name: string; count_value: number }>;
};

const EMPTY_SUMMARY: SponsorDashboardSummary = {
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

export async function fetchSponsorDashboardSummary(): Promise<SponsorDashboardSummary> {
  if (!supabase) return EMPTY_SUMMARY;

  const [dashboardRes, dailyRes] = await Promise.all([
    supabase.from("sponsor_admin_dashboard").select("month_key,event_name,total_events,unique_players,avg_net_worth,avg_stress"),
    supabase
      .from("sponsor_daily_metrics")
      .select("metric_date,character_key,event_name,count_value")
      .order("metric_date", { ascending: false })
      .limit(100),
  ]);

  const dashboardRows = dashboardRes.data ?? [];
  const dailyRows = dailyRes.data ?? [];

  const totalEvents = dashboardRows.reduce((sum, row) => sum + Number(row.total_events ?? 0), 0);
  const uniquePlayers = Math.max(
    0,
    ...dashboardRows.map((row) => Number(row.unique_players ?? 0)),
  );

  const monthCompletedRow = dashboardRows.find((row) => row.event_name === "month_completed");
  const cloudSaveRow = dashboardRows.find((row) => row.event_name === "cloud_save");

  const avgNetWorthRows = dashboardRows.filter((row) => row.avg_net_worth !== null);
  const avgStressRows = dashboardRows.filter((row) => row.avg_stress !== null);

  const avgNetWorth = avgNetWorthRows.length
    ? avgNetWorthRows.reduce((sum, row) => sum + Number(row.avg_net_worth ?? 0), 0) / avgNetWorthRows.length
    : 0;
  const avgStress = avgStressRows.length
    ? avgStressRows.reduce((sum, row) => sum + Number(row.avg_stress ?? 0), 0) / avgStressRows.length
    : 0;

  const monthlyMap = new Map<string, { month_key: string; total_events: number; unique_players: number }>();
  const eventMap = new Map<string, { event_name: string; total_events: number; unique_players: number }>();
  const charMap = new Map<string, { character_key: string; total_events: number }>();

  dashboardRows.forEach((row) => {
    const monthKey = String(row.month_key ?? "unknown");
    const eventName = String(row.event_name ?? "unknown");
    const total = Number(row.total_events ?? 0);
    const players = Number(row.unique_players ?? 0);

    const monthEntry = monthlyMap.get(monthKey) ?? { month_key: monthKey, total_events: 0, unique_players: 0 };
    monthEntry.total_events += total;
    monthEntry.unique_players = Math.max(monthEntry.unique_players, players);
    monthlyMap.set(monthKey, monthEntry);

    const eventEntry = eventMap.get(eventName) ?? { event_name: eventName, total_events: 0, unique_players: 0 };
    eventEntry.total_events += total;
    eventEntry.unique_players = Math.max(eventEntry.unique_players, players);
    eventMap.set(eventName, eventEntry);
  });

  dailyRows.forEach((row) => {
    const characterKey = row.character_key ? String(row.character_key) : "unknown";
    const charEntry = charMap.get(characterKey) ?? { character_key: characterKey, total_events: 0 };
    charEntry.total_events += Number(row.count_value ?? 0);
    charMap.set(characterKey, charEntry);
  });

  return {
    totalEvents,
    uniquePlayers,
    totalMonthCompleted: Number(monthCompletedRow?.total_events ?? 0),
    totalCloudSaves: Number(cloudSaveRow?.total_events ?? 0),
    avgNetWorth,
    avgStress,
    monthlyEvents: Array.from(monthlyMap.values()).sort((a, b) => a.month_key.localeCompare(b.month_key)),
    eventBreakdown: Array.from(eventMap.values()).sort((a, b) => b.total_events - a.total_events),
    characterBreakdown: Array.from(charMap.values()).sort((a, b) => b.total_events - a.total_events),
    dailyMetrics: dailyRows.map((row) => ({
      metric_date: String(row.metric_date),
      character_key: row.character_key ? String(row.character_key) : null,
      event_name: String(row.event_name),
      count_value: Number(row.count_value ?? 0),
    })),
  };
}
