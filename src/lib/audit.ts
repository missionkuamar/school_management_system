import { AuditLog } from "@/models/Schemas";
import { connectToDatabase } from "./db";

export async function logAction(action: string, operator: string, details: string) {
  try {
    await connectToDatabase();
    await AuditLog.create({
      action,
      operator,
      details,
      timestamp: new Date(),
    });
  } catch (error) {
    console.error("Failed to log action:", error);
  }
}
