"use client";
import { useState } from "react";
import { BarChart, Bar, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from "recharts";
import { BarChart3, TrendingUp, Users, Stethoscope, Loader2 } from "lucide-react";
import { reportService } from "@/services";
import { RevenueReport, PatientStatsReport, DoctorPerformanceReport } from "@/types";
import { Button, Input, Select, Card, CardHeader, CardContent, StatCard, LoadingSpinner } from "@/components/ui";
import { formatCurrency, startOfMonth, today } from "@/utils";
import { UZ } from "@/utils/constants";
import { toast } from "sonner";

const COLORS = ["#3b82f6", "#22c55e", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4"];

const TABS = [
  { id: "revenue", label: UZ.revenueReport, icon: TrendingUp },
  { id: "patients", label: UZ.patientReport, icon: Users },
  { id: "doctors", label: UZ.doctorReport, icon: Stethoscope },
];

export default function ReportsPage() {
  const [tab, setTab] = useState("revenue");
  const [from, setFrom] = useState(startOfMonth());
  const [to, setTo] = useState(today());
  const [groupBy, setGroupBy] = useState("day");
  const [loading, setLoading] = useState(false);
  const [revenue, setRevenue] = useState<RevenueReport | null>(null);
  const [patients, setPatients] = useState<PatientStatsReport | null>(null);
  const [doctors, setDoctors] = useState<DoctorPerformanceReport | null>(null);

  const generate = async () => {
    setLoading(true);
    try {
      if (tab === "revenue") {
        const data = await reportService.revenue(from, to, groupBy);
        setRevenue(data);
      } else if (tab === "patients") {
        const data = await reportService.patients(from, to);
        setPatients(data);
      } else {
        const data = await reportService.doctors(from, to);
        setDoctors(data);
      }
    } catch { toast.error("Hisobot yaratishda xatolik"); }
    finally { setLoading(false); }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">{UZ.reports}</h1>
        <p className="text-muted-foreground text-sm mt-1">Klinika statistikasi va tahlil</p>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-border gap-1">
        {TABS.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}>
            <t.icon className="w-4 h-4" />{t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="flex flex-wrap items-end gap-4">
          <Input label={UZ.dateFrom} type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-44" />
          <Input label={UZ.dateTo} type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-44" />
          {tab === "revenue" && (
            <Select label={UZ.groupBy} value={groupBy} onChange={(e) => setGroupBy(e.target.value)}
              options={[{ value: "day", label: UZ.byDay }, { value: "week", label: UZ.byWeek }, { value: "month", label: UZ.byMonth }]}
              className="w-36"
            />
          )}
          <Button onClick={generate} loading={loading} icon={<BarChart3 className="w-4 h-4" />}>
            {UZ.generate}
          </Button>
        </CardContent>
      </Card>

      {/* Revenue report */}
      {tab === "revenue" && revenue && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title={UZ.totalRevenue} value={formatCurrency(revenue.totalRevenue)}
              icon={<TrendingUp className="w-5 h-5" />} color="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" />
            <StatCard title={UZ.transactions} value={`${revenue.transactionCount} ta`}
              icon={<BarChart3 className="w-5 h-5" />} color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" />
            <StatCard title={UZ.outstandingDebt} value={formatCurrency(Number(revenue.outstandingDebt))}
              icon={<TrendingUp className="w-5 h-5" />} color="bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400" />
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
            <Card className="xl:col-span-2">
              <CardHeader><h3 className="font-semibold">Daromad dinamikasi</h3></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <AreaChart data={revenue.byPeriod}>
                    <defs>
                      <linearGradient id="grad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                        <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} />
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Area type="monotone" dataKey="revenue" stroke="#3b82f6" fill="url(#grad)" strokeWidth={2} name="Daromad" />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><h3 className="font-semibold">To'lov usullari</h3></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={250}>
                  <PieChart>
                    <Pie data={Object.entries(revenue.byMethod).map(([name, value]) => ({ name: UZ[name as keyof typeof UZ] || name, value }))}
                      cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value">
                      {Object.keys(revenue.byMethod).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v: number) => formatCurrency(v)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Patient report */}
      {tab === "patients" && patients && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <StatCard title="Jami bemorlar" value={patients.totalPatients} icon={<Users className="w-5 h-5" />} color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" />
            <StatCard title="Yangi bemorlar" value={patients.newPatients} icon={<Users className="w-5 h-5" />} color="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" />
            <StatCard title="Faol bemorlar" value={patients.activePatients} icon={<Users className="w-5 h-5" />} color="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400" />
            <StatCard title="Qaytish foizi" value={patients.retentionRate} icon={<TrendingUp className="w-5 h-5" />} color="bg-orange-100 text-orange-600 dark:bg-orange-900/30 dark:text-orange-400" />
          </div>
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
            <Card>
              <CardHeader><h3 className="font-semibold">Jinsi bo'yicha</h3></CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={patients.byGender.map((g) => ({ name: g.gender === "male" ? "Erkak" : g.gender === "female" ? "Ayol" : "Boshqa", count: g.count }))}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Bemorlar" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><h3 className="font-semibold">Ko'p tashrif buyuruvchilar</h3></CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {patients.topPatientsByVisits.map((p, i) => (
                    <div key={p.id} className="flex items-center gap-3">
                      <span className="w-6 text-sm font-bold text-muted-foreground">{i + 1}</span>
                      <div className="flex-1">
                        <p className="text-sm font-medium text-foreground">{p.fullName}</p>
                        <div className="w-full bg-muted rounded-full h-1.5 mt-1">
                          <div className="bg-primary h-1.5 rounded-full"
                            style={{ width: `${(p._count.appointments / patients.topPatientsByVisits[0]?._count.appointments) * 100}%` }} />
                        </div>
                      </div>
                      <span className="text-sm text-muted-foreground">{p._count.appointments} ta</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* Doctor report */}
      {tab === "doctors" && doctors && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard title="Jami qabullar" value={doctors.totals.appointments} icon={<BarChart3 className="w-5 h-5" />} color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" />
            <StatCard title="Jami davolashlar" value={doctors.totals.treatments} icon={<Stethoscope className="w-5 h-5" />} color="bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400" />
            <StatCard title="Jami daromad" value={formatCurrency(doctors.totals.revenue)} icon={<TrendingUp className="w-5 h-5" />} color="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400" />
          </div>
          <Card>
            <CardHeader><h3 className="font-semibold">Shifokorlar reytingi</h3></CardHeader>
            <div className="divide-y divide-border">
              {doctors.doctors.map((d, i) => (
                <div key={d.doctor.id} className="flex items-center gap-4 px-5 py-4">
                  <span className="text-2xl font-bold text-muted-foreground/40 w-8">{i + 1}</span>
                  <div className="flex-1">
                    <p className="font-medium text-foreground">{d.doctor.name}</p>
                    <p className="text-xs text-muted-foreground">{d.appointments} qabul · {d.treatments} davolash · {d.completionRate} bajarilgan</p>
                  </div>
                  <p className="font-bold text-green-600">{formatCurrency(d.revenue)}</p>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* Prompt when no data */}
      {!loading && !revenue && !patients && !doctors && (
        <Card>
          <CardContent className="py-16 text-center">
            <BarChart3 className="w-12 h-12 text-muted-foreground/40 mx-auto mb-4" />
            <p className="text-muted-foreground">Hisobot ko'rish uchun sana tanlang va "Hisobot yaratish" tugmasini bosing</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
