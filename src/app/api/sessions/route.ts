import { NextRequest, NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { AcademicSession } from "@/models/Schemas";
import { getUserFromRequest } from "@/lib/auth";
import { logAction } from "@/lib/audit";

export async function GET() {
  try {
    await ensureDbInitialized();
    const sessions = await AcademicSession.find().sort({ startDate: -1 });
    return NextResponse.json({ success: true, sessions });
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

    const { name, startDate, endDate, isActive } = await req.json();
    await ensureDbInitialized();

    // If making active, deactivate other sessions
    if (isActive) {
      await AcademicSession.updateMany({}, { isActive: false });
    }

    const session = await AcademicSession.create({
      name,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      isActive: !!isActive,
    });

    await logAction(
      "Academic Session Created",
      user.username,
      `Created session "${name}" (Active: ${isActive})`
    );

    return NextResponse.json({ success: true, session });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const { id, isActive } = await req.json();
    await ensureDbInitialized();

    const sessionToUpdate = await AcademicSession.findById(id);
    if (!sessionToUpdate) {
      return NextResponse.json({ success: false, message: "Session not found" }, { status: 404 });
    }

    if (isActive) {
      await AcademicSession.updateMany({}, { isActive: false });
    }

    sessionToUpdate.isActive = isActive;
    await sessionToUpdate.save();

    await logAction(
      "Academic Session Activated",
      user.username,
      `Activated academic session "${sessionToUpdate.name}"`
    );

    return NextResponse.json({ success: true, session: sessionToUpdate });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
