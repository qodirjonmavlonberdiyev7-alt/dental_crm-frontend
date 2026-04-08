import { create } from "zustand";
import { persist } from "zustand/middleware";
import { User } from "@/types";
import { tokenStorage } from "@/services/api";
import { authService } from "@/services";

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  selectedClinicId: string;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  fetchMe: () => Promise<void>;
  setUser: (user: User) => void;
  setSelectedClinicId: (id: string) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,
      selectedClinicId: "",

      login: async (email, password) => {
        set({ isLoading: true });
        try {
          const tokens = await authService.login(email, password);
          tokenStorage.setTokens(tokens.accessToken, tokens.refreshToken);
          const user = await authService.me();
          const primaryClinic = user.clinics?.find((c) => c.isPrimary);
          const clinicId = primaryClinic?.clinicId || "00000000-0000-0000-0000-000000000001";
          tokenStorage.setClinicId(clinicId);
          set({ user, isAuthenticated: true, selectedClinicId: clinicId });
        } finally {
          set({ isLoading: false });
        }
      },

      logout: async () => {
        try { await authService.logout(); } catch {}
        tokenStorage.clear();
        set({ user: null, isAuthenticated: false, selectedClinicId: "" });
      },

      fetchMe: async () => {
        try {
          const user = await authService.me();
          const primaryClinic = user.clinics?.find((c) => c.isPrimary);
          const clinicId = primaryClinic?.clinicId || "00000000-0000-0000-0000-000000000001";
          tokenStorage.setClinicId(clinicId);
          set({ user, isAuthenticated: true, selectedClinicId: clinicId });
        } catch {
          set({ user: null, isAuthenticated: false, selectedClinicId: "" });
        }
      },

      setUser: (user) => set({ user }),

      setSelectedClinicId: (id) => {
        tokenStorage.setClinicId(id);
        set({ selectedClinicId: id });
      },
    }),
    {
      name: "dental-auth",
      partialize: (state) => ({
        user: state.user,
        isAuthenticated: state.isAuthenticated,
        selectedClinicId: state.selectedClinicId,
      }),
    }
  )
);