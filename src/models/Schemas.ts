import mongoose, { Schema, model, models } from "mongoose";

// 1. AcademicSession Schema
const AcademicSessionSchema = new Schema({
  name: { type: String, required: true, unique: true }, // e.g., "2026-27"
  isActive: { type: Boolean, default: false },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
}, { timestamps: true });

// 2. SchoolConfig Schema
const SchoolConfigSchema = new Schema({
  schoolName: { type: String, required: true, default: "Generic School Name" },
  address: { type: String, default: "123 School Street, Education City" },
  phone: { type: String, default: "+91 99999 99999" },
  enablePartialPayments: { type: Boolean, default: true },
}, { timestamps: true });

// 3. ClassConfig Schema
const ClassConfigSchema = new Schema({
  className: { type: String, required: true }, // e.g., "Class 1"
  session: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
  feeComponents: [{
    name: { type: String, required: true }, // e.g., "Tuition Fee"
    amount: { type: Number, required: true, min: 0 },
    isRecurring: { type: Boolean, default: true }, // Recurring monthly vs one-time
  }],
}, { timestamps: true });
// Ensure unique className per session
ClassConfigSchema.index({ className: 1, session: 1 }, { unique: true });

// 4. Student Schema
const StudentSchema = new Schema({
  name: { type: String, required: true },
  fatherName: { type: String },
  rollNumber: { type: String, required: true },
  class: { type: String, required: true }, // Reference class config or plain text. Stored as plain text representing current class for simplicity in lookups, but historical records in Invoice/Payment hold frozen values.
  section: { type: String, required: true },
  parentWhatsApp: { type: String, required: true },
  status: { type: String, enum: ["Active", "Left School", "Passed Out", "Inactive"], default: "Active" },
  useTransport: { type: Boolean, default: false },
  transportFee: { type: Number, default: 500 },
  currentSession: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
}, { timestamps: true });
// Ensure rollNumber is unique within the same session
StudentSchema.index({ rollNumber: 1, currentSession: 1 }, { unique: true });

// 5. Invoice Schema
const InvoiceSchema = new Schema({
  studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
  studentName: { type: String, required: true },
  fatherName: { type: String },
  rollNumber: { type: String, required: true },
  class: { type: String, required: true },
  section: { type: String, required: true },
  session: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
  month: { type: String, required: true }, // e.g. "2026-05" (May 2026)
  feeComponents: [{
    name: { type: String, required: true },
    amount: { type: Number, required: true },
  }],
  transportFee: { type: Number, default: 0 },
  totalAmount: { type: Number, required: true },
  paidAmount: { type: Number, default: 0 },
  status: { type: String, enum: ["paid", "partial", "unpaid"], default: "unpaid" },
  dueDate: { type: Date, required: true },
}, { timestamps: true });
InvoiceSchema.index({ studentId: 1, month: 1, session: 1 }, { unique: true });

// 6. Payment Schema
const PaymentSchema = new Schema({
  receiptNumber: { type: String, required: true, unique: true },
  invoiceIds: [{ type: Schema.Types.ObjectId, ref: "Invoice" }],
  studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
  studentName: { type: String, required: true },
  fatherName: { type: String },
  rollNumber: { type: String, required: true },
  class: { type: String, required: true },
  amountPaid: { type: Number, required: true },
  lateFine: { type: Number, default: 0 },
  paymentDate: { type: Date, default: Date.now },
  paymentMode: { type: String, enum: ["Cash", "UPI", "Card", "Bank"], required: true },
  session: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
  counterOperator: { type: String, required: true },
  notes: { type: String },
}, { timestamps: true });

// 7. PromotionHistory Schema
const PromotionHistorySchema = new Schema({
  studentId: { type: Schema.Types.ObjectId, ref: "Student", required: true },
  fromSession: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
  toSession: { type: Schema.Types.ObjectId, ref: "AcademicSession", required: true },
  fromClass: { type: String, required: true },
  toClass: { type: String, required: true },
  promotionDate: { type: Date, default: Date.now },
  status: { type: String, enum: ["Promoted", "Failed/Retained", "Left School", "Passed Out"], required: true },
}, { timestamps: true });

// 8. AuditLog Schema
const AuditLogSchema = new Schema({
  action: { type: String, required: true }, // e.g. "Student Added"
  timestamp: { type: Date, default: Date.now },
  operator: { type: String, required: true },
  details: { type: String, required: true },
}, { timestamps: true });

// Compile models
export const AcademicSession = models.AcademicSession || model("AcademicSession", AcademicSessionSchema);
export const SchoolConfig = models.SchoolConfig || model("SchoolConfig", SchoolConfigSchema);
export const ClassConfig = models.ClassConfig || model("ClassConfig", ClassConfigSchema);
export const Student = models.Student || model("Student", StudentSchema);
export const Invoice = models.Invoice || model("Invoice", InvoiceSchema);
export const Payment = models.Payment || model("Payment", PaymentSchema);
export const PromotionHistory = models.PromotionHistory || model("PromotionHistory", PromotionHistorySchema);
export const AuditLog = models.AuditLog || model("AuditLog", AuditLogSchema);
