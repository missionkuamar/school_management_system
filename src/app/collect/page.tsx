"use client";

import React, { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useApp } from "@/context/AppContext";
import toast from "react-hot-toast";
import {
  Search,
  User,
  Clock,
  CheckCircle,
  IndianRupee,
  CreditCard,
  Printer,
  FileDown,
  ArrowLeft,
  Calendar,
  Send,
} from "lucide-react";

interface Student {
  _id: string;
  name: string;
  fatherName?: string;
  rollNumber: string;
  class: string;
  section: string;
  parentWhatsApp: string;
  useTransport: boolean;
  transportFee: number;
}

interface Invoice {
  _id: string;
  month: string;
  feeComponents: Array<{ name: string; amount: number }>;
  transportFee: number;
  totalAmount: number;
  paidAmount: number;
  status: "paid" | "partial" | "unpaid";
}

interface Payment {
  _id: string;
  receiptNumber: string;
  studentId: string;
  studentName: string;
  rollNumber: string;
  class: string;
  amountPaid: number;
  lateFine: number;
  paymentDate: string;
  paymentMode: string;
  counterOperator: string;
  notes?: string;
  invoiceIds: string[];
}

export default function FeeCollector() {
  const { activeSession, schoolConfig } = useApp();
  const [searchQuery, setSearchQuery] = useState("");
  
  // Specific query filters requested by the user
  const [filterStudentName, setFilterStudentName] = useState("");
  const [filterFatherName, setFilterFatherName] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [filterSection, setFilterSection] = useState("");

  const [studentsList, setStudentsList] = useState<Student[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<Student | null>(null);
  
  // Billing data states
  const [pendingInvoices, setPendingInvoices] = useState<Invoice[]>([]);
  const [paymentHistory, setPaymentHistory] = useState<Payment[]>([]);

  // Collect Payment Form states
  const [paymentAmount, setPaymentAmount] = useState("");
  const [lateFine, setLateFine] = useState("0");
  const [paymentMode, setPaymentMode] = useState<"Cash" | "UPI" | "Card" | "Bank">("Cash");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [processing, setProcessing] = useState(false);

  // Receipt Modal state
  const [selectedReceipt, setSelectedReceipt] = useState<Payment | null>(null);
  const [receiptInvoices, setReceiptInvoices] = useState<Invoice[]>([]);
  const [showReceiptModal, setShowReceiptModal] = useState(false);

  // Auto search students on query change
  useEffect(() => {
    const delayDebounce = setTimeout(() => {
      if (
        searchQuery.trim().length >= 2 ||
        filterStudentName.trim().length >= 2 ||
        filterFatherName.trim().length >= 2 ||
        filterClass ||
        filterSection.trim().length >= 1
      ) {
        searchStudents();
      } else {
        setStudentsList([]);
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [searchQuery, filterStudentName, filterFatherName, filterClass, filterSection]);

  const searchStudents = async () => {
    if (!activeSession) return;
    try {
      const queryParams = new URLSearchParams({
        session: activeSession._id,
        search: searchQuery,
        studentName: filterStudentName,
        fatherName: filterFatherName,
        class: filterClass,
        section: filterSection,
      });
      const res = await fetch(`/api/students?${queryParams.toString()}`);
      const data = await res.json();
      if (data.success) {
        setStudentsList(data.students);
      }
    } catch {
      toast.error("Error looking up student registry");
    }
  };

  const handleStudentSelect = (student: Student) => {
    setSelectedStudent(student);
    setSearchQuery("");
    setFilterStudentName("");
    setFilterFatherName("");
    setFilterClass("");
    setFilterSection("");
    setStudentsList([]);
    fetchStudentFees(student._id);
  };

  const fetchStudentFees = async (studentId: string) => {
    if (!activeSession) return;
    try {
      // 1. Fetch pending invoices
      const invRes = await fetch(`/api/invoices?studentId=${studentId}&session=${activeSession._id}`);
      const invData = await invRes.json();
      if (invData.success) {
        setPendingInvoices(invData.invoices);
        
        // Auto fill total outstanding sum
        const outstandingTotal = invData.invoices.reduce(
          (sum: number, inv: Invoice) => sum + (inv.totalAmount - inv.paidAmount),
          0
        );
        setPaymentAmount(outstandingTotal.toString());
      }

      // 2. Fetch past payment ledger receipts
      const payRes = await fetch(`/api/payments?studentId=${studentId}&session=${activeSession._id}`);
      const payData = await payRes.json();
      if (payData.success) {
        setPaymentHistory(payData.payments);
      }
    } catch {
      toast.error("Failed to load fee information");
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudent || !activeSession) return;

    const amount = Number(paymentAmount);
    const fine = Number(lateFine);

    if (isNaN(amount) || amount <= 0) {
      toast.error("Please enter a valid payment amount");
      return;
    }

    setProcessing(true);
    try {
      const res = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentId: selectedStudent._id,
          amountPaid: amount,
          lateFine: fine,
          paymentMode,
          session: activeSession._id,
          notes: paymentNotes,
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Payment recorded successfully!");
        setPaymentAmount("");
        setLateFine("0");
        setPaymentNotes("");
        
        // Refresh balance details
        fetchStudentFees(selectedStudent._id);

        // Open Receipt directly
        handleViewReceipt(data.payment);
      } else {
        toast.error(data.message || "Failed to record transaction");
      }
    } catch {
      toast.error("Connection error logging payment");
    } finally {
      setProcessing(false);
    }
  };

  const handleViewReceipt = async (payment: Payment) => {
    setSelectedReceipt(payment);
    setShowReceiptModal(true);

    // Fetch details of invoices covered by this receipt
    try {
      const res = await fetch(`/api/invoices?studentId=${payment.studentId}`);
      const data = await res.json();
      if (data.success) {
        // Filter invoices included in the receipt list
        const filtered = data.invoices.filter((inv: Invoice) =>
          payment.invoiceIds.includes(inv._id)
        );
        setReceiptInvoices(filtered);
      }
    } catch {
      console.error("Failed to load receipt invoices detail");
    }
  };

  const sendReceiptWhatsApp = (receipt: Payment) => {
    const invoiceMonths = receiptInvoices
      .map((inv) =>
        new Date(inv.month + "-02").toLocaleDateString("en-IN", {
          month: "long",
          year: "numeric",
        })
      )
      .join(", ");

    const text = `Hello! School Fee Receipt confirmation:
----------------------------------------
School: ${schoolConfig?.schoolName || "School Manager"}
Receipt No: ${receipt.receiptNumber}
Date: ${new Date(receipt.paymentDate).toLocaleDateString("en-IN")}
Student: ${receipt.studentName}
Roll No: ${receipt.rollNumber}
Class: ${receipt.class}
Dues Cleared For: ${invoiceMonths}
Late Fine: ₹${receipt.lateFine}
Total Paid: ₹${receipt.amountPaid}
Payment Mode: ${receipt.paymentMode}
Operator: ${receipt.counterOperator}

Thank you for your payment!`;

    const rawPhone = selectedStudent?.parentWhatsApp || "";
    const formattedPhone = rawPhone.replace(/[^0-9]/g, "");
    const finalPhone = formattedPhone.length === 10 ? `91${formattedPhone}` : formattedPhone;

    if (!finalPhone) {
      toast.error("Parent WhatsApp number is not configured");
      return;
    }

    const waUrl = `https://api.whatsapp.com/send?phone=${finalPhone}&text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank");
  };

  const handlePrint = () => {
    window.print();
  };

  // Helper formatting values
  const outstandingTotal = pendingInvoices
    .filter((inv) => inv.status !== "paid")
    .reduce((sum, inv) => sum + (inv.totalAmount - inv.paidAmount), 0);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Student Selection Search */}
        {!selectedStudent ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 max-w-2xl mx-auto shadow-sm space-y-6">
            <div className="text-center space-y-2">
              <div className="bg-indigo-50 text-indigo-600 p-4 rounded-full w-16 h-16 flex items-center justify-center mx-auto">
                <Search className="h-8 w-8" />
              </div>
              <h3 className="font-bold text-slate-800 text-lg">Fee Payment Counter Console</h3>
              <p className="text-sm text-slate-500">
                Filter students using the selectors below to load billing record
              </p>
            </div>

            {/* Filter inputs grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left border-t border-slate-100 pt-4">
              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Student Name</label>
                <input
                  type="text"
                  placeholder="e.g. John Doe"
                  value={filterStudentName}
                  onChange={(e) => setFilterStudentName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Father's Name</label>
                <input
                  type="text"
                  placeholder="e.g. Robert Doe"
                  value={filterFatherName}
                  onChange={(e) => setFilterFatherName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Class</label>
                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-indigo-500"
                >
                  <option value="">All Classes</option>
                  {Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Section</label>
                <input
                  type="text"
                  placeholder="e.g. A"
                  value={filterSection}
                  onChange={(e) => setFilterSection(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-xs outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="relative mt-4">
              <div className="text-left text-xs font-semibold text-slate-400 mb-2">Or search globally:</div>
              <div className="relative">
                <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search globally by name, roll, phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl pl-11 pr-4 py-2.5 text-xs text-slate-800 outline-none transition-all"
                />
              </div>

              {studentsList.length > 0 && (
                <div className="absolute top-full left-0 right-0 bg-white border border-slate-200 rounded-xl shadow-xl mt-2 overflow-hidden z-20 divide-y divide-slate-50 max-h-60 overflow-y-auto">
                  {studentsList.map((student) => (
                    <button
                      key={student._id}
                      onClick={() => handleStudentSelect(student)}
                      className="w-full text-left px-5 py-3 hover:bg-slate-50 flex justify-between items-center text-xs font-medium transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="bg-slate-100 p-2 rounded-lg text-slate-600">
                          <User className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="font-bold text-slate-800 text-sm">{student.name}</p>
                          <p className="text-xs text-slate-400">
                            Roll: {student.rollNumber} {student.fatherName ? `· S/o: ${student.fatherName}` : ""}
                          </p>
                        </div>
                      </div>
                      <span className="bg-indigo-50 text-indigo-700 text-xs font-semibold px-2.5 py-1 rounded-full">
                        {student.class} - {student.section}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* Active Counter Panel */
          <div className="space-y-6">
            {/* Student Header Summary Card */}
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setSelectedStudent(null)}
                  className="p-2 border border-slate-100 hover:bg-slate-50 rounded-xl transition-colors text-slate-400 hover:text-slate-800"
                >
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <div>
                  <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2">
                    {selectedStudent.name}
                  </h3>
                  <p className="text-xs text-slate-500 font-medium">
                    Roll: {selectedStudent.rollNumber} · Class: {selectedStudent.class} -{" "}
                    {selectedStudent.section} {selectedStudent.fatherName ? `· S/o: ${selectedStudent.fatherName}` : ""}
                  </p>
                </div>
              </div>

              {/* Outstanding Dues Badge */}
              <div className="bg-slate-50 border border-slate-100 px-5 py-3 rounded-2xl flex items-center gap-4">
                <div>
                  <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">
                    Total Outstanding Due
                  </p>
                  <p className="text-lg font-bold text-slate-800">₹{outstandingTotal}</p>
                </div>
                {outstandingTotal > 0 ? (
                  <span className="bg-rose-50 border border-rose-100 text-rose-700 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5" /> Fees Pending
                  </span>
                ) : (
                  <span className="bg-emerald-50 border border-emerald-100 text-emerald-700 text-xs font-bold px-3 py-1 rounded-full flex items-center gap-1">
                    <CheckCircle className="h-3.5 w-3.5" /> All Paid
                  </span>
                )}
              </div>
            </div>

            {/* Split Screen: Left Ledger Details, Right Payment Form */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Fee Bills & Receipts Ledger */}
              <div className="lg:col-span-2 space-y-6">
                {/* Bills */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                  <h4 className="font-bold text-slate-800 text-sm mb-4">Pending Invoice Schedule</h4>
                  {pendingInvoices.filter((i) => i.status !== "paid").length > 0 ? (
                    <div className="space-y-3">
                      {pendingInvoices
                        .filter((i) => i.status !== "paid")
                        .map((inv) => (
                          <div
                            key={inv._id}
                            className="border border-slate-100 rounded-xl p-4 flex justify-between items-center text-sm"
                          >
                            <div>
                              <p className="font-bold text-slate-800">
                                {new Date(inv.month + "-02").toLocaleDateString("en-IN", {
                                  month: "long",
                                  year: "numeric",
                                })}
                              </p>
                              <div className="flex flex-wrap gap-2 mt-1">
                                {inv.feeComponents.map((comp, idx) => (
                                  <span
                                    key={idx}
                                    className="bg-slate-50 border text-[10px] text-slate-500 font-semibold px-2 py-0.5 rounded-full"
                                  >
                                    {comp.name}: ₹{comp.amount}
                                  </span>
                                ))}
                                {inv.transportFee > 0 && (
                                  <span className="bg-indigo-50 border border-indigo-100 text-[10px] text-indigo-600 font-bold px-2 py-0.5 rounded-full">
                                    Transport: ₹{inv.transportFee}
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-right">
                              <p className="text-xs text-slate-400 font-medium">Remaining balance</p>
                              <p className="font-bold text-slate-800">
                                ₹{inv.totalAmount - inv.paidAmount}{" "}
                                <span className="text-xs text-slate-400 font-normal">
                                  / ₹{inv.totalAmount}
                                </span>
                              </p>
                              <span
                                className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded-full mt-1 border uppercase ${
                                  inv.status === "partial"
                                    ? "bg-amber-50 text-amber-700 border-amber-200"
                                    : "bg-rose-50 text-rose-700 border-rose-200"
                                }`}
                              >
                                {inv.status}
                              </span>
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="text-center py-8 text-slate-400 text-xs">
                      All invoices for this session are fully cleared.
                    </div>
                  )}
                </div>

                {/* Receipt Transactions List */}
                <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                  <h4 className="font-bold text-slate-800 text-sm mb-4">Receipt History Ledger</h4>
                  {paymentHistory.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-400 uppercase text-[9px] font-bold tracking-wider">
                            <th className="pb-3">Receipt No</th>
                            <th className="pb-3">Date</th>
                            <th className="pb-3 text-center">Mode</th>
                            <th className="pb-3 text-right">Fine</th>
                            <th className="pb-3 text-right">Amount</th>
                            <th className="pb-3 text-center">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {paymentHistory.map((pay) => (
                            <tr key={pay._id} className="hover:bg-slate-50/50">
                              <td className="py-3 font-semibold text-indigo-600">{pay.receiptNumber}</td>
                              <td className="py-3 text-slate-500">
                                {new Date(pay.paymentDate).toLocaleDateString("en-IN")}
                              </td>
                              <td className="py-3 text-center">
                                <span className="inline-block bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded-full">
                                  {pay.paymentMode}
                                </span>
                              </td>
                              <td className="py-3 text-right text-slate-500">₹{pay.lateFine}</td>
                              <td className="py-3 text-right font-bold text-slate-800">
                                ₹{pay.amountPaid}
                              </td>
                              <td className="py-3 text-center">
                                <button
                                  onClick={() => handleViewReceipt(pay)}
                                  className="p-1 hover:bg-indigo-50 text-indigo-600 rounded"
                                >
                                  <Printer className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-center py-8 text-slate-400 text-xs">
                      No previous payment receipts found.
                    </div>
                  )}
                </div>
              </div>

              {/* Payment Processing Form */}
              <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm h-fit">
                <h4 className="font-bold text-slate-800 text-sm mb-4">Submit Payment</h4>
                <form onSubmit={handlePaymentSubmit} className="space-y-4">
                  {/* Amount Paid */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Amount Paid (₹)
                    </label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="number"
                        placeholder="0"
                        required
                        value={paymentAmount}
                        onChange={(e) => setPaymentAmount(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2.5 text-sm font-semibold outline-none focus:border-indigo-500"
                      />
                    </div>
                    {schoolConfig?.enablePartialPayments && (
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        Partial payment is enabled in school config.
                      </span>
                    )}
                  </div>

                  {/* Late Fine */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Late Fine / Extra Charge (₹)
                    </label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                      <input
                        type="number"
                        value={lateFine}
                        onChange={(e) => setLateFine(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2.5 text-sm font-semibold outline-none focus:border-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Payment Mode */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Payment Mode
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      {(["Cash", "UPI", "Card", "Bank"] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setPaymentMode(mode)}
                          className={`py-2 px-3 text-xs font-semibold rounded-xl border transition-all ${
                            paymentMode === mode
                              ? "bg-indigo-600 border-indigo-600 text-white shadow-sm"
                              : "border-slate-200 hover:bg-slate-50 text-slate-700"
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Notes */}
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Notes (optional)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Enter remarks..."
                      value={paymentNotes}
                      onChange={(e) => setPaymentNotes(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs outline-none focus:border-indigo-500 resize-none"
                    />
                  </div>

                  {/* Action */}
                  <button
                    type="submit"
                    disabled={processing || outstandingTotal === 0}
                    className="w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold rounded-xl py-3 shadow-lg shadow-indigo-600/10 transition-colors"
                  >
                    {processing ? "Logging payment..." : "Record Payment & Receipt"}
                  </button>
                </form>
              </div>
            </div>
          </div>
        )}

        {/* Modal: Printable Receipt */}
        {showReceiptModal && selectedReceipt && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4 no-print">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between no-print">
                <h3 className="font-bold text-slate-800 text-sm">Print Receipt</h3>
                <button
                  onClick={() => setShowReceiptModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  <XIcon />
                </button>
              </div>

              {/* Receipt Body: Rendered inside a box styled for thermal printer prints */}
              <div className="p-6 overflow-y-auto max-h-[70vh]">
                <div
                  id="receipt-print-area"
                  className="bg-white text-slate-900 font-mono text-xs border border-slate-200 p-6 rounded-xl space-y-4 shadow-sm"
                >
                  {/* School header */}
                  <div className="text-center pb-3 border-b border-dashed border-slate-200">
                    <h2 className="font-bold text-sm uppercase tracking-wider">
                      {schoolConfig?.schoolName || "School Manager"}
                    </h2>
                    <p className="text-[10px] text-slate-500 mt-1">{schoolConfig?.address}</p>
                    <p className="text-[10px] text-slate-500">Phone: {schoolConfig?.phone}</p>
                  </div>

                  {/* Metadata */}
                  <div className="space-y-1 text-[10px]">
                    <div className="flex justify-between">
                      <span>Receipt No:</span>
                      <span className="font-bold">{selectedReceipt.receiptNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Date & Time:</span>
                      <span>{new Date(selectedReceipt.paymentDate).toLocaleString("en-IN")}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Academic Session:</span>
                      <span className="font-bold">{activeSession?.name}</span>
                    </div>
                  </div>

                  <div className="border-t border-dashed border-slate-200 py-3 space-y-1">
                    <p className="font-bold text-slate-800">STUDENT DETAILS</p>
                    <div className="flex justify-between mt-1">
                      <span>Name:</span>
                      <span className="font-bold">{selectedReceipt.studentName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Roll Number:</span>
                      <span>{selectedReceipt.rollNumber}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Class / Section:</span>
                      <span>{selectedReceipt.class}</span>
                    </div>
                  </div>

                  {/* Billing Breakdown */}
                  <div className="border-t border-dashed border-slate-200 py-3 space-y-2">
                    <p className="font-bold text-slate-800">FEE BREAKDOWN</p>
                    
                    <div className="space-y-1">
                      {receiptInvoices.map((inv) => (
                        <div key={inv._id} className="bg-slate-50/50 p-2 rounded border border-slate-100">
                          <p className="font-bold text-slate-600 text-[10px]">
                            {new Date(inv.month + "-02").toLocaleDateString("en-IN", {
                              month: "long",
                              year: "numeric",
                            })}
                          </p>
                          {inv.feeComponents.map((c, i) => (
                            <div key={i} className="flex justify-between text-[10px] text-slate-500 pl-2">
                              <span>{c.name}:</span>
                              <span>₹{c.amount}</span>
                            </div>
                          ))}
                          {inv.transportFee > 0 && (
                            <div className="flex justify-between text-[10px] text-slate-500 pl-2">
                              <span>Transport Fee:</span>
                              <span>₹{inv.transportFee}</span>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Fines & Total */}
                    <div className="border-t border-slate-100 pt-2 space-y-1">
                      {selectedReceipt.lateFine > 0 && (
                        <div className="flex justify-between font-semibold text-slate-600">
                          <span>Late Fine Charge:</span>
                          <span>₹{selectedReceipt.lateFine}</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-sm text-slate-800 border-t border-slate-200 pt-2">
                        <span>TOTAL PAID:</span>
                        <span>₹{selectedReceipt.amountPaid}</span>
                      </div>
                    </div>
                  </div>

                  <div className="border-t border-dashed border-slate-200 pt-3 text-[10px] space-y-1">
                    <div className="flex justify-between">
                      <span>Payment Mode:</span>
                      <span className="font-bold">{selectedReceipt.paymentMode}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Operator:</span>
                      <span className="font-medium capitalize">{selectedReceipt.counterOperator}</span>
                    </div>
                    {selectedReceipt.notes && (
                      <p className="text-slate-500 italic mt-2">Notes: {selectedReceipt.notes}</p>
                    )}
                  </div>

                  <div className="text-center text-[9px] text-slate-400 border-t border-slate-100 pt-3 uppercase font-semibold">
                    Thank You for your Payment!
                  </div>
                </div>
              </div>

              {/* Receipt Footer Action Toolbar */}
              <div className="px-6 py-4 border-t border-slate-100 flex gap-3 no-print">
                <button
                  onClick={() => setShowReceiptModal(false)}
                  className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 text-sm font-semibold rounded-xl"
                >
                  Close
                </button>
                <button
                  onClick={() => sendReceiptWhatsApp(selectedReceipt)}
                  className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-lg shadow-emerald-600/10"
                >
                  <Send className="h-4 w-4" />
                  Send WhatsApp Bill
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}

// X Close Icon helper component
function XIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      strokeWidth={2}
      stroke="currentColor"
      className="w-5 h-5"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
