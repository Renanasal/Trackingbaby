"use client";

import { useState, useEffect, useCallback } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

interface Baby {
  id: string;
  name: string;
  birth_date: string;
}

interface Feeding {
  id: string;
  baby_id: string;
  type: string;
  started_at: string;
  ended_at: string | null;
  amount_ml: number | null;
  notes: string | null;
}

interface SleepSession {
  id: string;
  baby_id: string;
  started_at: string;
  ended_at: string | null;
  quality: string | null;
  notes: string | null;
}

interface Prediction {
  nextExpectedTime: string;
  confidence: number;
  averageInterval: number;
  averageDuration: number;
  pattern: string;
}

interface DailySummary {
  date: string;
  feeding: { count: number; avgDurationMin: number | null; totalMl: number | null };
  sleep: { count: number; totalMin: number; avgDurationMin: number | null };
}

interface Trends {
  feedingTrends: { day: string; count: number; total_ml: number | null }[];
  sleepTrends: { day: string; count: number; total_min: number }[];
}

type Tab = "dashboard" | "feeding" | "sleep";

export default function Home() {
  const [babies, setBabies] = useState<Baby[]>([]);
  const [selectedBaby, setSelectedBaby] = useState<Baby | null>(null);
  const [tab, setTab] = useState<Tab>("dashboard");
  const [showAddBaby, setShowAddBaby] = useState(false);

  // Form states
  const [babyName, setBabyName] = useState("");
  const [babyBirthDate, setBabyBirthDate] = useState("");

  // Data
  const [feedings, setFeedings] = useState<Feeding[]>([]);
  const [sleepSessions, setSleepSessions] = useState<SleepSession[]>([]);
  const [feedingPrediction, setFeedingPrediction] = useState<Prediction | null>(null);
  const [sleepPrediction, setSleepPrediction] = useState<Prediction | null>(null);
  const [summary, setSummary] = useState<DailySummary | null>(null);
  const [trends, setTrends] = useState<Trends | null>(null);

  // Feeding form
  const [feedingType, setFeedingType] = useState<"breast" | "bottle" | "solid">("bottle");
  const [feedingStart, setFeedingStart] = useState("");
  const [feedingEnd, setFeedingEnd] = useState("");
  const [feedingAmount, setFeedingAmount] = useState("");
  const [feedingNotes, setFeedingNotes] = useState("");

  // Sleep form
  const [sleepStart, setSleepStart] = useState("");
  const [sleepEnd, setSleepEnd] = useState("");
  const [sleepQuality, setSleepQuality] = useState<"good" | "fair" | "poor">("good");
  const [sleepNotes, setSleepNotes] = useState("");

  const fetchBabies = useCallback(async () => {
    const res = await fetch("/api/babies");
    const data = await res.json();
    setBabies(data);
    if (data.length > 0 && !selectedBaby) {
      setSelectedBaby(data[0]);
    }
  }, [selectedBaby]);

  const fetchData = useCallback(async () => {
    if (!selectedBaby) return;
    const [feedRes, sleepRes, predRes] = await Promise.all([
      fetch(`/api/feedings?baby_id=${selectedBaby.id}`),
      fetch(`/api/sleep?baby_id=${selectedBaby.id}`),
      fetch(`/api/predictions?baby_id=${selectedBaby.id}`),
    ]);
    setFeedings(await feedRes.json());
    setSleepSessions(await sleepRes.json());
    const preds = await predRes.json();
    setFeedingPrediction(preds.feeding || null);
    setSleepPrediction(preds.sleep || null);
    setSummary(preds.todaySummary || null);
    setTrends(preds.weeklyTrends || null);
  }, [selectedBaby]);

  useEffect(() => {
    fetchBabies();
  }, [fetchBabies]);

  useEffect(() => {
    if (selectedBaby) fetchData();
  }, [selectedBaby, fetchData]);

  const addBaby = async () => {
    if (!babyName || !babyBirthDate) return;
    await fetch("/api/babies", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: babyName, birth_date: babyBirthDate }),
    });
    setBabyName("");
    setBabyBirthDate("");
    setShowAddBaby(false);
    const res = await fetch("/api/babies");
    const data = await res.json();
    setBabies(data);
    if (!selectedBaby) setSelectedBaby(data[0]);
  };

  const addFeeding = async () => {
    if (!selectedBaby || !feedingStart) return;
    await fetch("/api/feedings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baby_id: selectedBaby.id,
        type: feedingType,
        started_at: new Date(feedingStart).toISOString(),
        ended_at: feedingEnd ? new Date(feedingEnd).toISOString() : null,
        amount_ml: feedingAmount ? parseInt(feedingAmount) : null,
        notes: feedingNotes || null,
      }),
    });
    setFeedingStart("");
    setFeedingEnd("");
    setFeedingAmount("");
    setFeedingNotes("");
    fetchData();
  };

  const addSleep = async () => {
    if (!selectedBaby || !sleepStart) return;
    await fetch("/api/sleep", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baby_id: selectedBaby.id,
        started_at: new Date(sleepStart).toISOString(),
        ended_at: sleepEnd ? new Date(sleepEnd).toISOString() : null,
        quality: sleepQuality,
        notes: sleepNotes || null,
      }),
    });
    setSleepStart("");
    setSleepEnd("");
    setSleepNotes("");
    fetchData();
  };

  const deleteFeeding = async (id: string) => {
    await fetch(`/api/feedings?id=${id}`, { method: "DELETE" });
    fetchData();
  };

  const deleteSleep = async (id: string) => {
    await fetch(`/api/sleep?id=${id}`, { method: "DELETE" });
    fetchData();
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const formatDuration = (minutes: number) => {
    const hrs = Math.floor(minutes / 60);
    const mins = Math.round(minutes % 60);
    if (hrs === 0) return `${mins}m`;
    return `${hrs}h ${mins}m`;
  };

  const timeUntil = (iso: string) => {
    const diff = new Date(iso).getTime() - Date.now();
    if (diff < 0) return "overdue";
    const mins = Math.round(diff / 60000);
    if (mins < 60) return `in ${mins}m`;
    const hrs = Math.floor(mins / 60);
    const remainMins = mins % 60;
    return `in ${hrs}h ${remainMins}m`;
  };

  // If no babies yet, show setup screen
  if (babies.length === 0 && !showAddBaby) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-6">
        <div className="text-6xl">👶</div>
        <h2 className="text-2xl font-bold text-gray-800">Welcome to Baby Tracker</h2>
        <p className="text-gray-500 text-center max-w-md">
          Track your baby&apos;s feeding and sleep patterns to get smart predictions
          about their next feeding and nap times.
        </p>
        <button onClick={() => setShowAddBaby(true)} className="btn-primary text-lg px-8 py-3">
          Add Your Baby
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Baby selector + Add baby */}
      <div className="flex items-center gap-3 flex-wrap">
        {babies.map((baby) => (
          <button
            key={baby.id}
            onClick={() => setSelectedBaby(baby)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
              selectedBaby?.id === baby.id
                ? "bg-indigo-500 text-white"
                : "bg-white text-gray-600 border border-gray-200 hover:border-indigo-300"
            }`}
          >
            {baby.name}
          </button>
        ))}
        <button
          onClick={() => setShowAddBaby(!showAddBaby)}
          className="px-3 py-2 rounded-xl text-sm text-gray-400 hover:text-gray-600 border border-dashed border-gray-300 hover:border-gray-400"
        >
          + Add Baby
        </button>
      </div>

      {/* Add baby form */}
      {showAddBaby && (
        <div className="card">
          <h3 className="font-semibold mb-3">Add a Baby</h3>
          <div className="flex gap-3 items-end flex-wrap">
            <div>
              <label className="text-xs text-gray-500 block mb-1">Name</label>
              <input
                type="text"
                value={babyName}
                onChange={(e) => setBabyName(e.target.value)}
                className="input-field"
                placeholder="Baby's name"
              />
            </div>
            <div>
              <label className="text-xs text-gray-500 block mb-1">Birth Date</label>
              <input
                type="date"
                value={babyBirthDate}
                onChange={(e) => setBabyBirthDate(e.target.value)}
                className="input-field"
              />
            </div>
            <button onClick={addBaby} className="btn-primary">
              Save
            </button>
          </div>
        </div>
      )}

      {selectedBaby && (
        <>
          {/* Tab navigation */}
          <div className="flex gap-1 bg-white rounded-xl p-1 border border-gray-100">
            {(["dashboard", "feeding", "sleep"] as Tab[]).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`flex-1 py-2 px-4 rounded-lg text-sm font-medium transition-colors capitalize ${
                  tab === t ? "bg-indigo-500 text-white" : "text-gray-500 hover:text-gray-700"
                }`}
              >
                {t === "feeding" ? "🍼 Feeding" : t === "sleep" ? "😴 Sleep" : "📊 Dashboard"}
              </button>
            ))}
          </div>

          {/* Dashboard tab */}
          {tab === "dashboard" && (
            <div className="space-y-4">
              {/* Predictions */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Feeding prediction */}
                <div className="card border-l-4 border-l-rose-400">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xl">🍼</span>
                    <h3 className="font-semibold text-gray-800">Next Feeding</h3>
                  </div>
                  {feedingPrediction ? (
                    <div className="space-y-2">
                      <div className="text-2xl font-bold text-rose-500">
                        {timeUntil(feedingPrediction.nextExpectedTime)}
                      </div>
                      <div className="text-sm text-gray-500">
                        {formatTime(feedingPrediction.nextExpectedTime)}
                      </div>
                      <div className="flex gap-4 text-xs text-gray-400">
                        <span>Avg interval: {formatDuration(feedingPrediction.averageInterval)}</span>
                        <span>Confidence: {Math.round(feedingPrediction.confidence * 100)}%</span>
                      </div>
                      <div className="text-xs text-indigo-500 bg-indigo-50 px-2 py-1 rounded-lg inline-block">
                        {feedingPrediction.pattern}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">
                      Log at least 3 feedings to see predictions
                    </p>
                  )}
                </div>

                {/* Sleep prediction */}
                <div className="card border-l-4 border-l-teal-400">
                  <div className="flex items-center gap-2 mb-3">
                    <span className="text-xl">😴</span>
                    <h3 className="font-semibold text-gray-800">Next Sleep</h3>
                  </div>
                  {sleepPrediction ? (
                    <div className="space-y-2">
                      <div className="text-2xl font-bold text-teal-500">
                        {timeUntil(sleepPrediction.nextExpectedTime)}
                      </div>
                      <div className="text-sm text-gray-500">
                        {formatTime(sleepPrediction.nextExpectedTime)}
                      </div>
                      <div className="flex gap-4 text-xs text-gray-400">
                        <span>Avg interval: {formatDuration(sleepPrediction.averageInterval)}</span>
                        <span>Confidence: {Math.round(sleepPrediction.confidence * 100)}%</span>
                      </div>
                      <div className="text-xs text-indigo-500 bg-indigo-50 px-2 py-1 rounded-lg inline-block">
                        {sleepPrediction.pattern}
                      </div>
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400">
                      Log at least 3 sleep sessions to see predictions
                    </p>
                  )}
                </div>
              </div>

              {/* Today's summary */}
              {summary && (
                <div className="card">
                  <h3 className="font-semibold text-gray-800 mb-3">Today&apos;s Summary</h3>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <div className="text-center">
                      <div className="text-2xl font-bold text-rose-500">{summary.feeding.count}</div>
                      <div className="text-xs text-gray-400">Feedings</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-rose-400">
                        {summary.feeding.totalMl ? `${summary.feeding.totalMl}ml` : "--"}
                      </div>
                      <div className="text-xs text-gray-400">Total Volume</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-teal-500">{summary.sleep.count}</div>
                      <div className="text-xs text-gray-400">Sleep Sessions</div>
                    </div>
                    <div className="text-center">
                      <div className="text-2xl font-bold text-teal-400">
                        {summary.sleep.totalMin > 0
                          ? formatDuration(summary.sleep.totalMin)
                          : "--"}
                      </div>
                      <div className="text-xs text-gray-400">Total Sleep</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Weekly trends charts */}
              {trends && (trends.feedingTrends.length > 0 || trends.sleepTrends.length > 0) && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {trends.feedingTrends.length > 0 && (
                    <div className="card">
                      <h3 className="font-semibold text-gray-800 mb-3">Feeding Trend (7 days)</h3>
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={trends.feedingTrends}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                          <XAxis
                            dataKey="day"
                            tickFormatter={(d) => new Date(d).toLocaleDateString(undefined, { weekday: "short" })}
                            fontSize={11}
                          />
                          <YAxis fontSize={11} />
                          <Tooltip
                            labelFormatter={(d) => new Date(d as string).toLocaleDateString()}
                          />
                          <Bar dataKey="count" fill="#fb7185" radius={[4, 4, 0, 0]} name="Feedings" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                  {trends.sleepTrends.length > 0 && (
                    <div className="card">
                      <h3 className="font-semibold text-gray-800 mb-3">Sleep Trend (7 days)</h3>
                      <ResponsiveContainer width="100%" height={200}>
                        <BarChart data={trends.sleepTrends}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                          <XAxis
                            dataKey="day"
                            tickFormatter={(d) => new Date(d).toLocaleDateString(undefined, { weekday: "short" })}
                            fontSize={11}
                          />
                          <YAxis fontSize={11} />
                          <Tooltip
                            labelFormatter={(d) => new Date(d as string).toLocaleDateString()}
                            formatter={(value) => [formatDuration(value as number), "Total Sleep"]}
                          />
                          <Bar dataKey="total_min" fill="#2dd4bf" radius={[4, 4, 0, 0]} name="Sleep (min)" />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>
              )}

              {/* Recent activity */}
              <div className="card">
                <h3 className="font-semibold text-gray-800 mb-3">Recent Activity</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {[
                    ...feedings.slice(0, 5).map((f) => ({
                      type: "feeding" as const,
                      time: f.started_at,
                      label: `${f.type} feeding${f.amount_ml ? ` (${f.amount_ml}ml)` : ""}`,
                      id: f.id,
                    })),
                    ...sleepSessions.slice(0, 5).map((s) => ({
                      type: "sleep" as const,
                      time: s.started_at,
                      label: `Sleep${s.quality ? ` (${s.quality})` : ""}${
                        s.ended_at
                          ? ` - ${formatDuration(
                              (new Date(s.ended_at).getTime() - new Date(s.started_at).getTime()) /
                                60000
                            )}`
                          : " (ongoing)"
                      }`,
                      id: s.id,
                    })),
                  ]
                    .sort((a, b) => new Date(b.time).getTime() - new Date(a.time).getTime())
                    .slice(0, 10)
                    .map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-3 py-2 border-b border-gray-50 last:border-0"
                      >
                        <span className={`w-2 h-2 rounded-full ${
                          item.type === "feeding" ? "bg-rose-400" : "bg-teal-400"
                        }`} />
                        <span className="text-sm text-gray-600 flex-1">{item.label}</span>
                        <span className="text-xs text-gray-400">{formatTime(item.time)}</span>
                      </div>
                    ))}
                  {feedings.length === 0 && sleepSessions.length === 0 && (
                    <p className="text-sm text-gray-400 text-center py-4">
                      No activity logged yet. Start by adding a feeding or sleep session.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Feeding tab */}
          {tab === "feeding" && (
            <div className="space-y-4">
              <div className="card">
                <h3 className="font-semibold text-gray-800 mb-4">Log Feeding</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-gray-500 block mb-1">Type</label>
                    <div className="flex gap-2">
                      {(["breast", "bottle", "solid"] as const).map((t) => (
                        <button
                          key={t}
                          onClick={() => setFeedingType(t)}
                          className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors capitalize ${
                            feedingType === t
                              ? "bg-rose-400 text-white"
                              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                          }`}
                        >
                          {t === "breast" ? "🤱 Breast" : t === "bottle" ? "🍼 Bottle" : "🥣 Solid"}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Start Time</label>
                      <input
                        type="datetime-local"
                        value={feedingStart}
                        onChange={(e) => setFeedingStart(e.target.value)}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">End Time (optional)</label>
                      <input
                        type="datetime-local"
                        value={feedingEnd}
                        onChange={(e) => setFeedingEnd(e.target.value)}
                        className="input-field"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Amount ml (optional)</label>
                      <input
                        type="number"
                        value={feedingAmount}
                        onChange={(e) => setFeedingAmount(e.target.value)}
                        className="input-field"
                        placeholder="e.g. 120"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Notes (optional)</label>
                      <input
                        type="text"
                        value={feedingNotes}
                        onChange={(e) => setFeedingNotes(e.target.value)}
                        className="input-field"
                        placeholder="Any notes..."
                      />
                    </div>
                  </div>
                  <button onClick={addFeeding} className="btn-feeding w-full" disabled={!feedingStart}>
                    Log Feeding
                  </button>
                </div>
              </div>

              {/* Feeding history */}
              <div className="card">
                <h3 className="font-semibold text-gray-800 mb-3">Feeding History</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {feedings.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center gap-3 py-2 px-3 bg-gray-50 rounded-xl"
                    >
                      <span className="text-lg">
                        {f.type === "breast" ? "🤱" : f.type === "bottle" ? "🍼" : "🥣"}
                      </span>
                      <div className="flex-1">
                        <div className="text-sm font-medium capitalize">{f.type} feeding</div>
                        <div className="text-xs text-gray-400">
                          {formatTime(f.started_at)}
                          {f.amount_ml && ` - ${f.amount_ml}ml`}
                          {f.ended_at &&
                            ` (${formatDuration(
                              (new Date(f.ended_at).getTime() - new Date(f.started_at).getTime()) /
                                60000
                            )})`}
                        </div>
                      </div>
                      <button
                        onClick={() => deleteFeeding(f.id)}
                        className="text-gray-300 hover:text-red-400 text-sm"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  {feedings.length === 0 && (
                    <p className="text-sm text-gray-400 text-center py-4">No feedings logged yet</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Sleep tab */}
          {tab === "sleep" && (
            <div className="space-y-4">
              <div className="card">
                <h3 className="font-semibold text-gray-800 mb-4">Log Sleep</h3>
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Start Time</label>
                      <input
                        type="datetime-local"
                        value={sleepStart}
                        onChange={(e) => setSleepStart(e.target.value)}
                        className="input-field"
                      />
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">End Time (optional)</label>
                      <input
                        type="datetime-local"
                        value={sleepEnd}
                        onChange={(e) => setSleepEnd(e.target.value)}
                        className="input-field"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Quality</label>
                      <div className="flex gap-2">
                        {(["good", "fair", "poor"] as const).map((q) => (
                          <button
                            key={q}
                            onClick={() => setSleepQuality(q)}
                            className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors capitalize ${
                              sleepQuality === q
                                ? "bg-teal-400 text-white"
                                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                            }`}
                          >
                            {q === "good" ? "😊" : q === "fair" ? "😐" : "😣"} {q}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <label className="text-xs text-gray-500 block mb-1">Notes (optional)</label>
                      <input
                        type="text"
                        value={sleepNotes}
                        onChange={(e) => setSleepNotes(e.target.value)}
                        className="input-field"
                        placeholder="Any notes..."
                      />
                    </div>
                  </div>
                  <button onClick={addSleep} className="btn-sleep w-full" disabled={!sleepStart}>
                    Log Sleep
                  </button>
                </div>
              </div>

              {/* Sleep history */}
              <div className="card">
                <h3 className="font-semibold text-gray-800 mb-3">Sleep History</h3>
                <div className="space-y-2 max-h-96 overflow-y-auto">
                  {sleepSessions.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center gap-3 py-2 px-3 bg-gray-50 rounded-xl"
                    >
                      <span className="text-lg">
                        {s.quality === "good" ? "😊" : s.quality === "fair" ? "😐" : "😴"}
                      </span>
                      <div className="flex-1">
                        <div className="text-sm font-medium">
                          Sleep session{s.quality && ` (${s.quality})`}
                        </div>
                        <div className="text-xs text-gray-400">
                          {formatTime(s.started_at)}
                          {s.ended_at
                            ? ` - ${formatDuration(
                                (new Date(s.ended_at).getTime() -
                                  new Date(s.started_at).getTime()) /
                                  60000
                              )}`
                            : " (ongoing)"}
                        </div>
                      </div>
                      <button
                        onClick={() => deleteSleep(s.id)}
                        className="text-gray-300 hover:text-red-400 text-sm"
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  {sleepSessions.length === 0 && (
                    <p className="text-sm text-gray-400 text-center py-4">
                      No sleep sessions logged yet
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
