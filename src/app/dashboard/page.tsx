"use client";
import { useEffect, useState } from "react";
import {
  Users, Calendar, CreditCard, TrendingUp,
  Clock, AlertCircle, UserCheck, Plus, Building2, ChevronDown,
} from "lucide-react";
import {
  patientService, appointmentService, billingService,
  reportService, userService,
} from "@/services";
import {
  StatCard, Card, CardHeader, CardContent,
  LoadingSpinner, StatusBadge,
} from "@/components/ui";
import { formatCurrency, formatDateTime } from "@/utils";
import { useAuthStore } from "@/store/authStore";
import { useRouter } from "next/navigation";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from "recharts";
import { tokenStorage } from "@/services/api";

export default function DashboardPage() {
  const { user } = useAuthStore();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalPatients: 0,
    todayTotal: 0,
    todayCompleted: 0,
    monthRevenue: 0,
    pendingDebts: 0,
  });
  const [todayAppts, setTodayAppts] = useState<any[]>([]);
  const [revenueChart, setRevenueChart] = useState<any[]>([]);

  // SuperAdmin uchun klinika tanlash
  const [clinics, setClinics] = useState<any[]>([]);
  const [selectedClinicId, setSelectedClinicId] = useState<string>("");
  const [selectedClinic, setSelectedClinic] = useState<any>(null);
  const [clinicStats, setClinicStats] = useState<any>(null);
  const [clinicStatsLoading, setClinicStatsLoading] = useState(false);
  const [clinicDoctors, setClinicDoctors] = useState<any[]>([]);
  const [doctorsLoading, setDoctorsLoading] = useState(false);

  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isClinicAdmin = user?.role === "CLINIC_ADMIN";
  const isDoctor = user?.role === "DOCTOR";
  const isAssistant = user?.role === "ASSISTANT" || user?.role === "NURSE";

  useEffect(() => {
    loadDashboard();
    if (isSuperAdmin) loadClinics();
  }, []);

 const loadClinics = async () => {
    try {
      const res = await userService.listClinics();
      const list = res?.data || [];
      setClinics(list);
      // Birinchi klinikani avtomatik tanlash
      if (list.length > 0) {
        const firstId = list[0].id;
        setSelectedClinicId(firstId);
        tokenStorage.setClinicId(firstId);
        setSelectedClinic(list[0]);
        await loadClinicStats(firstId);
      }
    } catch {}
  };

  const loadClinicStats = async (clinicId: string) => {
    setClinicStatsLoading(true);
    try {
      const stats = await userService.getClinicStats(clinicId);
      setClinicStats(stats);
    } catch {
      setClinicStats(null);
    } finally {
      setClinicStatsLoading(false);
    }
  };

  const handleClinicChange = async (clinicId: string) => {
    setSelectedClinicId(clinicId);
    if (clinicId) tokenStorage.setClinicId(clinicId);
    const clinic = clinics.find((c: any) => c.id === clinicId);
    setSelectedClinic(clinic || null);
    setClinicDoctors([]);
    if (clinicId) {
      await loadClinicStats(clinicId);
      await loadClinicDoctors(clinicId);
    } else {
      setClinicStats(null);
    }
  };

  const loadClinicDoctors = async (clinicId: string) => {
    setDoctorsLoading(true);
    try {
      const res = await userService.list({ limit: 100, clinicId });
      const docs = (res?.data || []).filter((u: any) =>
        u.role === "DOCTOR" && u.isActive
      );
      setClinicDoctors(docs);
    } catch {} finally {
      setDoctorsLoading(false);
    }
  };

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const today = new Date().toISOString().split("T")[0];
      const monthStart = new Date(
        new Date().getFullYear(), new Date().getMonth(), 1
      ).toISOString().split("T")[0];

      const [patients, appts, revenue] = await Promise.all([
        patientService.list({ limit: 1 }).catch(() => ({ meta: { total: 0 } })),
        appointmentService.list({ dateFrom: today, dateTo: today, limit: 50 }).catch(() => ({ data: [], meta: { total: 0 } })),
        reportService.revenue(monthStart, today, "day").catch(() => ({ byPeriod: [], totalRevenue: 0, outstandingDebt: 0 })),
      ]);

      const debtsData = await billingService.listDebts({ limit: 1 }).catch(() => ({ totalOutstanding: 0 }));

      setStats({
        totalPatients: (patients as any).meta?.total || 0,
        todayTotal: (appts as any).meta?.total || 0,
        todayCompleted: ((appts as any).data || []).filter((a: any) => a.status === "COMPLETED").length,
        monthRevenue: Number((revenue as any).totalRevenue) || 0,
        pendingDebts: Number((debtsData as any).totalOutstanding) || 0,
      });

      setTodayAppts(((appts as any).data || []).slice(0, 6));

      const byPeriod = (revenue as any).byPeriod || [];
      setRevenueChart(
        byPeriod.slice(-10).map((d: any) => ({
          date: new Date(d.period).toLocaleDateString("uz-UZ", { month: "short", day: "numeric" }),
          summa: Number(d.revenue) || 0,
        }))
      );
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* Sarlavha */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-foreground">
            Xush kelibsiz, {user?.firstName}! 👋
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {new Date().toLocaleDateString("uz-UZ", {
              weekday: "long", year: "numeric",
              month: "long", day: "numeric",
            })}
          </p>
        </div>
        <button
          onClick={() => router.push("/dashboard/appointments")}
          className="flex items-center gap-2 bg-primary text-primary-foreground px-4 py-2 rounded-xl text-sm font-medium hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Yangi qabul
        </button>
      </div>

      {/* SUPER_ADMIN — Klinika tanlash */}
      {isSuperAdmin && (
        <div className="bg-card border border-border rounded-xl p-4">
          <div className="flex items-center gap-3 mb-3">
            <Building2 className="w-5 h-5 text-primary" />
            <h3 className="font-semibold text-foreground">Klinika statistikasi</h3>
          </div>
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-sm">
              <select
                value={selectedClinicId}
                onChange={(e) => handleClinicChange(e.target.value)}
                title="Klinikani tanlang"
                aria-label="Klinika tanlash"
                className="w-full px-3 py-2.5 pr-8 rounded-lg border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring appearance-none"
              >
                <option value="">— Klinikani tanlang —</option>
                {clinics.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.district ? `(${c.district})` : ""}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            </div>
            {selectedClinic && (
              <div className="text-xs text-muted-foreground">
                {selectedClinic.clinicNumber && (
                  <span className="bg-primary/10 text-primary px-2 py-1 rounded-full font-medium">
                    #{selectedClinic.clinicNumber}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Klinika statistikasi */}
          {selectedClinicId && (
            clinicStatsLoading ? (
              <div className="mt-4 flex items-center justify-center py-6">
                <LoadingSpinner />
              </div>
            ) : clinicStats ? (
              <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                  { label: "Bemorlar", value: clinicStats.totalPatients, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20" },
                  { label: "Bugungi qabullar", value: clinicStats.todayAppointments, color: "text-green-600", bg: "bg-green-50 dark:bg-green-900/20" },
                  { label: "Oylik daromad", value: formatCurrency(clinicStats.monthRevenue), color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
                  { label: "Qoldiq qarzlar", value: formatCurrency(clinicStats.totalDebts), color: "text-red-600", bg: "bg-red-50 dark:bg-red-900/20" },
                  { label: "Xodimlar", value: clinicStats.staffCount, color: "text-purple-600", bg: "bg-purple-50 dark:bg-purple-900/20" },
                ].map((s) => (
                  <div key={s.label} className={`${s.bg} rounded-xl p-3 text-center`}>
                    <p className={`text-lg font-bold ${s.color}`}>{s.value}</p>
                    <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>
            ) : null
          )}

          {/* Shifokorlar */}
          {selectedClinicId && (
            <div className="mt-4">
              <h4 className="text-sm font-semibold text-foreground mb-3 flex items-center gap-2">
                👨‍⚕️ Klinika shifokorlari
              </h4>
              {doctorsLoading ? (
                <LoadingSpinner />
              ) : clinicDoctors.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Bu klinikada shifokorlar yo'q
                </p>
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                  {clinicDoctors.map((doc: any) => (
                    <button
                      key={doc.id}
                      onClick={() => router.push(`/dashboard/doctors/${doc.id}`)}
                      className="flex items-center gap-3 p-3 bg-muted/30 hover:bg-primary/5 hover:border-primary border border-border rounded-xl transition-colors text-left"
                    >
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center flex-shrink-0">
                        <span className="text-white text-xs font-bold">
                          {doc.firstName?.[0]}{doc.lastName?.[0]}
                        </span>
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-foreground text-sm truncate">
                          Dr. {doc.firstName} {doc.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">Batafsil →</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* KPI kartalar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Jami bemorlar"
          value={stats.totalPatients}
          icon={<Users className="w-5 h-5" />}
          color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
        />
        <StatCard
          title="Bugungi qabullar"
          value={stats.todayTotal}
          icon={<Calendar className="w-5 h-5" />}
          color="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400"
        />
        <StatCard
          title="Bajarilgan"
          value={stats.todayCompleted}
          icon={<UserCheck className="w-5 h-5" />}
          color="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400"
        />
        {isSuperAdmin || isClinicAdmin ? (
          <StatCard
            title="Oylik daromad"
            value={formatCurrency(stats.monthRevenue)}
            icon={<TrendingUp className="w-5 h-5" />}
            color="bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400"
          />
        ) : (
          <StatCard
            title="Kutilmoqda"
            value={stats.todayTotal - stats.todayCompleted}
            icon={<Clock className="w-5 h-5" />}
            color="bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400"
          />
        )}
      </div>

      {/* Qarz banneri */}
      {(isSuperAdmin || isClinicAdmin) && stats.pendingDebts > 0 && (
        <div
          onClick={() => router.push("/dashboard/billing")}
          className="flex items-center gap-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl cursor-pointer hover:opacity-80 transition-opacity"
        >
          <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <div className="flex-1">
            <p className="font-semibold text-red-700 dark:text-red-400">
              Jami qoldiq qarzlar: {formatCurrency(stats.pendingDebts)}
            </p>
            <p className="text-sm text-red-600 dark:text-red-500">
              To'liq ko'rish uchun bosing →
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Daromad grafigi */}
        {(isSuperAdmin || isClinicAdmin) && revenueChart.length > 0 && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <h3 className="font-semibold text-foreground">So'nggi kunlar daromadi</h3>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={revenueChart} barSize={28}>
                  <CartesianGrid strokeDasharray="3 3" className="opacity-20" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `${(v / 1000000).toFixed(1)}M`}
                  />
                  <Tooltip
                    formatter={(v: any) => [formatCurrency(v), "Daromad"]}
                    contentStyle={{ borderRadius: "8px", fontSize: "12px" }}
                  />
                  <Bar dataKey="summa" fill="#3b82f6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        )}

        {/* Bugungi qabullar */}
        <Card className={(isSuperAdmin || isClinicAdmin) && revenueChart.length > 0 ? "" : "lg:col-span-2"}>
          <CardHeader>
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-foreground flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" />
                Bugungi qabullar
              </h3>
              <button
                onClick={() => router.push("/dashboard/appointments")}
                className="text-xs text-primary hover:underline"
              >
                Barchasi →
              </button>
            </div>
          </CardHeader>
          <div className="divide-y divide-border">
            {todayAppts.length === 0 ? (
              <div className="py-10 text-center">
                <Calendar className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
                <p className="text-muted-foreground text-sm">Bugun qabullar yo'q</p>
                <button
                  onClick={() => router.push("/dashboard/appointments")}
                  className="mt-2 text-primary text-sm hover:underline"
                >
                  + Qabul qo'shish
                </button>
              </div>
            ) : todayAppts.map((a) => (
              <div key={a.id} className="flex items-center gap-3 px-5 py-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-foreground truncate">
                    {a.patient?.fullName || a.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(a.startTime).toLocaleTimeString("uz-UZ", {
                      hour: "2-digit", minute: "2-digit",
                    })}
                    {a.doctor && ` · Dr. ${a.doctor.firstName} ${a.doctor.lastName}`}
                  </p>
                </div>
                <StatusBadge status={a.status} />
              </div>
            ))}
          </div>
        </Card>

        {/* Tezkor harakatlar */}
        <Card>
          <CardHeader>
            <h3 className="font-semibold text-foreground">Tezkor harakatlar</h3>
          </CardHeader>
          <CardContent className="space-y-2">
            {[
              {
                href: "/dashboard/patients",
                icon: Users,
                label: "Yangi bemor qo'shish",
                color: "text-blue-600",
                bg: "bg-blue-50 dark:bg-blue-900/20 hover:bg-blue-100 dark:hover:bg-blue-900/40",
              },
              {
                href: "/dashboard/appointments",
                icon: Calendar,
                label: "Qabul rejalashtirish",
                color: "text-green-600",
                bg: "bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/40",
              },
              ...(!isAssistant ? [{
                href: "/dashboard/billing",
                icon: CreditCard,
                label: "To'lov qabul qilish",
                color: "text-purple-600",
                bg: "bg-purple-50 dark:bg-purple-900/20 hover:bg-purple-100 dark:hover:bg-purple-900/40",
              }] : []),
              ...(isSuperAdmin || isClinicAdmin || isDoctor ? [{
                href: "/dashboard/reports",
                icon: TrendingUp,
                label: "Hisobotlarni ko'rish",
                color: "text-orange-600",
                bg: "bg-orange-50 dark:bg-orange-900/20 hover:bg-orange-100 dark:hover:bg-orange-900/40",
              }] : []),
              ...(isSuperAdmin ? [{
                href: "/dashboard/clinics",
                icon: Building2,
                label: "Klinikalar boshqaruvi",
                color: "text-indigo-600",
                bg: "bg-indigo-50 dark:bg-indigo-900/20 hover:bg-indigo-100 dark:hover:bg-indigo-900/40",
              }] : []),
            ].map((item) => (
              <button
                key={item.href}
                onClick={() => router.push(item.href)}
                className={`flex items-center gap-3 w-full p-3 rounded-xl transition-colors text-left ${item.bg}`}
              >
                <item.icon className={`w-5 h-5 flex-shrink-0 ${item.color}`} />
                <span className="text-sm font-medium text-foreground">{item.label}</span>
              </button>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function setDoctorsLoading(arg0: boolean) {
  throw new Error("Function not implemented.");
}
function setClinicDoctors(docs: any) {
  throw new Error("Function not implemented.");
}

