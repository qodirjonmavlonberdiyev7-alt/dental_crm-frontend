"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, Users, Calendar, Stethoscope,
  CreditCard, BarChart3, Settings,
  ChevronLeft, ChevronRight, UserCog, Building2 
} from "lucide-react";
import { cn } from "@/utils";
import { UZ } from "@/utils/constants";
import { useUIStore } from "@/store/uiStore";
import { useAuthStore } from "@/store/authStore";
import { Logo, ToothIcon } from "@/components/shared/Logo";

const NAV_BY_ROLE: Record<string, { href: string; icon: any; label: string }[]> = {
  SUPER_ADMIN: [
    { href: "/dashboard", icon: LayoutDashboard, label: UZ.dashboard },
    { href: "/dashboard/clinics", icon: Building2, label: "Klinikalar" },
    { href: "/dashboard/users", icon: UserCog, label: "Xodimlar" },
    { href: "/dashboard/reports", icon: BarChart3, label: UZ.reports },
    { href: "/dashboard/settings", icon: Settings, label: UZ.settings },
  ],
  CLINIC_ADMIN: [
    { href: "/dashboard", icon: LayoutDashboard, label: UZ.dashboard },
    { href: "/dashboard/patients", icon: Users, label: UZ.patients },
    { href: "/dashboard/appointments", icon: Calendar, label: UZ.appointments },
    { href: "/dashboard/treatments", icon: Stethoscope, label: UZ.treatments },
    { href: "/dashboard/billing", icon: CreditCard, label: UZ.billing },
    { href: "/dashboard/reports", icon: BarChart3, label: UZ.reports },
    { href: "/dashboard/users", icon: UserCog, label: "Xodimlar" },
    { href: "/dashboard/settings", icon: Settings, label: UZ.settings },
  ],
  DOCTOR: [
    { href: "/dashboard", icon: LayoutDashboard, label: UZ.dashboard },
    { href: "/dashboard/patients", icon: Users, label: UZ.patients },
    { href: "/dashboard/appointments", icon: Calendar, label: UZ.appointments },
    { href: "/dashboard/treatments", icon: Stethoscope, label: UZ.treatments },
    { href: "/dashboard/billing", icon: CreditCard, label: UZ.billing },
    { href: "/dashboard/reports", icon: BarChart3, label: UZ.reports },
    { href: "/dashboard/users", icon: UserCog, label: "Yordamchilar" },
    { href: "/dashboard/settings", icon: Settings, label: UZ.settings },
  ],
  ASSISTANT: [
    { href: "/dashboard", icon: LayoutDashboard, label: UZ.dashboard },
    { href: "/dashboard/patients", icon: Users, label: UZ.patients },
    { href: "/dashboard/appointments", icon: Calendar, label: UZ.appointments },
    { href: "/dashboard/billing", icon: CreditCard, label: UZ.billing },
    { href: "/dashboard/settings", icon: Settings, label: UZ.settings },
  ],
  NURSE: [
    { href: "/dashboard", icon: LayoutDashboard, label: UZ.dashboard },
    { href: "/dashboard/patients", icon: Users, label: UZ.patients },
    { href: "/dashboard/appointments", icon: Calendar, label: UZ.appointments },
    { href: "/dashboard/billing", icon: CreditCard, label: UZ.billing },
    { href: "/dashboard/settings", icon: Settings, label: UZ.settings },
  ],
  PATIENT: [],
};

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  CLINIC_ADMIN: "Klinika Admini",
  DOCTOR: "Shifokor",
  ASSISTANT: "Yordamchi",
  NURSE: "Hamshira",
  PATIENT: "Bemor",
};

export function Sidebar() {
  const pathname = usePathname();
  const { sidebarCollapsed, collapseSidebar } = useUIStore();
  const { user } = useAuthStore();

  const navItems = NAV_BY_ROLE[user?.role ?? "DOCTOR"] ?? [];

  if (user?.role === "PATIENT") return null;

  return (
    <aside className={cn(
      "hidden md:flex flex-col h-screen bg-card border-r border-border transition-all duration-300 sticky top-0",
      sidebarCollapsed ? "w-16" : "w-64"
    )}>
      {/* Logo */}
      <div className={cn(
        "flex items-center border-b border-border h-16 px-4",
        sidebarCollapsed && "justify-center px-0"
      )}>
        {sidebarCollapsed ? (
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center shadow-md">
            <ToothIcon className="w-6 h-6" />
          </div>
        ) : (
          <Logo size="md" />
        )}
      </div>

      {/* Rol badge */}
      {!sidebarCollapsed && user && (
        <div className="px-4 py-2 border-b border-border">
          <span className={cn(
            "text-xs px-2 py-0.5 rounded-full font-medium",
            user.role === "SUPER_ADMIN"
              ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
              : user.role === "DOCTOR"
              ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
              : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
          )}>
            {ROLE_LABELS[user.role] || user.role}
          </span>
        </div>
      )}

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href + "/")) ||
            (item.href !== "/dashboard" && pathname === item.href);

          // Dashboard uchun exact match
          const active = item.href === "/dashboard"
            ? pathname === "/dashboard"
            : pathname === item.href || pathname.startsWith(item.href + "/");

          return (
            <Link
              key={item.href}
              href={item.href}
              title={sidebarCollapsed ? item.label : undefined}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                active
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                sidebarCollapsed && "justify-center px-2"
              )}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!sidebarCollapsed && <span>{item.label}</span>}
            </Link>
          );
        })}
      </nav>

      {/* Collapse tugmasi */}
      <div className="p-3 border-t border-border">
        <button
          onClick={collapseSidebar}
          aria-label="Yig'ish"
          className="flex items-center justify-center w-full p-2 rounded-lg text-muted-foreground hover:bg-accent transition-colors text-sm gap-2"
        >
          {sidebarCollapsed
            ? <ChevronRight className="w-4 h-4" />
            : <><ChevronLeft className="w-4 h-4" /> <span>Yig'ish</span></>
          }
        </button>
      </div>
    </aside>
  );
}