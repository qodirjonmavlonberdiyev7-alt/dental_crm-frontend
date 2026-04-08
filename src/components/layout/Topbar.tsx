"use client";
import { useTheme } from "next-themes";
import { Sun, Moon, Bell, Menu, LogOut, User, ChevronDown } from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { useUIStore } from "@/store/uiStore";
import { getInitials } from "@/utils";
import { ROLE_LABELS } from "@/utils/constants";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useState, useEffect } from "react";

export function Topbar() {
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuthStore();
  const { toggleSidebar } = useUIStore();
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => { setMounted(true); }, []);

  const handleLogout = async () => {
    await logout();
    toast.success("Tizimdan chiqildi");
    router.push("/auth/login");
  };

  const themeLabel = mounted && theme === "dark" ? "Kunduzgi rejim" : "Tungi rejim";

  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-4 sticky top-0 z-40">
      <div className="flex items-center gap-3">
        <button
          onClick={toggleSidebar}
          aria-label="Menyu"
          title="Menyu"
          className="md:hidden p-2 rounded-lg hover:bg-accent transition-colors"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={themeLabel}
          title={themeLabel}
          className="p-2 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground"
        >
          {mounted
            ? theme === "dark"
              ? <Sun className="w-5 h-5" />
              : <Moon className="w-5 h-5" />
            : <Moon className="w-5 h-5" />
          }
        </button>

        <button
          aria-label="Bildirishnomalar"
          title="Bildirishnomalar"
          className="p-2 rounded-lg hover:bg-accent transition-colors text-muted-foreground hover:text-foreground relative"
        >
          <Bell className="w-5 h-5" />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-primary rounded-full" />
        </button>

        <div className="relative">
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            aria-label="Foydalanuvchi menyu"
            title="Foydalanuvchi menyu"
            className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-accent transition-colors"
          >
            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center">
              <span className="text-white text-xs font-bold">
                {user ? getInitials(`${user.firstName} ${user.lastName}`) : "U"}
              </span>
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-medium text-foreground leading-none">
                {user ? `${user.firstName} ${user.lastName}` : "Foydalanuvchi"}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {user?.role && user.role !== "PATIENT" ? ROLE_LABELS[user.role] : ""}
              </p>
            </div>
            <ChevronDown className="w-4 h-4 text-muted-foreground hidden sm:block" />
          </button>

          {dropdownOpen && (
            <>
              <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
              <div className="absolute right-0 top-full mt-1 w-48 bg-card border border-border rounded-lg shadow-lg z-20 py-1">
                <button
                  onClick={() => { router.push("/dashboard/settings"); setDropdownOpen(false); }}
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-accent transition-colors"
                >
                  <User className="w-4 h-4" /> Profil
                </button>
                <div className="border-t border-border my-1" />
                <button
                  onClick={handleLogout}
                  className="flex items-center gap-2 w-full px-3 py-2 text-sm text-destructive hover:bg-destructive/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" /> Chiqish
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}