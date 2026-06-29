"use client";

import React, { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useApp } from "@/context/AppContext";
import toast from "react-hot-toast";
import * as XLSX from "xlsx";
import {
  FileSpreadsheet,
  Printer,
  Calendar,
  Layers,
  Truck,
  AlertTriangle,
  History,
  TrendingUp,
} from "lucide-react";

interface AuditLog {
  _id: string;
  action: string;
  timestamp: string;
  operator: string;
  details: string;
}

export default function Reports() {
  const { activeSession } = useApp();
  const [activeTab, setActiveTab] = useState<"daily" | "class" | "transport" | "defaulters" | "audit">("daily");
  const [reportsData, setReportsData] = useState<any>(null);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchReportsData = async () => {
    if (!activeSession) return;
    setLoading(true);
    try {
      // 1. Fetch reports analytics
      const repRes = await fetch(`/api/reports?type=reports&session=${activeSession._id}`);
      const repData = await repRes.json();
      if (repData.success) {
        setReportsData(repData.data);
      }

      // 2. Fetch audit logs
      const auditRes = await fetch("/api/audit-logs");
      const auditData = await auditRes.json();
      if (auditData.success) {
        setAuditLogs(auditData.logs);
      }
    } catch {
      toast.error("Failed to load reporting database");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReportsData();
  }, [activeSession]);

  const exportToExcel = (data: any[], filename: string) => {
    if (!data || data.length === 0) {
      toast.error("No data available to export");
      return;
    }
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Report");
    XLSX.writeFile(wb, `${filename}.xlsx`);
    toast.success("Excel sheet downloaded!");
  };

  const tabs = [
    { id: "daily", name: "Daily Collection", icon: Calendar },
    { id: "class", name: "Class-wise Collection", icon: Layers },
    { id: "transport", name: "Transport Dues", icon: Truck },
    { id: "defaulters", name: "Defaulters list", icon: AlertTriangle },
    { id: "audit", name: "System Audit Logs", icon: History },
  ];

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Navigation Tabs */}
        <div className="flex bg-white border border-slate-200 p-1.5 rounded-2xl shadow-sm gap-1 no-print overflow-x-auto">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.name}
              </button>
            );
          })}
        </div>

        {/* Content Box */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center min-h-[300px]">
              <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-indigo-600"></div>
            </div>
          ) : (
            <div className="p-6">
              {/* Daily Collection Tab */}
              {activeTab === "daily" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b pb-4">
                    <h3 className="font-bold text-slate-800 text-sm">Daily Fees Collections</h3>
                    <button
                      onClick={() =>
                        exportToExcel(reportsData?.dailyCollection || [], "Daily_Collections_Report")
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-lg"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                      Export Excel
                    </button>
                  </div>

                  {reportsData?.dailyCollection && reportsData.dailyCollection.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] font-bold tracking-wider">
                            <th className="pb-3">Collection Date</th>
                            <th className="pb-3 text-center">Receipts Processed</th>
                            <th className="pb-3 text-right">Late Fine Charge</th>
                            <th className="pb-3 text-right">Fees Amount</th>
                            <th className="pb-3 text-right">Daily Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {reportsData.dailyCollection.map((row: any) => (
                            <tr key={row._id} className="hover:bg-slate-50/50">
                              <td className="py-3 font-semibold text-slate-700">{row._id}</td>
                              <td className="py-3 text-center font-medium text-slate-600">
                                {row.count} payments
                              </td>
                              <td className="py-3 text-right text-rose-500 font-medium">
                                +₹{row.fines}
                              </td>
                              <td className="py-3 text-right font-medium text-slate-600">
                                ₹{row.amount}
                              </td>
                              <td className="py-3 text-right font-bold text-slate-800">
                                ₹{row.amount + row.fines}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      No collections logged in the past 30 days.
                    </div>
                  )}
                </div>
              )}

              {/* Class-wise Collection Tab */}
              {activeTab === "class" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b pb-4">
                    <h3 className="font-bold text-slate-800 text-sm">Class-wise Ledger Collections</h3>
                    <button
                      onClick={() =>
                        exportToExcel(reportsData?.classCollection || [], "Class_Collections_Report")
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-lg"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                      Export Excel
                    </button>
                  </div>

                  {reportsData?.classCollection && reportsData.classCollection.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] font-bold tracking-wider">
                            <th className="pb-3">Class Name</th>
                            <th className="pb-3 text-center">Receipts Count</th>
                            <th className="pb-3 text-right">Late Fines</th>
                            <th className="pb-3 text-right">Tuition / Base Amount</th>
                            <th className="pb-3 text-right">Class Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {reportsData.classCollection.map((row: any) => (
                            <tr key={row._id} className="hover:bg-slate-50/50">
                              <td className="py-3 font-semibold text-slate-800">{row._id}</td>
                              <td className="py-3 text-center font-medium text-slate-600">
                                {row.count} payments
                              </td>
                              <td className="py-3 text-right text-rose-500 font-semibold">
                                ₹{row.fines}
                              </td>
                              <td className="py-3 text-right font-medium text-slate-600">
                                ₹{row.amount}
                              </td>
                              <td className="py-3 text-right font-bold text-indigo-600">
                                ₹{row.amount + row.fines}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      No transactions recorded under class records yet.
                    </div>
                  )}
                </div>
              )}

              {/* Transport Collection Tab */}
              {activeTab === "transport" && (
                <div className="space-y-6">
                  <div className="border-b pb-4">
                    <h3 className="font-bold text-slate-800 text-sm">Transport Fee Registry</h3>
                  </div>

                  <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="bg-indigo-600 text-white p-3 rounded-xl">
                        <Truck className="h-6 w-6" />
                      </div>
                      <div>
                        <h4 className="font-bold text-slate-800 text-sm">Transport Collection Summary</h4>
                        <p className="text-xs text-slate-500">
                          Sum of transport fees collected from active session invoices.
                        </p>
                      </div>
                    </div>
                    <div>
                      <h3 className="text-2xl font-black text-indigo-700">
                        ₹{reportsData?.transportCollected || 0}
                      </h3>
                    </div>
                  </div>
                </div>
              )}

              {/* Defaulters list Tab */}
              {activeTab === "defaulters" && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center border-b pb-4">
                    <h3 className="font-bold text-slate-800 text-sm">Defaulters List (3+ Months Outstanding)</h3>
                    <button
                      onClick={() =>
                        exportToExcel(
                          reportsData?.defaulterList?.map((d: any) => ({
                            Name: d.name,
                            RollNumber: d.rollNumber,
                            Class: `${d.class}-${d.section}`,
                            MonthsOutstanding: d.monthsDue.join(", "),
                            OutstandingBalance: d.totalDue,
                          })) || [],
                          "Defaulters_Registry"
                        )
                      }
                      className="flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 hover:bg-slate-50 text-slate-600 text-xs font-semibold rounded-lg"
                    >
                      <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
                      Export Excel
                    </button>
                  </div>

                  {reportsData?.defaulterList && reportsData.defaulterList.length > 0 ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] font-bold tracking-wider">
                            <th className="pb-3">Student Name</th>
                            <th className="pb-3">Roll No</th>
                            <th className="pb-3 text-center">Class / Section</th>
                            <th className="pb-3">Unpaid Bill Months</th>
                            <th className="pb-3 text-right">Outstanding Dues</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50">
                          {reportsData.defaulterList.map((row: any) => (
                            <tr key={row._id} className="hover:bg-slate-50/50">
                              <td className="py-3 font-bold text-slate-800">{row.name}</td>
                              <td className="py-3 text-slate-600 font-semibold">{row.rollNumber}</td>
                              <td className="py-3 text-center text-slate-500">
                                {row.class} - {row.section}
                              </td>
                              <td className="py-3 text-slate-500 font-medium">
                                <div className="flex flex-wrap gap-1">
                                  {row.monthsDue.map((month: string) => (
                                    <span
                                      key={month}
                                      className="bg-rose-50 text-rose-600 border border-rose-100 text-[9px] font-bold px-1.5 py-0.5 rounded"
                                    >
                                      {new Date(month + "-02").toLocaleDateString("en-IN", {
                                        month: "short",
                                      })}
                                    </span>
                                  ))}
                                </div>
                              </td>
                              <td className="py-3 text-right font-black text-rose-600">
                                ₹{row.totalDue}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      No students have 3 or more unpaid invoices. Keep it up!
                    </div>
                  )}
                </div>
              )}

              {/* System Audit Logs Tab */}
              {activeTab === "audit" && (
                <div className="space-y-4">
                  <div className="border-b pb-4">
                    <h3 className="font-bold text-slate-800 text-sm">System Audit Logging Trails</h3>
                  </div>

                  {auditLogs.length > 0 ? (
                    <div className="space-y-3">
                      {auditLogs.map((log) => (
                        <div
                          key={log._id}
                          className="border border-slate-100 rounded-xl p-4 text-xs space-y-1 hover:bg-slate-50/30 transition-colors"
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-indigo-600 uppercase text-[10px] tracking-wider">
                              {log.action}
                            </span>
                            <span className="text-slate-400">
                              {new Date(log.timestamp).toLocaleString("en-IN")}
                            </span>
                          </div>
                          <p className="text-slate-700 font-medium">{log.details}</p>
                          <p className="text-[10px] text-slate-400">
                            Operator: <strong className="text-slate-500 capitalize">{log.operator}</strong>
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-slate-400 text-xs">
                      No system events logged.
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
