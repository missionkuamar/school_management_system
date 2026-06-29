import { NextRequest, NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { Student, Invoice } from "@/models/Schemas";
import { getUserFromRequest } from "@/lib/auth";
import { logAction } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || "";
    const className = searchParams.get("class") || "";
    const session = searchParams.get("session") || "";
    const status = searchParams.get("status") || "";
    const useTransport = searchParams.get("useTransport") || "";
    const defaultersOnly = searchParams.get("defaulters") === "true";
    
    // Specific filters for Collector page
    const studentName = searchParams.get("studentName") || "";
    const fatherName = searchParams.get("fatherName") || "";
    const section = searchParams.get("section") || "";

    await ensureDbInitialized();

    const query: any = {};

    // 1. Session Filter
    if (session) {
      query.currentSession = session;
    }

    // 2. Class Filter
    if (className) {
      query.class = className;
    }

    // 3. Status Filter
    if (status) {
      query.status = status;
    }

    // 4. Transport Filter
    if (useTransport === "true") {
      query.useTransport = true;
    } else if (useTransport === "false") {
      query.useTransport = false;
    }

    // 5. Section Filter
    if (section) {
      query.section = { $regex: section, $options: "i" };
    }

    // 6. Specific Father Name Filter
    if (fatherName) {
      query.fatherName = { $regex: fatherName, $options: "i" };
    }

    // 7. Specific Student Name Filter
    if (studentName) {
      query.name = { $regex: studentName, $options: "i" };
    }

    // 8. General search text (name, roll, phone, or fatherName)
    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { fatherName: { $regex: search, $options: "i" } },
        { rollNumber: { $regex: search, $options: "i" } },
        { parentWhatsApp: { $regex: search, $options: "i" } },
      ];
    }

    let students = await Student.find(query).sort({ class: 1, rollNumber: 1 });

    // 9. Defaulters Filter (3+ unpaid invoices)
    if (defaultersOnly) {
      // Find all unpaid invoices
      const unpaidInvoices = await Invoice.aggregate([
        { $match: { status: { $in: ["unpaid", "partial"] } } },
        { $group: { _id: "$studentId", count: { $sum: 1 } } },
        { $match: { count: { $gte: 3 } } },
      ]);

      const defaulterIds = unpaidInvoices.map((inv) => inv._id.toString());
      students = students.filter((stu) => defaulterIds.includes(stu._id.toString()));
    }

    return NextResponse.json({ success: true, students });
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

    const { name, fatherName, rollNumber, class: className, section, parentWhatsApp, status, useTransport, transportFee, currentSession } = await req.json();
    await ensureDbInitialized();

    // Check duplicate roll number in active session
    const duplicate = await Student.findOne({ rollNumber, currentSession });
    if (duplicate) {
      return NextResponse.json({
        success: false,
        message: `Roll number ${rollNumber} already exists in this session.`,
      }, { status: 400 });
    }

    const student = await Student.create({
      name,
      fatherName: fatherName || "",
      rollNumber,
      class: className,
      section,
      parentWhatsApp,
      status: status || "Active",
      useTransport: !!useTransport,
      transportFee: useTransport ? (transportFee || 0) : 500,
      currentSession,
    });

    await logAction(
      "Student Admitted",
      user.username,
      `Admitted student "${name}" (Roll: ${rollNumber}) in "${className}"`
    );

    return NextResponse.json({ success: true, student });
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

    const { id, name, fatherName, rollNumber, class: className, section, parentWhatsApp, status, useTransport, transportFee } = await req.json();
    await ensureDbInitialized();

    const student = await Student.findById(id);
    if (!student) {
      return NextResponse.json({ success: false, message: "Student not found" }, { status: 404 });
    }

    // Check roll duplicate if roll number is changed
    if (rollNumber !== student.rollNumber) {
      const duplicate = await Student.findOne({ rollNumber, currentSession: student.currentSession });
      if (duplicate) {
        return NextResponse.json({
          success: false,
          message: `Roll number ${rollNumber} already exists in this session.`,
        }, { status: 400 });
      }
    }

    student.name = name;
    student.fatherName = fatherName || "";
    student.rollNumber = rollNumber;
    student.class = className;
    student.section = section;
    student.parentWhatsApp = parentWhatsApp;
    student.status = status;
    student.useTransport = !!useTransport;
    student.transportFee = useTransport ? (transportFee || 0) : 500;

    await student.save();

    await logAction(
      "Student Updated",
      user.username,
      `Updated student "${name}" (Roll: ${rollNumber}) details`
    );

    return NextResponse.json({ success: true, student });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
