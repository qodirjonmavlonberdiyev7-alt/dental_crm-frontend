"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft, Users, Calendar, CreditCard,
  Stethoscope, Clock, CheckCircle, TrendingUp,
} from "lucide-react";
import { reportService } from "@/services";
import {
  Card, CardHeader, CardContent,
  LoadingSpinner, StatusBadge, Badge,
} from "@/components/ui";
import { formatCurrency, formatDateTime, formatDate } from "@/utils";
import { toast } from "sonner";

const METHOD_LABELS: Record<string, string> = {
  CASH: "💵 Naqd", CARD: "💳 Karta",
  TRANSFER: "🏦 O'tkazma", INSURANCE: "🏥 Sug'urta",
};

const TABS = [
  { id: "overview", label: "Umumiy", icon: TrendingUp },
  { id: "patients", label: "Bemorlar", icon: Users },
  { id: "appointments", label: "Qabullar", icon: Calendar },
  { id: "treatments", label: "Davolashlar", icon: Stethoscope },
  { id: "payments", label: "To'lovlar", icon: CreditCard },
];

export default function DoctorDetailsPage() {
  const { id } = useParams();
  const router = useRouter();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState("overview");

  useEffect(() => {
    if (!id) return;
    loadDetails();
  }, [id]);

  const loadDetails = async () => {
    setLoading(true);
    try {
      const res = await reportService.doctorDetails(id as string);
      setData(res);
    } catch {
      toast.error("Ma'lumotlar yuklanmadi");
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!data) return (
    <div className="text-center py-20 text-muted-foreground">
      Shifokor topilmadi
    </div>
  );

  const { doctor, stats, patients, appointments, payments, treatments } = data;

  return (
    <div className="space-y-6">
      {/* Orqaga */}
      <button
        onClick={() => router.back()}
        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Orqaga
      </button>

      {/* Shifokor header */}
      <Card>
        <CardContent className="flex items-center gap-5 py-5">
          <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="text-white text-xl font-bold">
              {doctor.firstName?.[0]}{doctor.lastName?.[0]}
            </span>
          </div>
          <div className="flex-1">
            <h2 className="text-xl font-bold text-foreground">
              Dr. {doctor.firstName} {doctor.lastName}
            </h2>
            <p className="text-sm text-muted-foreground">{doctor.email}</p>
            {doctor.phone && (
              <p className="text-sm text-muted-foreground">{doctor.phone}</p>
            )}
            <div className="flex flex-wrap gap-2 mt-2">
              {doctor.clinics?.map((c: any) => (
                <span key={c.clinicId} className="text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 px-2 py-0.5 rounded-full">
                  🏥 {c.clinic?.name}
                </span>
              ))}
            </div>
          </div>
          <Badge
            label={doctor.isActive ? "✅ Faol" : "🚫 Nofaol"}
            className={doctor.isActive
              ? "bg-green-100 text-green-700"
              : "bg-red-100 text-red-700"
            }
          />
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex border-b border-border gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="w-4 h-4" />{t.label}
          </button>
        ))}
      </div>

      {/* UMUMIY */}
      {tab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Jami bemorlar", value: stats.totalPatients, color: "text-blue-600", bg: "bg-blue-50 dark:bg-blue-900/20" },
              { label: "Jami qabullar", value: stats.totalAppointments, color: "text-green-600", bg: "bg-green-50 dark:bg-green-900/20" },
              { label: "Bugungi qabullar", value: stats.todayAppointments, color: "text-purple-600", bg: "bg-purple-50 dark:bg-purple-900/20" },
              { label: "Jami daromad", value: formatCurrency(stats.totalRevenue), color: "text-emerald-600", bg: "bg-emerald-50 dark:bg-emerald-900/20" },
            ].map((s) => (
              <div key={s.label} className={`${s.bg} rounded-xl p-4 text-center`}>
                <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
              </div>
            ))}
          </div>

          {/* Bugungi qabullar */}
          {appointments.today.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className="font-semibold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-primary" /> Bugungi qabullar
                </h3>
              </CardHeader>
              <div className="divide-y divide-border">
                {appointments.today.map((a: any) => (
                  <div key={a.id} className="flex items-center gap-4 px-5 py-3">
                    <div className="flex-1">
                      <p className="font-medium text-foreground text-sm">{a.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.patient?.fullName} · {new Date(a.startTime).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Kelayotgan qabullar */}
          {appointments.upcoming.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className="font-semibold flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-primary" /> Kelayotgan qabullar
                </h3>
              </CardHeader>
              <div className="divide-y divide-border">
                {appointments.upcoming.slice(0, 5).map((a: any) => (
                  <div key={a.id} className="flex items-center gap-4 px-5 py-3">
                    <div className="flex-1">
                      <p className="font-medium text-foreground text-sm">{a.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {a.patient?.fullName} · {formatDateTime(a.startTime)}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* BEMORLAR */}
      {tab === "patients" && (
        <Card>
          <CardHeader>
            <h3 className="font-semibold">Bemorlar ({patients.length})</h3>
          </CardHeader>
          {patients.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">Bemorlar yo'q</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {["To'liq ism", "Telefon", "Ro'yxatdan o'tgan"].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {patients.map((p: any) => (
                    <tr key={p.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 font-medium text-foreground">{p.fullName}</td>
                      <td className="px-4 py-3 text-muted-foreground">{p.phone}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(p.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* QABULLAR */}
      {tab === "appointments" && (
        <div className="space-y-4">
          {[
            { label: "🕐 Bugungi", list: appointments.today },
            { label: "📅 Kelayotgan", list: appointments.upcoming },
            { label: "✅ O'tgan", list: appointments.past },
          ].map(({ label, list }) => (
            <Card key={label}>
              <CardHeader>
                <h3 className="font-semibold">{label} ({list.length})</h3>
              </CardHeader>
              {list.length === 0 ? (
                <div className="py-6 text-center text-muted-foreground text-sm">Yo'q</div>
              ) : (
                <div className="divide-y divide-border">
                  {list.map((a: any) => (
                    <div key={a.id} className="flex items-center gap-4 px-5 py-3">
                      <div className="flex-1">
                        <p className="font-medium text-foreground text-sm">{a.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {a.patient?.fullName} · {formatDateTime(a.startTime)}
                        </p>
                      </div>
                      <StatusBadge status={a.status} />
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {/* DAVOLASHLAR */}
      {tab === "treatments" && (
        <Card>
          <CardHeader>
            <h3 className="font-semibold">Davolashlar ({treatments.length})</h3>
          </CardHeader>
          {treatments.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">Davolashlar yo'q</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {["Bemor", "Muolaja", "Tashxis", "Narxi", "Sana"].map((h) => (
                      <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {treatments.map((t: any) => (
                    <tr key={t.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3 text-foreground">{t.patient?.fullName}</td>
                      <td className="px-4 py-3 font-medium text-foreground">{t.procedure}</td>
                      <td className="px-4 py-3 text-muted-foreground">{t.diagnosis || "—"}</td>
                      <td className="px-4 py-3 font-semibold text-green-600">{formatCurrency(Number(t.price))}</td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      {/* TO'LOVLAR */}
      {tab === "payments" && (
        <Card>
          <CardHeader>
            <h3 className="font-semibold">To'lovlar ({payments.length})</h3>
          </CardHeader>
          {payments.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">To'lovlar yo'q</div>
          ) : (
            <div className="divide-y divide-border">
              {payments.map((p: any) => (
                <div key={p.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-lg bg-blue-100 dark:bg-blue-900/30">
                    {p.method === "CASH" ? "💵" : p.method === "CARD" ? "💳" : "🏦"}
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">
                      {p.patient?.fullName}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {METHOD_LABELS[p.method] || p.method} · {formatDate(p.createdAt)}
                    </p>
                  </div>
                  <p className="font-bold text-foreground">{formatCurrency(Number(p.amount))}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}