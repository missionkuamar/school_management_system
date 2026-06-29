import { NextRequest, NextResponse } from "next/server";
import { ensureDbInitialized } from "@/lib/initDb";
import { Student, PromotionHistory, AcademicSession } from "@/models/Schemas";
import { getUserFromRequest } from "@/lib/auth";
import { logAction } from "@/lib/audit";

export async function POST(req: NextRequest) {
  try {
    const user = getUserFromRequest(req);
    if (!user) {
      return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
    }

    const {
      promotions, // Array of { studentId: string, action: 'promote' | 'fail' | 'left' | 'passed_out', toClass?: string }
      fromSessionId,
      toSessionId,
    } = await req.json();

    if (!promotions || !Array.isArray(promotions) || !fromSessionId || !toSessionId) {
      return NextResponse.json({ success: false, message: "Invalid promotions payload" }, { status: 400 });
    }

    await ensureDbInitialized();

    const fromSession = await AcademicSession.findById(fromSessionId);
    const toSession = await AcademicSession.findById(toSessionId);

    if (!fromSession || !toSession) {
      return NextResponse.json({ success: false, message: "Invalid session IDs" }, { status: 400 });
    }

    let promotedCount = 0;
    let retainedCount = 0;
    let leftCount = 0;
    let passedOutCount = 0;

    for (const item of promotions) {
      const { studentId, action, toClass } = item;
      const student = await Student.findById(studentId);
      if (!student) continue;

      const oldClass = student.class;

      if (action === "promote") {
        const targetClass = toClass || oldClass;
        
        // Check duplicate roll number in destination session
        const duplicate = await Student.findOne({
          rollNumber: student.rollNumber,
          currentSession: toSessionId,
        });

        if (duplicate) {
          // If roll number exists, append session indicator or skip
          continue; 
        }

        student.class = targetClass;
        student.currentSession = toSessionId;
        student.status = "Active";
        await student.save();

        await PromotionHistory.create({
          studentId: student._id,
          fromSession: fromSessionId,
          toSession: toSessionId,
          fromClass: oldClass,
          toClass: targetClass,
          status: "Promoted",
        });
        promotedCount++;
      } else if (action === "fail") {
        // Failed / Retained in same class but moved to new session
        const duplicate = await Student.findOne({
          rollNumber: student.rollNumber,
          currentSession: toSessionId,
        });

        if (duplicate) continue;

        student.currentSession = toSessionId;
        student.status = "Active";
        await student.save();

        await PromotionHistory.create({
          studentId: student._id,
          fromSession: fromSessionId,
          toSession: toSessionId,
          fromClass: oldClass,
          toClass: oldClass,
          status: "Failed/Retained",
        });
        retainedCount++;
      } else if (action === "left") {
        student.status = "Left School";
        await student.save();

        await PromotionHistory.create({
          studentId: student._id,
          fromSession: fromSessionId,
          toSession: toSessionId,
          fromClass: oldClass,
          toClass: oldClass,
          status: "Left School",
        });
        leftCount++;
      } else if (action === "passed_out") {
        student.status = "Passed Out";
        await student.save();

        await PromotionHistory.create({
          studentId: student._id,
          fromSession: fromSessionId,
          toSession: toSessionId,
          fromClass: oldClass,
          toClass: oldClass,
          status: "Passed Out",
        });
        passedOutCount++;
      }
    }

    await logAction(
      "Promotion Completed",
      user.username,
      `Ran bulk promotions from "${fromSession.name}" to "${toSession.name}". Promoted: ${promotedCount}, Retained: ${retainedCount}, Left: ${leftCount}, Passed Out: ${passedOutCount}`
    );

    return NextResponse.json({
      success: true,
      promotedCount,
      retainedCount,
      leftCount,
      passedOutCount,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
