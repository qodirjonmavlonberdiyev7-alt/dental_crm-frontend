"use client";
import { useEffect, useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Building2, Users, Calendar, TrendingUp, Settings, ChevronRight, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  PageHeader, Button, Input, Modal, Card,
  CardHeader, CardContent, LoadingSpinner, EmptyState, Badge,
} from "@/components/ui";
import { userService } from "@/services";
import { formatCurrency } from "@/utils";
import { getApiError } from "@/utils";
import { UZ } from "@/utils/constants";

const XORAZM_DISTRICTS = [
  "Urganch", "Xiva", "Hazorasp", "Shovot",
  "Yangiariq", "Gurlan", "Qo'shko'pir", "Xonqa", "Bog'ot"
];

const clinicSchema = z.object({
  name: z.string().min(1, "Klinika nomi kiritilishi shart"),
  district: z.string().min(1, "Tuman tanlanishi shart"),
  clinicNumber: z.string().optional(),
  address: z.string().optional(),
  phone: z.string().optional(),
  email: z.string().email("Email noto'g'ri").optional().or(z.literal("")),
  description: z.string().optional(),
  website: z.string().optional(),
  timezone: z.string().optional(),
  adminId: z.string().optional(),
});
type ClinicForm = z.infer<typeof clinicSchema>;

export default function ClinicsPage() {
  const [clinics, setClinics] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClinic, setEditingClinic] = useState<any>(null);
  const [statsModal, setStatsModal] = useState(false);
  const [selectedClinic, setSelectedClinic] = useState<any>(null);
  const [clinicStats, setClinicStats] = useState<any>(null);
  const [statsLoading, setStatsLoading] = useState(false);
  const [users, setUsers] = useState<any[]>([]);
  const [deleteClinicId, setDeleteClinicId] = useState<string | null>(null);
  const [deleteClinicName, setDeleteClinicName] = useState("");

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<ClinicForm>({
    resolver: zodResolver(clinicSchema),
    defaultValues: { timezone: "Asia/Tashkent" },
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await userService.listClinics();
      setClinics((res?.data || []).filter((c: any) => c.isActive !== false));
    } catch {
      toast.error(UZ.somethingWentWrong);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    userService.list({ limit: 100 }).then(res => {
      setUsers((res.data || []).filter((u: any) =>
        u.role !== "PATIENT" && u.role !== "SUPER_ADMIN"
      ));
    }).catch(() => {});
  }, []);

  const openStats = async (clinic: any) => {
    setSelectedClinic(clinic);
    setStatsModal(true);
    setStatsLoading(true);
    try {
      const stats = await userService.getClinicStats(clinic.id);
      setClinicStats(stats);
    } catch {
      toast.error("Statistika yuklanmadi");
    } finally {
      setStatsLoading(false);
    }
  };

  const openEdit = (clinic: any) => {
    setEditingClinic(clinic);
    reset({
      name: clinic.name,
      address: clinic.address || "",
      phone: clinic.phone || "",
      email: clinic.email || "",
      description: clinic.description || "",
      website: clinic.website || "",
      timezone: clinic.timezone || "Asia/Tashkent",
    });
    setModalOpen(true);
  };

  const onSubmit = async (data: ClinicForm) => {
    try {
      if (editingClinic) {
        await userService.updateClinic(editingClinic.id, data);
        toast.success("Klinika ma'lumotlari yangilandi");
      } else {
        await userService.createClinic(data);
        toast.success("✅ Yangi klinika yaratildi");
      }
      setModalOpen(false);
      setEditingClinic(null);
      reset();
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

   const handleDelete = async () => {
    if (!deleteClinicId) return;
    try {
      await userService.deleteClinic(deleteClinicId);
      toast.success("✅ Klinika o'chirildi");
      setDeleteClinicId(null);
      load();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };


  return (
    <div>
      <PageHeader
        title="Klinikalar boshqaruvi"
        subtitle={`Jami ${clinics.length} ta klinika`}
        action={
          <Button
            icon={<Plus className="w-4 h-4" />}
            onClick={() => { setEditingClinic(null); reset({ timezone: "Asia/Tashkent" }); setModalOpen(true); }}
          >
            Yangi klinika
          </Button>
        }
      />

      {loading ? <LoadingSpinner /> : clinics.length === 0 ? (
        <EmptyState
          icon={<Building2 className="w-12 h-12" />}
          title="Klinikalar yo'q"
          action={<Button icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>Yaratish</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {clinics.map((clinic) => (
            <Card key={clinic.id} className="hover:shadow-md transition-shadow">
              <CardContent className="p-5">
                {/* Klinika header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-700 rounded-xl flex items-center justify-center flex-shrink-0">
                      <Building2 className="w-6 h-6 text-white" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-foreground">{clinic.name}</h3>
                      {clinic.district && (
                      <p className="text-xs text-blue-600 dark:text-blue-400 font-medium mt-0.5">
                        🗺️ {clinic.district} tumani
                      </p>
                    )}
                    {clinic.address && (
                      <p className="text-xs text-muted-foreground mt-0.5">📍 {clinic.address}</p>
                    )}
                    </div>
                  </div>
                  <Badge
                    label={clinic.isActive !== false ? "Faol" : "Nofaol"}
                    className={clinic.isActive !== false
                      ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                      : "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400"
                    }
                  />
                </div>

                {/* Kontakt */}
                <div className="space-y-1.5 mb-4">
                  {clinic.phone && (
                    <p className="text-xs text-muted-foreground flex items-center gap-2">
                      📞 <span>{clinic.phone}</span>
                    </p>
                  )}
                  {clinic.email && (
                    <p className="text-xs text-muted-foreground flex items-center gap-2">
                      ✉️ <span>{clinic.email}</span>
                    </p>
                  )}
                </div>

                {/* Statistika */}
                <div className="grid grid-cols-2 gap-2 mb-4">
                  <div className="bg-muted/50 rounded-lg p-2.5 text-center">
                    <p className="text-lg font-bold text-foreground">{clinic._count?.patients || 0}</p>
                    <p className="text-xs text-muted-foreground">Bemorlar</p>
                  </div>
                  <div className="bg-muted/50 rounded-lg p-2.5 text-center">
                    <p className="text-lg font-bold text-foreground">{clinic._count?.users || 0}</p>
                    <p className="text-xs text-muted-foreground">Xodimlar</p>
                  </div>
                </div>

                {/* Admin */}
                {clinic.users?.[0]?.user && (
                  <div className="bg-blue-50 dark:bg-blue-900/20 rounded-lg p-2.5 mb-4">
                    <p className="text-xs text-muted-foreground">Klinika admini:</p>
                    <p className="text-sm font-medium text-foreground">
                      {clinic.users[0].user.firstName} {clinic.users[0].user.lastName}
                    </p>
                    <p className="text-xs text-muted-foreground">{clinic.users[0].user.email}</p>
                  </div>
                )}

                {/* Tugmalar */}
               <div className="flex gap-2">
                  <button
                    onClick={() => openStats(clinic)}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors text-xs font-medium"
                  >
                    <TrendingUp className="w-3.5 h-3.5" />
                    Statistika
                  </button>
                  <button
                    onClick={() => openEdit(clinic)}
                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-muted hover:bg-muted/80 transition-colors text-xs font-medium text-foreground"
                  >
                    <Settings className="w-3.5 h-3.5" />
                    Sozlamalar
                  </button>
                  <button
                    onClick={() => {
                      setDeleteClinicId(clinic.id);
                      setDeleteClinicName(clinic.name);
                    }}
                    className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-red-100 hover:bg-red-200 dark:bg-red-900/30 dark:hover:bg-red-900/50 text-red-700 dark:text-red-400 transition-colors text-xs font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Klinika yaratish/tahrirlash modal */}
      <Modal
        open={modalOpen}
        onClose={() => { setModalOpen(false); setEditingClinic(null); }}
        title={editingClinic ? "Klinikani tahrirlash" : "Yangi klinika yaratish"}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Klinika nomi *"
            {...register("name")}
            placeholder="Bright Smile Dental Clinic"
            error={errors.name?.message}
          />
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Tuman *
              </label>
              <select
                {...register("district")}
                title="Tumanni tanlang"
                aria-label="Tuman"
                className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Tumanni tanlang</option>
                {XORAZM_DISTRICTS.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
              {errors.district && (
                <p className="text-destructive text-xs mt-1">{errors.district.message}</p>
              )}
            </div>
            <Input
              label="Klinika raqami"
              {...register("clinicNumber")}
              placeholder="XR-001"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Telefon"
              {...register("phone")}
              placeholder="+998712345678"
            />
            <Input
              label="Email"
              {...register("email")}
              type="email"
              placeholder="info@klinika.uz"
              error={errors.email?.message}
            />
          </div>
          <Input
            label="Manzil"
            {...register("address")}
            placeholder="Toshkent, Chilonzor tumani"
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Veb-sayt"
              {...register("website")}
              placeholder="https://klinika.uz"
            />
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">Vaqt zonasi</label>
              <select
                {...register("timezone")}
                title="Vaqt zonasini tanlang"
                aria-label="Vaqt zonasi"
                className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="Asia/Tashkent">Toshkent (UTC+5)</option>
                <option value="Asia/Samarkand">Samarqand (UTC+5)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Tavsif</label>
            <textarea
              {...register("description")}
              rows={2}
              title="Klinika tavsifi"
              aria-label="Tavsif"
              placeholder="Klinika haqida qisqacha ma'lumot..."
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none text-sm"
            />
          </div>

          {!editingClinic && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Klinika admini (ixtiyoriy)
              </label>
              <select
                {...register("adminId")}
                title="Admin tanlang"
                aria-label="Klinika admini"
                className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Keyinroq tayinlash</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.firstName} {u.lastName} ({u.email})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} className="flex-1">
              {UZ.cancel}
            </Button>
            <Button type="submit" loading={isSubmitting} className="flex-1">
              {editingClinic ? "Saqlash" : "Yaratish"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Statistika modal */}
      <Modal
        open={statsModal}
        onClose={() => { setStatsModal(false); setClinicStats(null); }}
        title={selectedClinic ? `${selectedClinic.name} — Statistika` : "Statistika"}
        size="md"
      >
        {statsLoading ? <LoadingSpinner /> : clinicStats ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-blue-600">{clinicStats.totalPatients}</p>
                <p className="text-xs text-muted-foreground mt-1">Jami bemorlar</p>
              </div>
              <div className="bg-green-50 dark:bg-green-900/20 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-green-600">{clinicStats.todayAppointments}</p>
                <p className="text-xs text-muted-foreground mt-1">Bugungi qabullar</p>
              </div>
              <div className="bg-emerald-50 dark:bg-emerald-900/20 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-emerald-600">{formatCurrency(clinicStats.monthRevenue)}</p>
                <p className="text-xs text-muted-foreground mt-1">Oylik daromad</p>
              </div>
              <div className="bg-red-50 dark:bg-red-900/20 rounded-xl p-4 text-center">
                <p className="text-2xl font-bold text-red-600">{formatCurrency(clinicStats.totalDebts)}</p>
                <p className="text-xs text-muted-foreground mt-1">Qoldiq qarzlar</p>
              </div>
            </div>
            <div className="bg-purple-50 dark:bg-purple-900/20 rounded-xl p-4 text-center">
              <p className="text-2xl font-bold text-purple-600">{clinicStats.staffCount}</p>
              <p className="text-xs text-muted-foreground mt-1">Faol xodimlar</p>
            </div>
          </div>
        ) : (
          <p className="text-center text-muted-foreground py-8">Ma'lumot topilmadi</p>
        )}
      </Modal>
    </div>
  );

  {/* O'chirish tasdiqlash modal */}
      <Modal
        open={!!deleteClinicId}
        onClose={() => setDeleteClinicId(null)}
        title="Klinikani o'chirish"
        size="sm"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 rounded-xl">
            <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center flex-shrink-0">
              <Trash2 className="w-5 h-5 text-red-600" />
            </div>
            <div>
              <p className="font-semibold text-foreground">{deleteClinicName}</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Bu klinika nofaol holga o'tkaziladi
              </p>
            </div>
          </div>
          <p className="text-sm text-muted-foreground">
            Klinikani o'chirsangiz, u ro'yxatdan yo'qoladi. Xodimlar va bemorlar ma'lumotlari saqlanib qoladi.
          </p>
          <div className="flex gap-3">
            <Button
              variant="outline"
              onClick={() => setDeleteClinicId(null)}
              className="flex-1"
            >
              Bekor qilish
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              className="flex-1"
            >
              O'chirish
            </Button>
          </div>
        </div>
      </Modal>

}