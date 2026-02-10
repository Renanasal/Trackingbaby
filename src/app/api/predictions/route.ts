import { NextRequest, NextResponse } from "next/server";
import {
  predictNextFeeding,
  predictNextSleep,
  getDailySummary,
  getWeeklyTrends,
} from "@/lib/predictions";

export function GET(req: NextRequest) {
  const babyId = req.nextUrl.searchParams.get("baby_id");
  const type = req.nextUrl.searchParams.get("type"); // 'feeding', 'sleep', 'summary', 'trends'

  if (!babyId) {
    return NextResponse.json({ error: "baby_id is required" }, { status: 400 });
  }

  switch (type) {
    case "feeding": {
      const prediction = predictNextFeeding(babyId);
      if (!prediction) {
        return NextResponse.json(
          { error: "Not enough data for prediction (need at least 3 entries)" },
          { status: 404 }
        );
      }
      return NextResponse.json(prediction);
    }

    case "sleep": {
      const prediction = predictNextSleep(babyId);
      if (!prediction) {
        return NextResponse.json(
          { error: "Not enough data for prediction (need at least 3 entries)" },
          { status: 404 }
        );
      }
      return NextResponse.json(prediction);
    }

    case "summary": {
      const date = req.nextUrl.searchParams.get("date") || new Date().toISOString().split("T")[0];
      const summary = getDailySummary(babyId, date);
      return NextResponse.json(summary);
    }

    case "trends": {
      const trends = getWeeklyTrends(babyId);
      return NextResponse.json(trends);
    }

    default:
      // Return all predictions
      const feedingPrediction = predictNextFeeding(babyId);
      const sleepPrediction = predictNextSleep(babyId);
      const today = new Date().toISOString().split("T")[0];
      const summary = getDailySummary(babyId, today);
      const trends = getWeeklyTrends(babyId);

      return NextResponse.json({
        feeding: feedingPrediction,
        sleep: sleepPrediction,
        todaySummary: summary,
        weeklyTrends: trends,
      });
  }
}
