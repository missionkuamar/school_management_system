import { NextRequest, NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { SchoolConfig } from "@/models/Schemas";
import { getUserFromRequest } from "@/lib/auth";
import { logAction } from "@/lib/audit";

export async function GET() {
  try {
    const { config } = await ensureDbInitialized();
    return NextResponse.json({ success: true, config });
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

    const { schoolName, address, phone, enablePartialPayments } = await req.json();
    await ensureDbInitialized();

    const config = await SchoolConfig.findOneAndUpdate(
      {},
      { schoolName, address, phone, enablePartialPayments },
      { new: true, upsert: true }
    );

    await logAction(
      "School Config Updated",
      user.username,
      `Changed School Name to "${schoolName}", Partial Payments set to ${enablePartialPayments}`
    );

    return NextResponse.json({ success: true, config });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
