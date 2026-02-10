import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { v4 as uuidv4 } from "uuid";

export function GET() {
  const db = getDb();
  const babies = db.prepare("SELECT * FROM babies ORDER BY created_at DESC").all();
  return NextResponse.json(babies);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, birth_date } = body;

  if (!name || !birth_date) {
    return NextResponse.json({ error: "name and birth_date are required" }, { status: 400 });
  }

  const db = getDb();
  const id = uuidv4();
  db.prepare("INSERT INTO babies (id, name, birth_date) VALUES (?, ?, ?)").run(id, name, birth_date);

  const baby = db.prepare("SELECT * FROM babies WHERE id = ?").get(id);
  return NextResponse.json(baby, { status: 201 });
}
