import { NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { AuditLog } from "@/models/Schemas";

export async function GET() {
  try {
    await ensureDbInitialized();
    const logs = await AuditLog.find().sort({ timestamp: -1 }).limit(100);
    return NextResponse.json({ success: true, logs });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
