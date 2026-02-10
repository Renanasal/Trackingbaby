import { getDb } from "./db";

interface PredictionResult {
  nextExpectedTime: string;
  confidence: number;
  averageInterval: number; // in minutes
  averageDuration: number; // in minutes
  pattern: string;
}

/**
 * Predicts the next feeding time based on historical data.
 * Uses weighted moving average of intervals between feedings,
 * giving more weight to recent entries.
 */
export function predictNextFeeding(babyId: string): PredictionResult | null {
  const db = getDb();

  const feedings = db
    .prepare(
      `SELECT started_at, ended_at, type
       FROM feedings
       WHERE baby_id = ?
       ORDER BY started_at DESC
       LIMIT 30`
    )
    .all(babyId) as { started_at: string; ended_at: string | null; type: string }[];

  if (feedings.length < 3) {
    return null;
  }

  // Calculate intervals between consecutive feedings
  const intervals: number[] = [];
  const durations: number[] = [];

  for (let i = 0; i < feedings.length - 1; i++) {
    const current = new Date(feedings[i].started_at).getTime();
    const previous = new Date(feedings[i + 1].started_at).getTime();
    intervals.push((current - previous) / 60000); // Convert to minutes

    if (feedings[i].ended_at) {
      const end = new Date(feedings[i].ended_at!).getTime();
      const start = new Date(feedings[i].started_at).getTime();
      durations.push((end - start) / 60000);
    }
  }

  const avgInterval = weightedAverage(intervals);
  const avgDuration = durations.length > 0 ? weightedAverage(durations) : 0;

  // Predict next feeding from the most recent one
  const lastFeeding = new Date(feedings[0].started_at);
  const nextTime = new Date(lastFeeding.getTime() + avgInterval * 60000);

  // Calculate confidence based on consistency of intervals
  const stdDev = standardDeviation(intervals);
  const cv = stdDev / avgInterval; // Coefficient of variation
  const confidence = Math.max(0, Math.min(1, 1 - cv));

  // Detect pattern
  const pattern = detectFeedingPattern(intervals, avgInterval);

  return {
    nextExpectedTime: nextTime.toISOString(),
    confidence: Math.round(confidence * 100) / 100,
    averageInterval: Math.round(avgInterval),
    averageDuration: Math.round(avgDuration),
    pattern,
  };
}

/**
 * Predicts the next sleep time based on historical data.
 * Analyzes sleep patterns including naps and nighttime sleep.
 */
export function predictNextSleep(babyId: string): PredictionResult | null {
  const db = getDb();

  const sleepSessions = db
    .prepare(
      `SELECT started_at, ended_at, quality
       FROM sleep_sessions
       WHERE baby_id = ?
       ORDER BY started_at DESC
       LIMIT 30`
    )
    .all(babyId) as { started_at: string; ended_at: string | null; quality: string | null }[];

  if (sleepSessions.length < 3) {
    return null;
  }

  const intervals: number[] = [];
  const durations: number[] = [];

  for (let i = 0; i < sleepSessions.length - 1; i++) {
    const current = new Date(sleepSessions[i].started_at).getTime();
    const previous = new Date(sleepSessions[i + 1].started_at).getTime();
    intervals.push((current - previous) / 60000);

    if (sleepSessions[i].ended_at) {
      const end = new Date(sleepSessions[i].ended_at!).getTime();
      const start = new Date(sleepSessions[i].started_at).getTime();
      durations.push((end - start) / 60000);
    }
  }

  const avgInterval = weightedAverage(intervals);
  const avgDuration = durations.length > 0 ? weightedAverage(durations) : 0;

  const lastSleep = new Date(sleepSessions[0].started_at);
  const nextTime = new Date(lastSleep.getTime() + avgInterval * 60000);

  const stdDev = standardDeviation(intervals);
  const cv = stdDev / avgInterval;
  const confidence = Math.max(0, Math.min(1, 1 - cv));

  const pattern = detectSleepPattern(sleepSessions, avgDuration);

  return {
    nextExpectedTime: nextTime.toISOString(),
    confidence: Math.round(confidence * 100) / 100,
    averageInterval: Math.round(avgInterval),
    averageDuration: Math.round(avgDuration),
    pattern,
  };
}

/**
 * Gets daily summary statistics for a baby.
 */
export function getDailySummary(babyId: string, date: string) {
  const db = getDb();

  const feedingsToday = db
    .prepare(
      `SELECT COUNT(*) as count,
              AVG(CASE WHEN ended_at IS NOT NULL
                THEN (julianday(ended_at) - julianday(started_at)) * 24 * 60
                ELSE NULL END) as avg_duration_min,
              SUM(amount_ml) as total_ml
       FROM feedings
       WHERE baby_id = ? AND date(started_at) = date(?)`
    )
    .get(babyId, date) as { count: number; avg_duration_min: number | null; total_ml: number | null };

  const sleepToday = db
    .prepare(
      `SELECT COUNT(*) as count,
              SUM(CASE WHEN ended_at IS NOT NULL
                THEN (julianday(ended_at) - julianday(started_at)) * 24 * 60
                ELSE 0 END) as total_min,
              AVG(CASE WHEN ended_at IS NOT NULL
                THEN (julianday(ended_at) - julianday(started_at)) * 24 * 60
                ELSE NULL END) as avg_duration_min
       FROM sleep_sessions
       WHERE baby_id = ? AND date(started_at) = date(?)`
    )
    .get(babyId, date) as { count: number; total_min: number; avg_duration_min: number | null };

  return {
    date,
    feeding: {
      count: feedingsToday.count,
      avgDurationMin: feedingsToday.avg_duration_min
        ? Math.round(feedingsToday.avg_duration_min)
        : null,
      totalMl: feedingsToday.total_ml,
    },
    sleep: {
      count: sleepToday.count,
      totalMin: Math.round(sleepToday.total_min || 0),
      avgDurationMin: sleepToday.avg_duration_min
        ? Math.round(sleepToday.avg_duration_min)
        : null,
    },
  };
}

/**
 * Gets weekly trend data for charts.
 */
export function getWeeklyTrends(babyId: string) {
  const db = getDb();

  const feedingTrends = db
    .prepare(
      `SELECT date(started_at) as day,
              COUNT(*) as count,
              SUM(amount_ml) as total_ml
       FROM feedings
       WHERE baby_id = ? AND started_at >= datetime('now', '-7 days')
       GROUP BY date(started_at)
       ORDER BY day`
    )
    .all(babyId) as { day: string; count: number; total_ml: number | null }[];

  const sleepTrends = db
    .prepare(
      `SELECT date(started_at) as day,
              COUNT(*) as count,
              SUM(CASE WHEN ended_at IS NOT NULL
                THEN (julianday(ended_at) - julianday(started_at)) * 24 * 60
                ELSE 0 END) as total_min
       FROM sleep_sessions
       WHERE baby_id = ? AND started_at >= datetime('now', '-7 days')
       GROUP BY date(started_at)
       ORDER BY day`
    )
    .all(babyId) as { day: string; count: number; total_min: number }[];

  return { feedingTrends, sleepTrends };
}

// --- Utility functions ---

function weightedAverage(values: number[]): number {
  if (values.length === 0) return 0;
  let weightedSum = 0;
  let weightTotal = 0;
  for (let i = 0; i < values.length; i++) {
    // More recent values get higher weight (exponential decay)
    const weight = Math.exp(-0.1 * i);
    weightedSum += values[i] * weight;
    weightTotal += weight;
  }
  return weightedSum / weightTotal;
}

function standardDeviation(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const squaredDiffs = values.map((v) => Math.pow(v - mean, 2));
  return Math.sqrt(squaredDiffs.reduce((a, b) => a + b, 0) / values.length);
}

function detectFeedingPattern(intervals: number[], avgInterval: number): string {
  if (avgInterval < 120) return "Frequent feeding (every ~" + Math.round(avgInterval) + " min)";
  if (avgInterval < 180) return "Regular feeding (every ~" + Math.round(avgInterval / 60) + " hrs)";
  if (avgInterval < 300)
    return "Spaced feeding (every ~" + Math.round(avgInterval / 60 * 10) / 10 + " hrs)";
  return "Extended intervals (every ~" + Math.round(avgInterval / 60) + " hrs)";
}

function detectSleepPattern(
  sessions: { started_at: string; ended_at: string | null }[],
  avgDuration: number
): string {
  // Check if mostly naps (short) or long sleep
  const nightSessions = sessions.filter((s) => {
    const hour = new Date(s.started_at).getHours();
    return hour >= 19 || hour < 7;
  });

  const napRatio = 1 - nightSessions.length / sessions.length;

  if (avgDuration < 60) return "Short naps pattern (~" + Math.round(avgDuration) + " min avg)";
  if (napRatio > 0.7)
    return "Nap-heavy pattern (" + Math.round(napRatio * 100) + "% daytime sleep)";
  if (nightSessions.length > sessions.length * 0.5)
    return "Good nighttime sleep pattern";
  return "Mixed sleep pattern (~" + Math.round(avgDuration) + " min avg duration)";
}
