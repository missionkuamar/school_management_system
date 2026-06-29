import { NextRequest, NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { ClassConfig } from "@/models/Schemas";
import { getUserFromRequest } from "@/lib/auth";
import { logAction } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const sessionId = searchParams.get("session");
    if (!sessionId) {
      return NextResponse.json({ success: false, message: "Session ID is required" }, { status: 400 });
    }

    await ensureDbInitialized();
    const configs = await ClassConfig.find({ session: sessionId }).sort({ className: 1 });
    return NextResponse.json({ success: true, configs });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const { className, session, feeComponents } = await req.json();
    await ensureDbInitialized();

    const existingConfig = await ClassConfig.findOne({ className, session });

    let config;
    if (existingConfig) {
      existingConfig.feeComponents = feeComponents;
      config = await existingConfig.save();
      await logAction(
        "Class Config Updated",
        user.username,
        `Updated fee structure for "${className}"`
      );
    } else {
      config = await ClassConfig.create({
        className,
        session,
        feeComponents,
      });
      await logAction(
        "Class Config Created",
        user.username,
        `Created initial fee structure for "${className}"`
      );
    }

    return NextResponse.json({ success: true, config });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
