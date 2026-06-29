import { NextRequest, NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { Payment, Invoice, Student, AcademicSession } from "@/models/Schemas";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const type = searchParams.get("type") || "dashboard";
    const sessionId = searchParams.get("session");

    await ensureDbInitialized();

    // Default to active session if not provided
    let targetSessionId = sessionId;
    if (!targetSessionId) {
      const activeSession = await AcademicSession.findOne({ isActive: true });
      targetSessionId = activeSession?._id?.toString();
    }

    if (!targetSessionId) {
      return NextResponse.json({ success: false, message: "No active academic session found" }, { status: 400 });
    }

    if (type === "dashboard") {
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const firstOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);

      // Today's Collection (amountPaid + lateFine)
      const todayPayments = await Payment.find({
        session: targetSessionId,
        paymentDate: { $gte: today },
      });
      const todayCollection = todayPayments.reduce((sum, p) => sum + p.amountPaid + (p.lateFine || 0), 0);

      // This Month's Collection
      const monthPayments = await Payment.find({
        session: targetSessionId,
        paymentDate: { $gte: firstOfMonth },
      });
      const monthCollection = monthPayments.reduce((sum, p) => sum + p.amountPaid + (p.lateFine || 0), 0);

      // Outstanding Dues
      const unpaidInvoices = await Invoice.find({
        session: targetSessionId,
        status: { $in: ["unpaid", "partial"] },
      });
      const outstandingDues = unpaidInvoices.reduce((sum, inv) => sum + (inv.totalAmount - inv.paidAmount), 0);

      // Active Students count
      const activeStudentsCount = await Student.countDocuments({
        currentSession: targetSessionId,
        status: "Active",
      });

      // Defaulters (Students with 3+ unpaid invoices)
      const defaultersAggregate = await Invoice.aggregate([
        { $match: { session: targetSessionId, status: { $in: ["unpaid", "partial"] } } },
        { $group: { _id: "$studentId", count: { $sum: 1 } } },
        { $match: { count: { $gte: 3 } } },
      ]);
      const defaultersCount = defaultersAggregate.length;

      // Fees Generated this month
      const currentYearMonth = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}`;
      const generatedInvoices = await Invoice.find({
        session: targetSessionId,
        month: currentYearMonth,
      });
      const feesGeneratedThisMonth = generatedInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);

      // Recent Payments
      const recentPayments = await Payment.find({ session: targetSessionId })
        .sort({ paymentDate: -1 })
        .limit(5);

      return NextResponse.json({
        success: true,
        data: {
          todayCollection,
          monthCollection,
          outstandingDues,
          activeStudentsCount,
          defaultersCount,
          feesGeneratedThisMonth,
          recentPayments,
        },
      });
    }

    if (type === "reports") {
      // 1. Daily Collection Report (last 30 days)
      const dailyCollection = await Payment.aggregate([
        { $match: { session: targetSessionId } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$paymentDate" } },
            amount: { $sum: "$amountPaid" },
            fines: { $sum: "$lateFine" },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: -1 } },
      ]);

      // 2. Class-wise Collection
      const classCollection = await Payment.aggregate([
        { $match: { session: targetSessionId } },
        {
          $group: {
            _id: "$class",
            amount: { $sum: "$amountPaid" },
            fines: { $sum: "$lateFine" },
            count: { $sum: 1 },
          },
        },
        { $sort: { amount: -1 } },
      ]);

      // 3. Transport Fee Collection
      const transportInvoices = await Invoice.find({
        session: targetSessionId,
        transportFee: { $gt: 0 },
        paidAmount: { $gt: 0 },
      });
      const transportCollected = transportInvoices.reduce((sum, inv) => {
        // If invoice is fully paid, transport is fully collected. If partially paid, allocate proportionally.
        const pct = inv.paidAmount / inv.totalAmount;
        return sum + (inv.transportFee * pct);
      }, 0);

      // 4. Defaulters List Detail
      const defaulterListAggregate = await Invoice.aggregate([
        { $match: { session: targetSessionId, status: { $in: ["unpaid", "partial"] } } },
        {
          $group: {
            _id: "$studentId",
            name: { $first: "$studentName" },
            rollNumber: { $first: "$rollNumber" },
            class: { $first: "$class" },
            section: { $first: "$section" },
            monthsDue: { $push: "$month" },
            totalDue: { $sum: { $subtract: ["$totalAmount", "$paidAmount"] } },
          },
        },
        { $match: { $expr: { $gte: [{ $size: "$monthsDue" }, 3] } } },
        { $sort: { totalDue: -1 } },
      ]);

      return NextResponse.json({
        success: true,
        data: {
          dailyCollection,
          classCollection,
          transportCollected,
          defaulterList: defaulterListAggregate,
        },
      });
    }

    return NextResponse.json({ success: false, message: "Invalid type requested" }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
