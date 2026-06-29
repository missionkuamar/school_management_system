import { NextRequest, NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { Payment, Invoice, Student, SchoolConfig } from "@/models/Schemas";
import { getUserFromRequest } from "@/lib/auth";
import { logAction } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const { studentId, amountPaid, lateFine, paymentMode, session, notes } = await req.json();
    if (!studentId || amountPaid === undefined || !paymentMode || !session) {
      return NextResponse.json({ success: false, message: "Missing required fields" }, { status: 400 });
    }

    await ensureDbInitialized();

    const student = await Student.findById(studentId);
    if (!student) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    const schoolConfig = await SchoolConfig.findOne();
    const enablePartialPayments = schoolConfig?.enablePartialPayments !== false;

    // Fetch unpaid/partial invoices, sorted by month (chronological order)
    const pendingInvoices = await Invoice.find({
      studentId,
      session,
      status: { $in: ["unpaid", "partial"] },
    }).sort({ month: 1 });

    if (pendingInvoices.length === 0) {
      return NextResponse.json({ success: false, message: "No pending invoices found for this student" }, { status: 400 });
    }

    const totalOutstanding = pendingInvoices.reduce(
      (sum, inv) => sum + (inv.totalAmount - inv.paidAmount),
      0
    );

    // If partial payments are disabled, verify if the payment amount is sufficient
    if (!enablePartialPayments && amountPaid < totalOutstanding) {
      return NextResponse.json({
        success: false,
        message: `Partial payments are disabled. The full outstanding amount (₹${totalOutstanding}) must be paid.`,
      }, { status: 400 });
    }

    let remainingFunds = amountPaid;
    const paidInvoiceIds = [];

    // Allocate funds sequentially to pending invoices
    for (const invoice of pendingInvoices) {
      if (remainingFunds <= 0) break;

      const dueAmount = invoice.totalAmount - invoice.paidAmount;

      if (remainingFunds >= dueAmount) {
        invoice.paidAmount = invoice.totalAmount;
        invoice.status = "paid";
        remainingFunds -= dueAmount;
        paidInvoiceIds.push(invoice._id);
      } else {
        invoice.paidAmount += remainingFunds;
        invoice.status = "partial";
        remainingFunds = 0;
        paidInvoiceIds.push(invoice._id);
      }

      await invoice.save();
    }

    // Generate unique receipt number
    const paymentCount = await Payment.countDocuments();
    const receiptNumber = `REC-${Date.now().toString().slice(-6)}-${String(paymentCount + 1).padStart(4, "0")}`;

    // Create payment entry
    const payment = await Payment.create({
      receiptNumber,
      invoiceIds: paidInvoiceIds,
      studentId: student._id,
      studentName: student.name,
      fatherName: student.fatherName || "",
      rollNumber: student.rollNumber,
      class: student.class,
      amountPaid,
      lateFine: lateFine || 0,
      paymentDate: new Date(),
      paymentMode,
      session,
      counterOperator: user.username,
      notes: notes || "",
    });

    await logAction(
      "Payment Collected",
      user.username,
      `Collected ₹${amountPaid} (Fine: ₹${lateFine || 0}) from "${student.name}" (Roll: ${student.rollNumber}). Receipt: ${receiptNumber}`
    );

    return NextResponse.json({ success: true, payment });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const receiptNumber = searchParams.get("receiptNumber");
    const studentId = searchParams.get("studentId");
    const session = searchParams.get("session");

    await ensureDbInitialized();

    const query: any = {};
    if (receiptNumber) query.receiptNumber = receiptNumber;
    if (studentId) query.studentId = studentId;
    if (session) query.session = session;

    const payments = await Payment.find(query).sort({ paymentDate: -1 });
    return NextResponse.json({ success: true, payments });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
