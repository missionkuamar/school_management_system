import { connectToDatabase } from "./db";
import { AcademicSession, SchoolConfig } from "@/models/Schemas";

export async function ensureDbInitialized() {
  await connectToDatabase();

  // 1. Ensure a school config exists
  let config = await SchoolConfig.findOne();
  if (!config) {
    config = await SchoolConfig.create({
      schoolName: "Generic School Name",
      address: "123 School Street, Education City",
      phone: "+91 99999 99999",
      enablePartialPayments: true,
    });
  }

  // 2. Ensure an academic session exists
  let activeSession = await AcademicSession.findOne({ isActive: true });
  if (!activeSession) {
    // Check if any session exists at all
    const anySession = await AcademicSession.findOne();
    if (!anySession) {
      activeSession = await AcademicSession.create({
        name: "2026-27",
        isActive: true,
        startDate: new Date("2026-04-01"),
        endDate: new Date("2027-03-31"),
      });
    } else {
      activeSession = anySession;
    }
  }

  return { config, activeSession };
}
