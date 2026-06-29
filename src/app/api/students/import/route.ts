import { NextRequest, NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { Student } from "@/models/Schemas";
import { getUserFromRequest } from "@/lib/auth";
import { logAction } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const { students, currentSession } = await req.json();
    if (!students || !Array.isArray(students) || !currentSession) {
      return NextResponse.json({ success: false, message: "Invalid payload data" }, { status: 400 });
    }

    await ensureDbInitialized();

    // Fetch existing roll numbers for the current session to check duplicates
    const existingStudents = await Student.find({ currentSession });
    const existingRolls = new Set(existingStudents.map((s) => s.rollNumber.toLowerCase().trim()));

    const importedStudents = [];
    const duplicates = [];

    // Track rolls inside the incoming array itself
    const processedRolls = new Set<string>();

    for (const record of students) {
      const name = record.name?.trim();
      const fatherName = record.fatherName?.trim();
      const rollNumber = String(record.rollNumber || "").trim();
      const className = record.class?.trim();
      const section = record.section?.trim();
      const parentWhatsApp = String(record.parentWhatsApp || "").trim();
      const useTransport = record.useTransport === true || String(record.useTransport).toLowerCase() === "true";
      const transportFee = Number(record.transportFee || 0);

      if (!name || !rollNumber || !className || !section) {
        // Skip records with missing critical info
        continue;
      }

      const rollLower = rollNumber.toLowerCase();

      if (existingRolls.has(rollLower) || processedRolls.has(rollLower)) {
        duplicates.push(rollNumber);
        continue;
      }

      processedRolls.add(rollLower);

      importedStudents.push({
        name,
        fatherName: fatherName || "",
        rollNumber,
        class: className,
        section,
        parentWhatsApp,
        status: "Active",
        useTransport,
        transportFee: useTransport ? transportFee : 500,
        currentSession,
      });
    }

    if (importedStudents.length > 0) {
      await Student.insertMany(importedStudents);
      await logAction(
        "Students Imported",
        user.username,
        `Imported ${importedStudents.length} students via Excel/CSV (Skipped ${duplicates.length} duplicates)`
      );
    }

    return NextResponse.json({
      success: true,
      importedCount: importedStudents.length,
      skippedCount: duplicates.length,
      skippedRolls: duplicates,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
