"use client";

import React, { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useApp } from "@/context/AppContext";
import toast from "react-hot-toast";
import { TrendingUp, Award, RefreshCw, ChevronRight, Users, CheckSquare } from "lucide-react";

interface Student {
  _id: string;
  name: string;
  rollNumber: string;
  class: string;
  section: string;
}

export default function Promotions() {
  const { activeSession, sessions } = useApp();
  const [targetSessionId, setTargetSessionId] = useState("");
  const [fromClass, setFromClass] = useState("");
  const [toClass, setToClass] = useState("");

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(false);

  // Track promotions state: studentId -> action type
  const [promotionsMap, setPromotionsMap] = useState<Record<string, "promote" | "fail" | "left" | "passed_out">>({});

  // Auto fill destination class name
  useEffect(() => {
    if (fromClass) {
      const match = fromClass.match(/\d+/);
      if (match) {
        const nextNum = parseInt(match[0]) + 1;
        if (nextNum <= 12) {
          setToClass(`Class ${nextNum}`);
        } else {
          setToClass("Passed Out");
        }
      }
    }
  }, [fromClass]);

  const loadStudents = async () => {
    if (!activeSession || !fromClass) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/students?session=${activeSession._id}&class=${fromClass}&status=Active`);
      const data = await res.json();
      if (data.success) {
        setStudents(data.students);
        // Initialize all actions to 'promote' by default
        const initialMap: Record<string, "promote" | "fail" | "left" | "passed_out"> = {};
        data.students.forEach((s: Student) => {
          initialMap[s._id] = "promote";
        });
        setPromotionsMap(initialMap);
      }
    } catch {
      toast.error("Failed to load class list");
    } finally {
      setLoading(false);
    }
  };

  const handleActionChange = (studentId: string, action: "promote" | "fail" | "left" | "passed_out") => {
    setPromotionsMap((prev) => ({
      ...prev,
      [studentId]: action,
    }));
  };

  const handleBulkSetAction = (action: "promote" | "fail" | "left" | "passed_out") => {
    const updatedMap = { ...promotionsMap };
    students.forEach((s) => {
      updatedMap[s._id] = action;
    });
    setPromotionsMap(updatedMap);
  };

  const handlePromotionSubmit = async () => {
    if (!activeSession || !targetSessionId || !fromClass || students.length === 0) {
      toast.error("Please fill all details and load students first");
      return;
    }

    if (activeSession._id === targetSessionId) {
      toast.error("Source and target sessions must be different");
      return;
    }

    const payload = {
      promotions: Object.entries(promotionsMap).map(([studentId, action]) => ({
        studentId,
        action,
        toClass: action === "promote" ? toClass : undefined,
      })),
      fromSessionId: activeSession._id,
      toSessionId: targetSessionId,
    };

    setLoading(true);
    try {
      const res = await fetch("/api/students/promote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        toast.success(
          `Bulk Promotion Completed! Promoted: ${data.promotedCount}, Retained: ${data.retainedCount}, Left: ${data.leftCount}, Passed Out: ${data.passedOutCount}`
        );
        setStudents([]);
        setPromotionsMap({});
      } else {
        toast.error(data.message || "Failed to process promotions");
      }
    } catch {
      toast.error("Connection error running promotions");
    } finally {
      setLoading(false);
    }
  };

  const nextSessions = sessions.filter((s) => s._id !== activeSession?._id);

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Promotion configuration card */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
          <h3 className="font-bold text-slate-800 text-sm mb-4">Select Promotion Criteria</h3>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            {/* From Session (Read-only Active) */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                Current Session (From)
              </label>
              <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-600">
                {activeSession ? activeSession.name : "None Activated"}
              </div>
            </div>

            {/* To Session */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">
                Next Academic Session (To)
              </label>
              <select
                value={targetSessionId}
                onChange={(e) => setTargetSessionId(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:border-indigo-500"
              >
                <option value="">Select Target Session</option>
                {nextSessions.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Class selection */}
            <div>
              <label className="block text-xs font-semibold text-slate-500 mb-1.5">Class</label>
              <select
                value={fromClass}
                onChange={(e) => setFromClass(e.target.value)}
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

            {/* Load Button */}
            <button
              onClick={loadStudents}
              disabled={!fromClass || !targetSessionId}
              className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-100 disabled:text-slate-400 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/10 transition-all flex items-center justify-center gap-2"
            >
              <RefreshCw className="h-4 w-4" /> Load Student List
            </button>
          </div>
        </div>

        {/* Promotions details container */}
        {students.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            {/* Header controls */}
            <div className="bg-slate-50/50 p-6 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Users className="h-5 w-5 text-indigo-600" />
                <span className="font-bold text-slate-700 text-sm">
                  {students.length} students loaded from {fromClass}
                </span>
                <ChevronRight className="h-4 w-4 text-slate-400" />
                <span className="font-bold text-indigo-600 text-sm">
                  Target Class: {toClass}
                </span>
              </div>

              {/* Bulk operations */}
              <div className="flex gap-2">
                <button
                  onClick={() => handleBulkSetAction("promote")}
                  className="px-3 py-1.5 border border-slate-200 hover:bg-white bg-slate-50 text-slate-600 text-xs font-semibold rounded-lg"
                >
                  Set all: Promote
                </button>
                <button
                  onClick={() => handleBulkSetAction("fail")}
                  className="px-3 py-1.5 border border-slate-200 hover:bg-white bg-slate-50 text-slate-600 text-xs font-semibold rounded-lg"
                >
                  Set all: Retain
                </button>
              </div>
            </div>

            {/* List */}
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-slate-400 uppercase text-[10px] font-bold tracking-wider">
                    <th className="px-6 py-4">Roll No</th>
                    <th className="px-6 py-4">Student Name</th>
                    <th className="px-6 py-4 text-center">Destination Status / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((student) => {
                    const activeAction = promotionsMap[student._id] || "promote";
                    return (
                      <tr key={student._id} className="hover:bg-slate-50/30">
                        <td className="px-6 py-4 font-semibold text-slate-600">
                          {student.rollNumber}
                        </td>
                        <td className="px-6 py-4 font-bold text-slate-800">{student.name}</td>
                        <td className="px-6 py-4">
                          <div className="flex items-center justify-center gap-2">
                            {[
                              { label: `Promote to ${toClass}`, value: "promote" },
                              { label: "Fail/Retain", value: "fail" },
                              { label: "Left School", value: "left" },
                              { label: "Graduated/Passed Out", value: "passed_out" },
                            ].map((opt) => (
                              <button
                                key={opt.value}
                                onClick={() => handleActionChange(student._id, opt.value as any)}
                                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-all ${
                                  activeAction === opt.value
                                    ? "bg-indigo-50 border-indigo-200 text-indigo-700 shadow-sm"
                                    : "border-slate-150 hover:bg-slate-50 text-slate-600"
                                }`}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Bottom promotion trigger */}
            <div className="p-6 border-t border-slate-100 flex justify-end bg-slate-50/30">
              <button
                onClick={handlePromotionSubmit}
                disabled={loading}
                className="px-6 py-3 bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold rounded-xl shadow-lg shadow-indigo-600/10 flex items-center gap-2"
              >
                <Award className="h-5 w-5" /> Execute Bulk Promotions
              </button>
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
