"use client";

import React, { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useApp } from "@/context/AppContext";
import toast from "react-hot-toast";
import {
  Settings as SettingsIcon,
  Calendar,
  Layers,
  Save,
  Plus,
  Trash2,
  Play,
  CheckCircle,
} from "lucide-react";

interface AcademicSession {
  _id: string;
  name: string;
  isActive: boolean;
  startDate: string;
  endDate: string;
}

interface FeeComponent {
  name: string;
  amount: number;
}

interface ClassConfig {
  _id?: string;
  className: string;
  feeComponents: FeeComponent[];
}

export default function Settings() {
  const {
    schoolConfig,
    activeSession,
    sessions,
    refreshConfig,
    refreshSessions,
  } = useApp();

  // Settings tabs
  const [activeTab, setActiveTab] = useState<"school" | "session" | "fees" | "billing">("school");

  // School config state
  const [schoolForm, setSchoolForm] = useState({
    schoolName: "",
    address: "",
    phone: "",
    enablePartialPayments: true,
  });

  // Session form state
  const [newSession, setNewSession] = useState({
    name: "",
    startDate: "",
    endDate: "",
    isActive: false,
  });

  // Class fees state
  const [selectedClass, setSelectedClass] = useState("Class 1");
  const [classFeeComponents, setClassFeeComponents] = useState<FeeComponent[]>([]);
  const [newFeeComponent, setNewFeeComponent] = useState({ name: "", amount: "" });

  // Monthly billing state
  const [billingMonth, setBillingMonth] = useState("");

  useEffect(() => {
    if (schoolConfig) {
      setSchoolForm({
        schoolName: schoolConfig.schoolName,
        address: schoolConfig.address,
        phone: schoolConfig.phone,
        enablePartialPayments: schoolConfig.enablePartialPayments,
      });
    }
  }, [schoolConfig]);

  useEffect(() => {
    fetchClassFees();
  }, [selectedClass, activeSession]);

  // Set default billing month to previous month
  useEffect(() => {
    const d = new Date();
    // Default to last month
    d.setMonth(d.getMonth() - 1);
    const yr = d.getFullYear();
    const mt = String(d.getMonth() + 1).padStart(2, "0");
    setBillingMonth(`${yr}-${mt}`);
  }, []);

  const fetchClassFees = async () => {
    if (!activeSession) return;
    try {
      const res = await fetch(`/api/class-configs?session=${activeSession._id}`);
      const data = await res.json();
      if (data.success) {
        const match = data.configs.find(
          (c: ClassConfig) => c.className.toLowerCase() === selectedClass.toLowerCase()
        );
        if (match) {
          setClassFeeComponents(match.feeComponents);
        } else {
          // Initialize default Tuition Fee if none configured
          setClassFeeComponents([{ name: "Tuition Fee", amount: 1500 }]);
        }
      }
    } catch {
      toast.error("Failed to load class configuration");
    }
  };

  const handleSchoolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/school-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(schoolForm),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("School config updated");
        refreshConfig();
      } else {
        toast.error(data.message || "Failed to update configs");
      }
    } catch {
      toast.error("Error saving configs");
    }
  };

  const handleSessionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newSession),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Academic session created");
        setNewSession({ name: "", startDate: "", endDate: "", isActive: false });
        refreshSessions();
      } else {
        toast.error(data.message || "Failed to create session");
      }
    } catch {
      toast.error("Error creating session");
    }
  };

  const handleActivateSession = async (sessionId: string) => {
    try {
      const res = await fetch("/api/sessions", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: sessionId, isActive: true }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Session activated!");
        refreshSessions();
      }
    } catch {
      toast.error("Error activating session");
    }
  };

  const addFeeComponent = () => {
    const amt = Number(newFeeComponent.amount);
    if (!newFeeComponent.name || isNaN(amt) || amt <= 0) {
      toast.error("Please enter a valid component name and positive amount");
      return;
    }
    setClassFeeComponents([...classFeeComponents, { name: newFeeComponent.name, amount: amt }]);
    setNewFeeComponent({ name: "", amount: "" });
  };

  const removeFeeComponent = (idx: number) => {
    const list = [...classFeeComponents];
    list.splice(idx, 1);
    setClassFeeComponents(list);
  };

  const saveClassFees = async () => {
    if (!activeSession) return;
    try {
      const res = await fetch("/api/class-configs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          className: selectedClass,
          session: activeSession._id,
          feeComponents: classFeeComponents,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(`Fee structure saved for ${selectedClass}!`);
        fetchClassFees();
      } else {
        toast.error("Failed to save class fee structure");
      }
    } catch {
      toast.error("Error saving class configs");
    }
  };

  const triggerMonthlyBilling = async () => {
    if (!activeSession || !billingMonth) return;
    try {
      toast.loading("Generating invoices, please wait...", { id: "billing-toast" });
      const res = await fetch("/api/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ month: billingMonth, sessionId: activeSession._id }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success(
          `Fee billing processed! Generated: ${data.generatedCount} invoices. Skipped: ${data.skippedCount}`,
          { id: "billing-toast" }
        );
      } else {
        toast.error(data.message || "Billing trigger failed", { id: "billing-toast" });
      }
    } catch {
      toast.error("Billing trigger connection error", { id: "billing-toast" });
    }
  };

  return (
    <DashboardLayout>
      <div className="flex flex-col lg:flex-row gap-6">
        {/* Left Side: Local Setting Nav */}
        <div className="w-full lg:w-64 bg-white border border-slate-200 p-4 rounded-2xl shadow-sm h-fit space-y-1">
          {[
            { id: "school", name: "School Profile", icon: SettingsIcon },
            { id: "session", name: "Academic Sessions", icon: Calendar },
            { id: "fees", name: "Class Fees Config", icon: Layers },
            { id: "billing", name: "Generate Billings", icon: Play },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-xs font-semibold transition-all ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 border-indigo-100"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-4.5 w-4.5" />
                {tab.name}
              </button>
            );
          })}
        </div>

        {/* Right Side: Tab Contents */}
        <div className="flex-1 bg-white border border-slate-200 rounded-2xl shadow-sm p-6">
          {/* Tab 1: School Profile */}
          {activeTab === "school" && (
            <form onSubmit={handleSchoolSubmit} className="space-y-6">
              <h3 className="font-bold text-slate-800 text-sm border-b pb-4">School Metadata</h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                    School Name
                  </label>
                  <input
                    type="text"
                    required
                    value={schoolForm.schoolName}
                    onChange={(e) => setSchoolForm({ ...schoolForm, schoolName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-500 mb-1.5">Phone</label>
                  <input
                    type="text"
                    required
                    value={schoolForm.phone}
                    onChange={(e) => setSchoolForm({ ...schoolForm, phone: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-500 mb-1.5">Address</label>
                <input
                  type="text"
                  required
                  value={schoolForm.address}
                  onChange={(e) => setSchoolForm({ ...schoolForm, address: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                />
              </div>

              {/* Partial Payment Toggle */}
              <div className="bg-slate-50 p-4 border rounded-xl flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-slate-700 text-sm">Partial Fee Payments</h4>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Toggle whether counter operatives can collect partial billing amounts
                  </p>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={schoolForm.enablePartialPayments}
                    onChange={(e) =>
                      setSchoolForm({ ...schoolForm, enablePartialPayments: e.target.checked })
                    }
                    className="accent-indigo-600 h-5 w-5"
                  />
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/10 transition-colors"
                >
                  <Save className="h-4 w-4" /> Save Settings
                </button>
              </div>
            </form>
          )}

          {/* Tab 2: Sessions */}
          {activeTab === "session" && (
            <div className="space-y-8">
              {/* Form */}
              <form onSubmit={handleSessionSubmit} className="space-y-4">
                <h3 className="font-bold text-slate-800 text-sm border-b pb-4">
                  Add Academic Session
                </h3>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Session Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. 2026-27"
                      value={newSession.name}
                      onChange={(e) => setNewSession({ ...newSession, name: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      Start Date
                    </label>
                    <input
                      type="date"
                      required
                      value={newSession.startDate}
                      onChange={(e) => setNewSession({ ...newSession, startDate: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                      End Date
                    </label>
                    <input
                      type="date"
                      required
                      value={newSession.endDate}
                      onChange={(e) => setNewSession({ ...newSession, endDate: e.target.value })}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/10 transition-colors"
                  >
                    <Plus className="h-4 w-4" /> Create Session
                  </button>
                </div>
              </form>

              {/* List */}
              <div className="space-y-4 border-t pt-6">
                <h3 className="font-bold text-slate-800 text-sm">Academic Sessions Registry</h3>
                <div className="divide-y divide-slate-100 border border-slate-100 rounded-2xl overflow-hidden">
                  {sessions.map((sess) => (
                    <div key={sess._id} className="p-4 flex justify-between items-center text-sm">
                      <div>
                        <p className="font-bold text-slate-800">{sess.name}</p>
                        <p className="text-xs text-slate-400">
                          {new Date(sess.startDate).toLocaleDateString("en-IN")} –{" "}
                          {new Date(sess.endDate).toLocaleDateString("en-IN")}
                        </p>
                      </div>
                      <div>
                        {sess.isActive ? (
                          <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1 rounded-full border border-emerald-100 flex items-center gap-1">
                            <CheckCircle className="h-3.5 w-3.5" /> Active Session
                          </span>
                        ) : (
                          <button
                            onClick={() => handleActivateSession(sess._id)}
                            className="px-3 py-1.5 bg-slate-100 hover:bg-indigo-50 text-slate-600 hover:text-indigo-600 text-xs font-semibold rounded-lg transition-colors"
                          >
                            Activate Session
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Class Fees Configuration */}
          {activeTab === "fees" && (
            <div className="space-y-6">
              <h3 className="font-bold text-slate-800 text-sm border-b pb-4">
                Class-wise Fee Components
              </h3>

              <div className="flex gap-4 items-center">
                <label className="text-xs font-semibold text-slate-500">Select Class:</label>
                <select
                  value={selectedClass}
                  onChange={(e) => setSelectedClass(e.target.value)}
                  className="bg-slate-50 border border-slate-200 text-slate-700 text-xs font-bold px-3 py-2 rounded-xl outline-none"
                >
                  {Array.from({ length: 12 }, (_, i) => `Class ${i + 1}`).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {/* Dynamic Fee Builders list */}
              <div className="border border-slate-100 rounded-2xl overflow-hidden divide-y divide-slate-100">
                {classFeeComponents.map((comp, idx) => (
                  <div key={idx} className="p-4 flex justify-between items-center text-sm">
                    <span className="font-semibold text-slate-700">{comp.name}</span>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1">
                        <span className="text-slate-400 font-bold text-xs">₹</span>
                        <input
                          type="number"
                          value={comp.amount === 0 ? "" : comp.amount}
                          onChange={(e) => {
                            const updated = [...classFeeComponents];
                            updated[idx].amount = Number(e.target.value) || 0;
                            setClassFeeComponents(updated);
                          }}
                          className="w-20 bg-transparent text-slate-800 font-bold text-xs outline-none"
                        />
                      </div>
                      <button
                        onClick={() => removeFeeComponent(idx)}
                        className="p-1 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded transition-colors"
                        title="Remove Fee Component"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                ))}

                {/* Add new component builder */}
                <div className="p-4 bg-slate-50/50 flex flex-col md:flex-row gap-3 items-end">
                  <div className="flex-1">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Component Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Library Fee"
                      value={newFeeComponent.name}
                      onChange={(e) => setNewFeeComponent({ ...newFeeComponent, name: e.target.value })}
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs outline-none focus:border-indigo-500"
                    />
                  </div>
                  <div className="w-32">
                    <label className="block text-[10px] font-semibold text-slate-500 mb-1">
                      Amount (₹)
                    </label>
                    <input
                      type="number"
                      placeholder="0"
                      value={newFeeComponent.amount}
                      onChange={(e) =>
                        setNewFeeComponent({ ...newFeeComponent, amount: e.target.value })
                      }
                      className="w-full bg-white border border-slate-200 rounded-lg px-3 py-2 text-xs outline-none focus:border-indigo-500 font-bold"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={addFeeComponent}
                    className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold rounded-lg shadow"
                  >
                    Add Component
                  </button>
                </div>
              </div>

              <div className="flex justify-end border-t pt-4">
                <button
                  type="button"
                  onClick={saveClassFees}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/10 transition-colors"
                >
                  <Save className="h-4 w-4" /> Save Fee Configuration
                </button>
              </div>
            </div>
          )}

          {/* Tab 4: Trigger Billings */}
          {activeTab === "billing" && (
            <div className="space-y-6">
              <h3 className="font-bold text-slate-800 text-sm border-b pb-4">
                Generate Monthly Fee Billings
              </h3>

              <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-6 space-y-4">
                <p className="text-xs text-indigo-900 leading-relaxed font-semibold">
                  Billing invoice generation triggers tuition and dynamic class fee charges for all active student accounts. It runs validation checks to ensure no duplicate billing is performed.
                </p>

                <div className="flex items-center gap-3">
                  <label className="text-xs font-semibold text-indigo-950">Target billing month:</label>
                  <input
                    type="month"
                    value={billingMonth}
                    onChange={(e) => setBillingMonth(e.target.value)}
                    className="bg-white border border-indigo-200 text-indigo-900 text-xs font-bold px-3 py-2 rounded-xl outline-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  onClick={triggerMonthlyBilling}
                  disabled={!billingMonth}
                  className="flex items-center gap-1.5 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/10 transition-colors"
                >
                  <Play className="h-4 w-4" /> Trigger Invoice Billings
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
