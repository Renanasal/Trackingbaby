import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export function GET(req: NextRequest) {
  const babyId = req.nextUrl.searchParams.get("baby_id");
  if (!babyId) {
    return NextResponse.json({ error: "baby_id is required" }, { status: 400 });
  }

  const db = getDb();
  const sessions = db
    .prepare("SELECT * FROM sleep_sessions WHERE baby_id = ? ORDER BY started_at DESC LIMIT 50")
    .all(babyId);
  return NextResponse.json(sessions);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { baby_id, started_at, ended_at, quality, notes } = body;

  if (!baby_id || !started_at) {
    return NextResponse.json(
      { error: "baby_id and started_at are required" },
      { status: 400 }
    );
  }

  const db = getDb();
  const id = uuidv4();
  db.prepare(
    `INSERT INTO sleep_sessions (id, baby_id, started_at, ended_at, quality, notes)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(id, baby_id, started_at, ended_at || null, quality || null, notes || null);

  const session = db.prepare("SELECT * FROM sleep_sessions WHERE id = ?").get(id);
  return NextResponse.json(session, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const id = req.nextUrl.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "id is required" }, { status: 400 });
  }

  const db = getDb();
  db.prepare("DELETE FROM sleep_sessions WHERE id = ?").run(id);
  return NextResponse.json({ success: true });
}
