"use client";

import React, { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useApp } from "@/context/AppContext";
import toast from "react-hot-toast";
import * as Papa from "papaparse";
import * as XLSX from "xlsx";
import {
  Search,
  Filter,
  Plus,
  FileSpreadsheet,
  Upload,
  User,
  Phone,
  Hash,
  School,
  Truck,
  Edit2,
  Trash2,
  Check,
  Send,
  AlertCircle,
  X,
} from "lucide-react";

interface StudentData {
  _id: string;
  name: string;
  fatherName?: string;
  rollNumber: string;
  class: string;
  section: string;
  parentWhatsApp: string;
  status: "Active" | "Left School" | "Passed Out" | "Inactive";
  useTransport: boolean;
  transportFee: number;
}

export default function Students() {
  const { activeSession, refreshSessions } = useApp();
  const [students, setStudents] = useState<StudentData[]>([]);
  const [loading, setLoading] = useState(true);

  // Search & Filter state
  const [searchTerm, setSearchTerm] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [transportFilter, setTransportFilter] = useState("");
  const [defaulterFilter, setDefaulterFilter] = useState(false);

  // Modal controls
  const [showAdmitModal, setShowAdmitModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);

  // Manual Admission Form state
  const [newStudent, setNewStudent] = useState({
    name: "",
    fatherName: "",
    rollNumber: "",
    class: "",
    section: "",
    parentWhatsApp: "",
    status: "Active" as const,
    useTransport: false,
    transportFee: 500,
  });

  // Bulk Import state
  const [importFile, setImportFile] = useState<File | null>(null);
  const [parsedHeaders, setParsedHeaders] = useState<string[]>([]);
  const [parsedRows, setParsedRows] = useState<any[]>([]);
  const [columnMapping, setColumnMapping] = useState({
    name: "",
    fatherName: "",
    rollNumber: "",
    class: "",
    section: "",
    parentWhatsApp: "",
    useTransport: "",
    transportFee: "",
  });

  // Edit State
  const [editingStudentId, setEditingStudentId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<StudentData>>({});

  const fetchStudents = async () => {
    if (!activeSession) return;
    setLoading(true);
    try {
      const queryParams = new URLSearchParams({
        session: activeSession._id,
        search: searchTerm,
        class: classFilter,
        status: statusFilter,
        useTransport: transportFilter,
        defaulters: defaulterFilter ? "true" : "false",
      });

      const res = await fetch(`/api/students?${queryParams.toString()}`);
      const data = await res.json();
      if (data.success) {
        setStudents(data.students);
      }
    } catch {
      toast.error("Failed to fetch students directory");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStudents();
  }, [activeSession, searchTerm, classFilter, statusFilter, transportFilter, defaulterFilter]);

  const handleAdmitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;

    try {
      const res = await fetch("/api/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newStudent,
          currentSession: activeSession._id,
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success("Student admitted successfully!");
        setShowAdmitModal(false);
        setNewStudent({
          name: "",
          fatherName: "",
          rollNumber: "",
          class: "",
          section: "",
          parentWhatsApp: "",
          status: "Active",
          useTransport: false,
          transportFee: 500,
        });
        fetchStudents();
      } else {
        toast.error(data.message || "Failed to admit student");
      }
    } catch {
      toast.error("An error occurred during submission");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportFile(file);
    const fileName = file.name.toLowerCase();

    if (fileName.endsWith(".csv")) {
      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete: (results) => {
          if (results.meta.fields) {
            setParsedHeaders(results.meta.fields);
            setParsedRows(results.data);
            autoMapColumns(results.meta.fields);
          }
        },
      });
    } else if (fileName.endsWith(".xlsx") || fileName.endsWith(".xls")) {
      const reader = new FileReader();
      reader.onload = (evt) => {
        const bstr = evt.target?.result;
        const wb = XLSX.read(bstr, { type: "binary" });
        const wsname = wb.SheetNames[0];
        const ws = wb.Sheets[wsname];
        const data = XLSX.utils.sheet_to_json(ws, { header: 1 });
        if (data.length > 0) {
          const headers = data[0] as string[];
          const rows = data.slice(1).map((row: any) => {
            const obj: any = {};
            headers.forEach((h, i) => {
              obj[h] = row[i];
            });
            return obj;
          });
          setParsedHeaders(headers);
          setParsedRows(rows);
          autoMapColumns(headers);
        }
      };
      reader.readAsBinaryString(file);
    }
  };

  const autoMapColumns = (headers: string[]) => {
    const map = { ...columnMapping };
    headers.forEach((h) => {
      const lower = h.toLowerCase().replace(/[\s_-]/g, "");
      if (lower.includes("name") || lower.includes("student")) map.name = h;
      else if (lower.includes("father") || lower.includes("parentname")) map.fatherName = h;
      else if (lower.includes("roll") || lower.includes("id")) map.rollNumber = h;
      else if (lower.includes("class") || lower.includes("grade")) map.class = h;
      else if (lower.includes("section")) map.section = h;
      else if (lower.includes("phone") || lower.includes("whatsapp") || lower.includes("parent")) map.parentWhatsApp = h;
      else if (lower.includes("transportenabled") || lower.includes("usetransport") || lower.includes("bus")) map.useTransport = h;
      else if (lower.includes("transportfee") || lower.includes("busfee")) map.transportFee = h;
    });
    setColumnMapping(map);
  };

  const handleImportSubmit = async () => {
    if (!activeSession || !importFile) return;

    // Build matching records
    const studentsToImport = parsedRows.map((row) => ({
      name: row[columnMapping.name],
      fatherName: row[columnMapping.fatherName],
      rollNumber: row[columnMapping.rollNumber],
      class: row[columnMapping.class],
      section: row[columnMapping.section],
      parentWhatsApp: row[columnMapping.parentWhatsApp],
      useTransport: row[columnMapping.useTransport] === "true" || row[columnMapping.useTransport] === true,
      transportFee: Number(row[columnMapping.transportFee] || 0),
    }));

    try {
      const res = await fetch("/api/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          students: studentsToImport,
          currentSession: activeSession._id,
        }),
      });

      const data = await res.json();
      if (data.success) {
        toast.success(`Successfully imported ${data.importedCount} students!`);
        if (data.skippedCount > 0) {
          toast(`Skipped ${data.skippedCount} duplicate rolls: ${data.skippedRolls.join(", ")}`, { icon: "⚠️" });
        }
        setShowImportModal(false);
        setImportFile(null);
        setParsedHeaders([]);
        setParsedRows([]);
        fetchStudents();
      } else {
        toast.error(data.message || "Failed to import students");
      }
    } catch {
      toast.error("Import processing error");
    }
  };

  const handleEditClick = (student: StudentData) => {
    setEditingStudentId(student._id);
    setEditForm(student);
  };

  const handleEditSave = async (studentId: string) => {
    try {
      const res = await fetch("/api/students", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: studentId, ...editForm }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Student updated");
        setEditingStudentId(null);
        fetchStudents();
      } else {
        toast.error(data.message || "Failed to update student");
      }
    } catch {
      toast.error("Error saving edits");
    }
  };

  const sendWhatsAppReminder = (student: StudentData) => {
    // Formulate a beautiful, personalized fee reminder
    const text = `Hello, this is a reminder from the counter office of your school. Please note that pending school fees are due for student ${student.name} (Roll No: ${student.rollNumber}, Class: ${student.class}). Please pay outstanding dues at the counter to clear the balance. Thank you!`;
    const formattedPhone = student.parentWhatsApp.replace(/[^0-9]/g, "");
    
    // Add country code if not present (defaulting to Indian code 91 if length is 10)
    const finalPhone = formattedPhone.length === 10 ? `91${formattedPhone}` : formattedPhone;
    
    const waUrl = `https://api.whatsapp.com/send?phone=${finalPhone}&text=${encodeURIComponent(text)}`;
    window.open(waUrl, "_blank");
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Top Control Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 border border-slate-200 rounded-2xl shadow-sm">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search by student name, roll number, or WhatsApp..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 focus:border-indigo-500 focus:bg-white rounded-xl pl-11 pr-4 py-3 text-sm text-slate-800 outline-none transition-all"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowImportModal(true)}
              className="flex items-center gap-2 px-4 py-3 border border-slate-200 hover:border-indigo-100 hover:bg-slate-50 text-slate-700 text-sm font-semibold rounded-xl transition-all"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
              Import CSV/Excel
            </button>
            <button
              onClick={() => setShowAdmitModal(true)}
              className="flex items-center gap-2 px-4 py-3 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/10 transition-all"
            >
              <Plus className="h-4 w-4" />
              New Admission
            </button>
          </div>
        </div>

        {/* Filters Panel */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-slate-500 font-semibold text-xs uppercase tracking-wider">
            <Filter className="h-4 w-4" />
            Filters
          </div>

          {/* Class Filter */}
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-xl outline-none"
          >
            <option value="">All Classes</option>
            {Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-xl outline-none"
          >
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
            <option value="Left School">Left School</option>
            <option value="Passed Out">Passed Out</option>
          </select>

          {/* Transport Filter */}
          <select
            value={transportFilter}
            onChange={(e) => setTransportFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-xl outline-none"
          >
            <option value="">All Transport configs</option>
            <option value="true">Using Transport</option>
            <option value="false">Not Using Transport</option>
          </select>

          {/* Defaulter Toggle */}
          <label className="flex items-center gap-2 cursor-pointer bg-slate-50 border border-slate-200 px-3 py-2 rounded-xl">
            <input
              type="checkbox"
              checked={defaulterFilter}
              onChange={(e) => setDefaulterFilter(e.target.checked)}
              className="accent-indigo-600 h-4 w-4 rounded-md"
            />
            <span className="text-xs font-semibold text-slate-600">Defaulters Only (3+ Months)</span>
          </label>
        </div>

        {/* Students Table */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center min-h-[300px]">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-indigo-600"></div>
            </div>
          ) : students.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="bg-slate-50/50 border-b border-slate-100 text-slate-400 uppercase text-[10px] font-bold tracking-wider">
                    <th className="px-6 py-4">Roll No</th>
                    <th className="px-6 py-4">Student Name</th>
                    <th className="px-6 py-4">Class / Sec</th>
                    <th className="px-6 py-4">WhatsApp Contact</th>
                    <th className="px-6 py-4">Transport Facility</th>
                    <th className="px-6 py-4">Status</th>
                    <th className="px-6 py-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => {
                    const isEditing = editingStudentId === student._id;
                    return (
                      <tr key={student._id} className="hover:bg-slate-50/30">
                        {/* Roll Number */}
                        <td className="px-6 py-4 font-semibold text-slate-700">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editForm.rollNumber || ""}
                              onChange={(e) =>
                                setEditForm({ ...editForm, rollNumber: e.target.value })
                              }
                              className="bg-slate-50 border rounded px-2 py-1 w-20 text-sm font-semibold"
                            />
                          ) : (
                            student.rollNumber
                          )}
                        </td>

                        {/* Name */}
                        <td className="px-6 py-4 font-bold text-slate-800">
                          {isEditing ? (
                            <div className="space-y-1.5">
                              <input
                                type="text"
                                value={editForm.name || ""}
                                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                                className="bg-slate-50 border rounded px-2 py-1 text-sm font-semibold w-full"
                                placeholder="Student Name"
                              />
                              <input
                                type="text"
                                value={editForm.fatherName || ""}
                                onChange={(e) => setEditForm({ ...editForm, fatherName: e.target.value })}
                                className="bg-slate-50 border rounded px-2 py-1 text-xs w-full"
                                placeholder="Father's Name"
                              />
                            </div>
                          ) : (
                            <div>
                              <p className="font-bold text-slate-800">{student.name}</p>
                              {student.fatherName && (
                                <p className="text-xs text-slate-400 font-medium">S/o: {student.fatherName}</p>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Class/Section */}
                        <td className="px-6 py-4 text-slate-500 font-medium">
                          {isEditing ? (
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={editForm.class || ""}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, class: e.target.value })
                                }
                                className="bg-slate-50 border rounded px-2 py-1 w-20 text-sm"
                              />
                              <input
                                type="text"
                                value={editForm.section || ""}
                                onChange={(e) =>
                                  setEditForm({ ...editForm, section: e.target.value })
                                }
                                className="bg-slate-50 border rounded px-2 py-1 w-10 text-sm"
                              />
                            </div>
                          ) : (
                            `${student.class} - ${student.section}`
                          )}
                        </td>

                        {/* Parent WhatsApp */}
                        <td className="px-6 py-4 font-semibold text-slate-600">
                          {isEditing ? (
                            <input
                              type="text"
                              value={editForm.parentWhatsApp || ""}
                              onChange={(e) =>
                                setEditForm({ ...editForm, parentWhatsApp: e.target.value })
                              }
                              className="bg-slate-50 border rounded px-2 py-1 text-sm"
                            />
                          ) : (
                            student.parentWhatsApp
                          )}
                        </td>

                        {/* Transport Facility */}
                        <td className="px-6 py-4">
                          {isEditing ? (
                            <div className="flex items-center gap-2">
                              <input
                                type="checkbox"
                                checked={editForm.useTransport || false}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    useTransport: e.target.checked,
                                  })
                                }
                                className="h-4 w-4 accent-indigo-600"
                              />
                              <input
                                type="number"
                                value={editForm.transportFee || 0}
                                onChange={(e) =>
                                  setEditForm({
                                    ...editForm,
                                    transportFee: Number(e.target.value),
                                  })
                                }
                                className="bg-slate-50 border rounded px-2 py-1 w-20 text-sm"
                                placeholder="Fee"
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-2">
                              {student.useTransport ? (
                                <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 text-xs font-semibold px-2.5 py-1 rounded-full border border-emerald-100">
                                  <Truck className="h-3 w-3" /> Yes (₹{student.transportFee})
                                </span>
                              ) : (
                                <span className="text-xs text-slate-400 font-medium">No transport</span>
                              )}
                            </div>
                          )}
                        </td>

                        {/* Status */}
                        <td className="px-6 py-4">
                          {isEditing ? (
                            <select
                              value={editForm.status || "Active"}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  status: e.target.value as any,
                                })
                              }
                              className="bg-slate-50 border rounded px-2 py-1 text-sm"
                            >
                              <option value="Active">Active</option>
                              <option value="Inactive">Inactive</option>
                              <option value="Left School">Left School</option>
                              <option value="Passed Out">Passed Out</option>
                            </select>
                          ) : (
                            <span
                              className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                                student.status === "Active"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : student.status === "Left School"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : student.status === "Passed Out"
                                  ? "bg-blue-50 text-blue-700 border-blue-200"
                                  : "bg-slate-100 text-slate-500 border-slate-200"
                              }`}
                            >
                              {student.status}
                            </span>
                          )}
                        </td>

                        {/* Action Buttons */}
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            {isEditing ? (
                              <>
                                <button
                                  onClick={() => handleEditSave(student._id)}
                                  className="p-1 text-emerald-600 hover:bg-emerald-50 rounded"
                                >
                                  <Check className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => setEditingStudentId(null)}
                                  className="p-1 text-slate-400 hover:bg-slate-50 rounded"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  onClick={() => handleEditClick(student)}
                                  className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                                  title="Edit Student Details"
                                >
                                  <Edit2 className="h-4 w-4" />
                                </button>
                                <button
                                  onClick={() => sendWhatsAppReminder(student)}
                                  className="p-1.5 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                                  title="Send WhatsApp Reminder"
                                >
                                  <Send className="h-4 w-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-16 text-slate-400 text-sm">
              No students found matching current filters.
            </div>
          )}
        </div>

        {/* Modal: New Admission */}
        {showAdmitModal && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-lg">New Student Admission</h3>
                <button
                  onClick={() => setShowAdmitModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleAdmitSubmit} className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Student Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. John Doe"
                      value={newStudent.name}
                      onChange={(e) => setNewStudent({ ...newStudent, name: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Father's Name (Optional)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Robert Doe"
                      value={newStudent.fatherName}
                      onChange={(e) => setNewStudent({ ...newStudent, fatherName: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Roll Number
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 101"
                      value={newStudent.rollNumber}
                      onChange={(e) => setNewStudent({ ...newStudent, rollNumber: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">Class</label>
                    <select
                      required
                      value={newStudent.class}
                      onChange={(e) => setNewStudent({ ...newStudent, class: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                    >
                      <option value="">Select Class</option>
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
                      required
                      placeholder="e.g. A"
                      value={newStudent.section}
                      onChange={(e) => setNewStudent({ ...newStudent, section: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                    Parent WhatsApp Number
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 9876543210"
                    value={newStudent.parentWhatsApp}
                    onChange={(e) =>
                      setNewStudent({ ...newStudent, parentWhatsApp: e.target.value })
                    }
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                {/* Transport configuration */}
                <div className="bg-slate-50 p-4 border border-slate-100 rounded-2xl space-y-3">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newStudent.useTransport}
                      onChange={(e) =>
                        setNewStudent({ ...newStudent, useTransport: e.target.checked })
                      }
                      className="accent-indigo-600 h-4 w-4"
                    />
                    <span className="text-sm font-semibold text-slate-700">
                      Enable Transport Facility
                    </span>
                  </label>

                  {newStudent.useTransport && (
                    <div>
                      <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                        Monthly Transport Fee Amount
                      </label>
                      <input
                        type="number"
                        placeholder="e.g. 500"
                        value={newStudent.transportFee || ""}
                        onChange={(e) =>
                          setNewStudent({
                            ...newStudent,
                            transportFee: Number(e.target.value),
                          })
                        }
                        className="w-full bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAdmitModal(false)}
                    className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 text-sm font-semibold rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/10"
                  >
                    Admit Student
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal: Bulk Import */}
        {showImportModal && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-2xl w-full overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
                <h3 className="font-bold text-slate-800 text-lg">Import Student Registry</h3>
                <button
                  onClick={() => setShowImportModal(false)}
                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="p-6 space-y-6">
                {/* File Uploader */}
                <div className="border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center bg-slate-50 hover:bg-slate-50/50 transition-colors">
                  <input
                    type="file"
                    accept=".csv, .xlsx, .xls"
                    onChange={handleFileChange}
                    className="hidden"
                    id="bulk-file-upload"
                  />
                  <label
                    htmlFor="bulk-file-upload"
                    className="cursor-pointer flex flex-col items-center gap-3"
                  >
                    <div className="bg-white p-3 rounded-2xl border shadow-sm">
                      <Upload className="h-6 w-6 text-indigo-600" />
                    </div>
                    {importFile ? (
                      <div>
                        <p className="font-semibold text-slate-800 text-sm">{importFile.name}</p>
                        <p className="text-xs text-slate-400 mt-1">
                          {(importFile.size / 1024).toFixed(1)} KB · Click to change file
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="font-semibold text-slate-700 text-sm">
                          Select CSV or Excel (.xlsx) file
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          Make sure headers like Name, Roll, Class, Section exist
                        </p>
                      </div>
                    )}
                  </label>
                </div>

                {/* Column Mapping Form */}
                {parsedHeaders.length > 0 && (
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-100 p-3.5 rounded-xl">
                      <AlertCircle className="h-5 w-5 text-indigo-600" />
                      <p className="text-xs text-indigo-800 leading-relaxed">
                        Match your spreadsheet columns below to school database fields.
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      {Object.keys(columnMapping).map((key) => (
                        <div key={key}>
                          <label className="block text-xs font-semibold text-slate-500 capitalize mb-1.5">
                            {key.replace(/([A-Z])/g, " $1")} Field
                          </label>
                          <select
                            value={columnMapping[key as keyof typeof columnMapping]}
                            onChange={(e) =>
                              setColumnMapping({
                                ...columnMapping,
                                [key]: e.target.value,
                              })
                            }
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs outline-none"
                          >
                            <option value="">-- Don't Import / Set Default --</option>
                            {parsedHeaders.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-4 border-t border-slate-100 flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setShowImportModal(false);
                      setImportFile(null);
                      setParsedHeaders([]);
                      setParsedRows([]);
                    }}
                    className="px-4 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-600 text-sm font-semibold rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!importFile || parsedRows.length === 0}
                    onClick={handleImportSubmit}
                    className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/10"
                  >
                    Run Registry Import ({parsedRows.length} rows)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
