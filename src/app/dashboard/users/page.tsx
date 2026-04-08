"use client";
import { useEffect, useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, UserCheck, UserX, Shield, Search } from "lucide-react";
import { toast } from "sonner";
import {
  PageHeader, Button, Input, Select, Modal,
  Card, LoadingSpinner, Badge, EmptyState,
} from "@/components/ui";
import { userService } from "@/services";
import { useAuthStore } from "@/store/authStore";
import { getApiError } from "@/utils";
import { UZ } from "@/utils/constants";

const ROLE_COLORS: Record<string, string> = {
  SUPER_ADMIN: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  CLINIC_ADMIN: "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400",
  DOCTOR: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  ASSISTANT: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
  NURSE: "bg-pink-100 text-pink-700 dark:bg-pink-900/30 dark:text-pink-400",
};

const ROLE_LABELS: Record<string, string> = {
  SUPER_ADMIN: "Super Admin",
  CLINIC_ADMIN: "Klinika Admini",
  DOCTOR: "Shifokor",
  ASSISTANT: "Yordamchi",
  NURSE: "Hamshira",
  PATIENT: "Bemor",
};

const schema = z.object({
  firstName: z.string().min(1, "Ism kiritilishi shart"),
  lastName: z.string().min(1, "Familiya kiritilishi shart"),
  email: z.string().email("Email noto'g'ri"),
  phone: z.string().optional(),
  password: z.string().min(8, "Parol kamida 8 ta belgi"),
  role: z.string().min(1, "Lavozim tanlanishi shart"),
  clinicId: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

const getRoleInfo = (role: string) => {
  switch (role) {
    case "DOCTOR": return "🩺 Shifokor bemorlar, qabullar va davolashlarni boshqaradi.";
    case "ASSISTANT": return "👩‍⚕️ Yordamchi bemorlar va qabullarni ko'radi va qo'shadi.";
    case "NURSE": return "💊 Hamshira bemorlarni kuzatadi va yordamchi vazifalar bajaradi.";
    case "CLINIC_ADMIN": return "🏥 Klinika admini barcha xodimlar va statistikani boshqaradi.";
    default: return "";
  }
};

export default function UsersPage() {
  const { user: currentUser } = useAuthStore();
  const [users, setUsers] = useState<any[]>([]);
  const [filtered, setFiltered] = useState<any[]>([]);
  const [clinics, setClinics] = useState<any[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const isSuperAdmin = currentUser?.role === "SUPER_ADMIN";
  const isClinicAdmin = currentUser?.role === "CLINIC_ADMIN";
  const isDoctor = currentUser?.role === "DOCTOR";
  const canManage = isSuperAdmin || isClinicAdmin || isDoctor;

  const defaultClinicId = currentUser?.clinics?.[0]?.clinicId || "";
  const defaultRole = isSuperAdmin ? "DOCTOR" : isClinicAdmin ? "DOCTOR" : "ASSISTANT";

  const getRoleOptions = () => {
    if (isSuperAdmin) return [
      { value: "CLINIC_ADMIN", label: "Klinika Admini" },
      { value: "DOCTOR", label: "Shifokor" },
      { value: "ASSISTANT", label: "Yordamchi" },
      { value: "NURSE", label: "Hamshira" },
    ];
    if (isClinicAdmin) return [
      { value: "DOCTOR", label: "Shifokor" },
      { value: "ASSISTANT", label: "Yordamchi" },
      { value: "NURSE", label: "Hamshira" },
    ];
    return [
      { value: "ASSISTANT", label: "Yordamchi" },
      { value: "NURSE", label: "Hamshira" },
    ];
  };

  const {
    register, handleSubmit, reset, watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: defaultRole, clinicId: defaultClinicId },
  });

  const selectedRole = watch("role");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await userService.list({ limit: 100 });
      const all = (res?.data || []).filter((u: any) => u.role !== "PATIENT");
      setUsers(all);
      setFiltered(all);
    } catch {
      toast.error(UZ.somethingWentWrong);
    } finally {
      setLoading(false);
    }
  }, []);

  const loadClinics = useCallback(async () => {
    if (!isSuperAdmin) return;
    try {
      const res = await userService.listClinics();
      setClinics(res?.data || []);
    } catch {}
  }, [isSuperAdmin]);

  useEffect(() => { load(); loadClinics(); }, [load, loadClinics]);

  useEffect(() => {
    if (!search) {
      setFiltered(users);
    } else {
      const q = search.toLowerCase();
      setFiltered(users.filter((u) =>
        `${u.firstName} ${u.lastName}`.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      ));
    }
  }, [search, users]);

  const onSubmit = async (data: FormData) => {
    try {
      const clinicId = data.clinicId || defaultClinicId || "00000000-0000-0000-0000-000000000001";
      await userService.create({ ...data, clinicId });
      toast.success(`✅ ${ROLE_LABELS[data.role] || data.role} muvaffaqiyatli qo'shildi`);
      setModalOpen(false);
      reset({ role: defaultRole, clinicId: defaultClinicId });
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const toggleActive = async (id: string, isActive: boolean) => {
    try {
      await userService.update(id, { isActive: !isActive } as any);
      toast.success(isActive ? "🚫 Foydalanuvchi bloklandi" : "✅ Foydalanuvchi faollashtirildi");
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const doctors = users.filter(u => u.role === "DOCTOR");
  const assistants = users.filter(u => u.role === "ASSISTANT");
  const nurses = users.filter(u => u.role === "NURSE");
  const admins = users.filter(u => u.role === "CLINIC_ADMIN");

  return (
    <div>
      <PageHeader
        title="Xodimlar boshqaruvi"
        subtitle={`${users.length} ta xodim · ${doctors.length} shifokor · ${assistants.length} yordamchi · ${nurses.length} hamshira`}
        action={
          canManage ? (
            <Button
              icon={<Plus className="w-4 h-4" />}
              onClick={() => {
                reset({ role: defaultRole, clinicId: defaultClinicId });
                setModalOpen(true);
              }}
            >
              Xodim qo'shish
            </Button>
          ) : undefined
        }
      />

      {/* Statistika */}
      {isSuperAdmin && (
        <div className="grid grid-cols-4 gap-3 mb-6">
          {[
            { label: "Klinika Adminlari", count: admins.length, color: "text-orange-600", bg: "bg-orange-50 dark:bg-orange-900/20" },
            { label: "Shifokorlar", count: doctors.length, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20" },
            { label: "Yordamchilar", count: assistants.length, color: "text-green-600", bg: "bg-green-50 dark:bg-green-900/20" },
            { label: "Hamshiralar", count: nurses.length, color: "text-pink-600", bg: "bg-pink-50 dark:bg-pink-900/20" },
          ].map((s) => (
            <div key={s.label} className={`${s.bg} rounded-xl p-4 text-center`}>
              <p className={`text-2xl font-bold ${s.color}`}>{s.count}</p>
              <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      {/* Qidiruv */}
      <div className="mb-4">
        <Input
          placeholder="Ism, Familiya yoki Email bo'yicha qidirish..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          icon={<Search className="w-4 h-4" />}
          className="max-w-sm"
        />
      </div>

      <Card>
        {loading ? <LoadingSpinner /> : filtered.length === 0 ? (
          <EmptyState
            icon={<Shield className="w-12 h-12" />}
            title={search ? "Natija topilmadi" : "Xodimlar yo'q"}
            action={!search && canManage ? (
              <Button icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>
                Qo'shish
              </Button>
            ) : undefined}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {["Xodim", "Email", "Telefon", "Klinika", "Lavozim", "Holat", "Amallar"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((u) => (
                  <tr
                    key={u.id}
                    className={`hover:bg-muted/30 transition-colors ${!u.isActive ? "opacity-50" : ""}`}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center flex-shrink-0">
                          <span className="text-white text-xs font-bold">
                            {u.firstName?.[0]}{u.lastName?.[0]}
                          </span>
                        </div>
                        <div>
                          <p className="font-medium text-foreground">
                            {u.firstName} {u.lastName}
                          </p>
                          {u.id === currentUser?.id && (
                            <span className="text-xs text-primary font-medium">(Siz)</span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{u.email}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">{u.phone || "—"}</td>
                    <td className="px-4 py-3 text-muted-foreground text-xs">
                      {u.clinics?.[0]?.clinic?.name || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        label={ROLE_LABELS[u.role] || u.role}
                        className={ROLE_COLORS[u.role] || "bg-gray-100 text-gray-700"}
                      />
                    </td>
                    <td className="px-4 py-3">
                      <Badge
                        label={u.isActive ? "✅ Faol" : "🚫 Bloklangan"}
                        className={u.isActive
                          ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                          : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                        }
                      />
                    </td>
                    <td className="px-4 py-3">
                      {u.id !== currentUser?.id && u.role !== "SUPER_ADMIN" && canManage && (
                        <button
                          onClick={() => toggleActive(u.id, u.isActive)}
                          className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            u.isActive
                              ? "bg-red-100 text-red-700 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-400"
                              : "bg-green-100 text-green-700 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-400"
                          }`}
                        >
                          {u.isActive
                            ? <><UserX className="w-3.5 h-3.5" /> Bloklash</>
                            : <><UserCheck className="w-3.5 h-3.5" /> Faollashtirish</>
                          }
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Xodim qo'shish modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Yangi xodim qo'shish"
        size="md"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Ism *"
              {...register("firstName")}
              placeholder="Ali"
              error={errors.firstName?.message}
            />
            <Input
              label="Familiya *"
              {...register("lastName")}
              placeholder="Karimov"
              error={errors.lastName?.message}
            />
          </div>

          <Input
            label="Email *"
            {...register("email")}
            type="email"
            placeholder="ali@klinika.uz"
            error={errors.email?.message}
          />

          <Input
            label="Telefon"
            {...register("phone")}
            placeholder="+998901234567"
          />

          <Input
            label="Parol *"
            {...register("password")}
            type="password"
            placeholder="Kamida 8 ta belgi"
            error={errors.password?.message}
          />

          <Select
            label="Lavozim *"
            {...register("role")}
            options={getRoleOptions()}
            error={errors.role?.message}
          />

          {/* Klinika tanlash — faqat SuperAdmin uchun */}
          {isSuperAdmin && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Klinika *
              </label>
              <select
                {...register("clinicId")}
                title="Klinikani tanlang"
                aria-label="Klinika"
                className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Klinikani tanlang</option>
                {clinics.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name}{c.district ? ` — ${c.district}` : ""}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Klinika Admin/Doctor uchun — o'z klinikasi */}
          {!isSuperAdmin && defaultClinicId && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 text-xs text-blue-700 dark:text-blue-400">
              🏥 Klinika: <strong>{currentUser?.clinics?.[0]?.clinic?.name || "Sizning klinikangiz"}</strong>
            </div>
          )}

          {/* Rol haqida ma'lumot */}
          {selectedRole && (
            <div className="rounded-lg p-3 text-xs border bg-muted/30 text-muted-foreground">
              {getRoleInfo(selectedRole)}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              onClick={() => setModalOpen(false)}
              className="flex-1"
            >
              {UZ.cancel}
            </Button>
            <Button type="submit" loading={isSubmitting} className="flex-1">
              Qo'shish
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}