"use client";
import { useEffect, useState } from "react";
import { useRouter, usePathname } from "next/navigation";
import { useAuthStore } from "@/store/authStore";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { tokenStorage } from "@/services/api";
import { LoadingSpinner } from "@/components/ui";

const ROLE_ALLOWED_PATHS: Record<string, string[]> = {
     SUPER_ADMIN: [
    "/dashboard",
    "/dashboard/clinics",
    "/dashboard/users",
    "/dashboard/reports",
    "/dashboard/settings",
    "/dashboard/doctors",
  ],
  CLINIC_ADMIN: [
    "/dashboard",
    "/dashboard/patients",
    "/dashboard/appointments",
    "/dashboard/treatments",
    "/dashboard/billing",
    "/dashboard/reports",
    "/dashboard/settings",
    "/dashboard/users",
  ],
  DOCTOR: [
    "/dashboard",
    "/dashboard/patients",
    "/dashboard/appointments",
    "/dashboard/treatments",
    "/dashboard/billing",
    "/dashboard/reports",
    "/dashboard/settings",
    "/dashboard/users",
  ],
  ASSISTANT: [
    "/dashboard",
    "/dashboard/patients",
    "/dashboard/appointments",
    "/dashboard/billing",
    "/dashboard/settings",
  ],
  NURSE: [
    "/dashboard",
    "/dashboard/patients",
    "/dashboard/appointments",
    "/dashboard/billing",
    "/dashboard/settings",
  ],
  PATIENT: [
    "/dashboard/patient-home",
    "/dashboard/settings",
  ],
};

const ROLE_HOME: Record<string, string> = {
  SUPER_ADMIN: "/dashboard",
  CLINIC_ADMIN: "/dashboard",
  DOCTOR: "/dashboard",
  ASSISTANT: "/dashboard",
  NURSE: "/dashboard",
  PATIENT: "/dashboard/patient-home",
};



export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, fetchMe, user, selectedClinicId } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = tokenStorage.getAccess();
    if (!token) {
      router.replace("/auth/login");
      return;
    }
    if (!isAuthenticated) {
      fetchMe().finally(() => setChecking(false));
    } else {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (checking || !user) return;
    const role = user.role;
    const allowed = ROLE_ALLOWED_PATHS[role] || [];
    const home = ROLE_HOME[role] || "/dashboard";
    const isAllowed = allowed.some(
      (p) => pathname === p || pathname.startsWith(p + "/")
    );
    if (!isAllowed) router.replace(home);
  }, [user, pathname, checking]);

  if (checking) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <LoadingSpinner />
      </div>
    );
  }

  if (user?.role === "PATIENT") {
    return (
      <div className="flex h-screen bg-background overflow-hidden">
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          <Topbar />
          <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}