"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { useRouter, usePathname } from "next/navigation";

interface User {
  username: string;
  role: string;
}

interface SchoolConfig {
  schoolName: string;
  address: string;
  phone: string;
  enablePartialPayments: boolean;
}

interface AcademicSession {
  _id: string;
  name: string;
  isActive: boolean;
  startDate: string;
  endDate: string;
}

interface AppContextType {
  user: User | null;
  loading: boolean;
  schoolConfig: SchoolConfig | null;
  activeSession: AcademicSession | null;
  sessions: AcademicSession[];
  refreshConfig: () => Promise<void>;
  refreshSessions: () => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [schoolConfig, setSchoolConfig] = useState<SchoolConfig | null>(null);
  const [activeSession, setActiveSession] = useState<AcademicSession | null>(null);
  const [sessions, setSessions] = useState<AcademicSession[]>([]);
  const router = useRouter();
  const pathname = usePathname();

  const checkAuth = async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const data = await res.json();
        setUser(data.user);
      } else {
        setUser(null);
        if (pathname !== "/login") {
          router.push("/login");
        }
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const refreshConfig = async () => {
    try {
      const res = await fetch("/api/school-config");
      const data = await res.json();
      if (data.success) {
        setSchoolConfig(data.config);
      }
    } catch (e) {
      console.error("Failed to load school config:", e);
    }
  };

  const refreshSessions = async () => {
    try {
      const res = await fetch("/api/sessions");
      const data = await res.json();
      if (data.success) {
        setSessions(data.sessions);
        const active = data.sessions.find((s: AcademicSession) => s.isActive);
        setActiveSession(active || null);
      }
    } catch (e) {
      console.error("Failed to load sessions:", e);
    }
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    router.push("/login");
  };

  useEffect(() => {
    checkAuth();
    refreshConfig();
    refreshSessions();
  }, [pathname]);

  return (
    <AppContext.Provider
      value={{
        user,
        loading,
        schoolConfig,
        activeSession,
        sessions,
        refreshConfig,
        refreshSessions,
        logout,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (context === undefined) {
    throw new Error("useApp must be used within an AppProvider");
  }
  return context;
}
