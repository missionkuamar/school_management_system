"use client";

import React, { useEffect, useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import toast from "react-hot-toast";
import {
  IndianRupee,
  Users,
  AlertTriangle,
  Calendar,
  CreditCard,
  UserPlus,
  Settings as SettingsIcon,
  Clock,
  ArrowUpRight,
} from "lucide-react";

interface DashboardStats {
  todayCollection: number;
  monthCollection: number;
  outstandingDues: number;
  activeStudentsCount: number;
  defaultersCount: number;
  feesGeneratedThisMonth: number;
  recentPayments: Array<{
    _id: string;
    receiptNumber: string;
    studentName: string;
    rollNumber: string;
    class: string;
    amountPaid: number;
    paymentMode: string;
    paymentDate: string;
  }>;
}

export default function Home() {
  const { activeSession } = useApp();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchDashboardStats = async () => {
    if (!activeSession) return;
    try {
      const res = await fetch(`/api/reports?type=dashboard&session=${activeSession._id}`);
      const data = await res.json();
      if (data.success) {
        setStats(data.data);
      }
    } catch {
      toast.error("Failed to load dashboard metrics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardStats();
  }, [activeSession]);

  const cards = [
    {
      title: "Today's Collection",
      value: `₹${stats?.todayCollection || 0}`,
      icon: IndianRupee,
      color: "bg-emerald-50 text-emerald-600 border-emerald-100",
    },
    {
      title: "This Month's Collection",
      value: `₹${stats?.monthCollection || 0}`,
      icon: IndianRupee,
      color: "bg-indigo-50 text-indigo-600 border-indigo-100",
    },
    {
      title: "Outstanding Amount",
      value: `₹${stats?.outstandingDues || 0}`,
      icon: Clock,
      color: "bg-amber-50 text-amber-600 border-amber-100",
    },
    {
      title: "Active Students",
      value: stats?.activeStudentsCount || 0,
      icon: Users,
      color: "bg-blue-50 text-blue-600 border-blue-100",
    },
    {
      title: "Critical Defaulters (3+ Months)",
      value: stats?.defaultersCount || 0,
      icon: AlertTriangle,
      color: stats?.defaultersCount && stats.defaultersCount > 0
        ? "bg-rose-50 text-rose-600 border-rose-200"
        : "bg-slate-50 text-slate-400 border-slate-100",
    },
  ];

  return (
    <DashboardLayout>
      {loading ? (
        <div className="flex items-center justify-center min-h-[300px]">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-indigo-600"></div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Main Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
            {cards.map((card, idx) => {
              const Icon = card.icon;
              return (
                <div
                  key={idx}
                  className={`bg-white border rounded-2xl p-6 shadow-sm flex flex-col justify-between transition-all hover:shadow-md ${card.color}`}
                >
                  <div className="flex justify-between items-start">
                    <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                      {card.title}
                    </span>
                    <div className={`p-2 rounded-xl bg-white/80 border shadow-sm`}>
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                  <div className="mt-4">
                    <h3 className="text-2xl font-bold text-slate-800">{card.value}</h3>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Quick Actions Panel */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <h3 className="text-md font-bold text-slate-800 mb-4">Quick Counter Actions</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Link
                href="/collect"
                className="flex items-center gap-3 p-4 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-100 rounded-xl transition-all group"
              >
                <div className="bg-indigo-600 text-white p-3 rounded-xl group-hover:scale-105 transition-transform">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-700 text-sm">Collect Fees</h4>
                  <p className="text-xs text-slate-400">Search student & pay</p>
                </div>
              </Link>

              <Link
                href="/students"
                className="flex items-center gap-3 p-4 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-100 rounded-xl transition-all group"
              >
                <div className="bg-indigo-600 text-white p-3 rounded-xl group-hover:scale-105 transition-transform">
                  <UserPlus className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-700 text-sm">New Admission</h4>
                  <p className="text-xs text-slate-400">Register new student</p>
                </div>
              </Link>

              <Link
                href="/settings"
                className="flex items-center gap-3 p-4 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-100 rounded-xl transition-all group"
              >
                <div className="bg-indigo-600 text-white p-3 rounded-xl group-hover:scale-105 transition-transform">
                  <SettingsIcon className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-700 text-sm">Setup Fees</h4>
                  <p className="text-xs text-slate-400">Configure class rates</p>
                </div>
              </Link>

              <Link
                href="/reports"
                className="flex items-center gap-3 p-4 bg-slate-50 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-100 rounded-xl transition-all group"
              >
                <div className="bg-indigo-600 text-white p-3 rounded-xl group-hover:scale-105 transition-transform">
                  <Calendar className="h-5 w-5" />
                </div>
                <div>
                  <h4 className="font-semibold text-slate-700 text-sm">Reports Ledger</h4>
                  <p className="text-xs text-slate-400">Export transaction history</p>
                </div>
              </Link>
            </div>
          </div>

          {/* Recent Payments Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm lg:col-span-2">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-md font-bold text-slate-800">Recent Collections</h3>
                <Link
                  href="/reports"
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                >
                  View All <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>

              {stats?.recentPayments && stats.recentPayments.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] font-bold tracking-wider">
                        <th className="pb-3">Receipt</th>
                        <th className="pb-3">Student Name</th>
                        <th className="pb-3 text-center">Class</th>
                        <th className="pb-3 text-center">Mode</th>
                        <th className="pb-3 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-50">
                      {stats.recentPayments.map((p) => (
                        <tr key={p._id} className="hover:bg-slate-50/50">
                          <td className="py-3 font-semibold text-indigo-600">{p.receiptNumber}</td>
                          <td className="py-3 font-medium text-slate-700">{p.studentName}</td>
                          <td className="py-3 text-center text-slate-500">{p.class}</td>
                          <td className="py-3 text-center">
                            <span className="inline-block bg-slate-100 text-slate-600 text-[10px] font-bold px-2 py-0.5 rounded-full">
                              {p.paymentMode}
                            </span>
                          </td>
                          <td className="py-3 text-right font-bold text-slate-800">₹{p.amountPaid}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400 text-sm">
                  No payment collections logged today.
                </div>
              )}
            </div>

            {/* Billing Trigger Info Card */}
            <div className="bg-indigo-900 text-indigo-100 border border-indigo-950 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-lg font-bold text-white mb-2">Monthly Fee Billing</h3>
                <p className="text-sm text-indigo-200 leading-relaxed">
                  Fee invoices for May will pile up and be automatically or manually triggered on the 1st of June.
                </p>
                <div className="mt-4 bg-indigo-950/40 p-4 rounded-xl border border-indigo-800/30">
                  <p className="text-xs text-indigo-300">Active Session Status</p>
                  <p className="font-semibold text-white mt-1">
                    {activeSession ? activeSession.name : "None Activated"}
                  </p>
                </div>
              </div>
              <div className="mt-6">
                <Link
                  href="/settings"
                  className="w-full inline-block bg-white text-indigo-900 font-semibold rounded-xl text-center py-3 hover:bg-indigo-50 transition-colors shadow-lg shadow-black/10"
                >
                  Configure Class Fees
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
