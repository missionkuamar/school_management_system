import { NextRequest, NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { Invoice, Student, ClassConfig, AcademicSession } from "@/models/Schemas";
import { getUserFromRequest } from "@/lib/auth";
import { logAction } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const studentId = searchParams.get("studentId");
    const sessionId = searchParams.get("session");
    const month = searchParams.get("month");
    const status = searchParams.get("status");

    await ensureDbInitialized();

    const query: any = {};
    if (studentId) query.studentId = studentId;
    if (sessionId) query.session = sessionId;
    if (month) query.month = month;
    if (status) query.status = status;

    const invoices = await Invoice.find(query).sort({ month: 1 });
    return NextResponse.json({ success: true, invoices });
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

    const { month, sessionId } = await req.json(); // month e.g., "2026-05"
    if (!month || !sessionId) {
      return NextResponse.json({ success: false, message: "Month and Session are required" }, { status: 400 });
    }

    await ensureDbInitialized();

    const session = await AcademicSession.findById(sessionId);
    if (!session) {
      return NextResponse.json({ success: false, message: "Academic session not found" }, { status: 404 });
    }

    // Fetch active students in this session
    const students = await Student.find({ currentSession: sessionId, status: "Active" });
    
    // Fetch class configurations for this session
    const classConfigs = await ClassConfig.find({ session: sessionId });
    const classConfigsMap = new Map(classConfigs.map((c) => [c.className.toLowerCase().trim(), c]));

    let generatedCount = 0;
    let skippedCount = 0;

    const invoicesToCreate = [];

    // Due date is set to 10th of the execution month (or custom date)
    const dueDate = new Date();
    dueDate.setDate(10);

    for (const student of students) {
      // Check if invoice already exists
      const existing = await Invoice.findOne({
        studentId: student._id,
        month,
        session: sessionId,
      });

      if (existing) {
        skippedCount++;
        continue;
      }

      const classKey = student.class.toLowerCase().trim();
      const config = classConfigsMap.get(classKey);

      // Fee components
      const feeComponents = config
        ? config.feeComponents.map((f: any) => ({ name: f.name, amount: f.amount }))
        : [{ name: "Tuition Fee", amount: 1000 }]; // Default fallback if class config doesn't exist

      // Transport fee
      const transportFee = student.useTransport ? student.transportFee : 0;

      // Calculate total
      const totalAmount = feeComponents.reduce((sum: number, c: any) => sum + c.amount, 0) + transportFee;

      invoicesToCreate.push({
        studentId: student._id,
        studentName: student.name,
        fatherName: student.fatherName || "",
        rollNumber: student.rollNumber,
        class: student.class,
        section: student.section,
        session: sessionId,
        month,
        feeComponents,
        transportFee,
        totalAmount,
        paidAmount: 0,
        status: "unpaid",
        dueDate,
      });

      generatedCount++;
    }

    if (invoicesToCreate.length > 0) {
      await Invoice.insertMany(invoicesToCreate);
      await logAction(
        "Fees Generated",
        user.username,
        `Generated monthly fees for ${month}. Success: ${generatedCount}, Skipped (already generated): ${skippedCount}`
      );
    }

    return NextResponse.json({
      success: true,
      message: `Fee billing completed for ${month}`,
      generatedCount,
      skippedCount,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
