"use client";
import { useEffect, useState } from "react";
import {
  Calendar, CreditCard, Clock, Plus,
  ChevronRight, AlertCircle, CheckCircle,
  User, ChevronLeft, Phone, Mail,
} from "lucide-react";
import { useAuthStore } from "@/store/authStore";
import { appointmentService, billingService, userService, patientService } from "@/services";
import {
  Card, CardHeader, CardContent, StatusBadge,
  LoadingSpinner, Modal, Input, Button, Badge,
} from "@/components/ui";
import { formatDateTime, formatDate, formatCurrency, getApiError } from "@/utils";
import { Appointment, Payment } from "@/types";
import { UZ } from "@/utils/constants";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  format, addDays, startOfWeek, isSameDay,
  addWeeks, subWeeks, isBefore,
} from "date-fns";
import { tokenStorage } from "@/services/api";

const TIME_SLOTS = Array.from({ length: 20 }, (_, i) => {
  const hour = Math.floor(i / 2) + 8;
  const min = i % 2 === 0 ? "00" : "30";
  return `${String(hour).padStart(2, "0")}:${min}`;
});

const bookSchema = z.object({
  title: z.string().min(1, "Maqsad kiriting"),
  notes: z.string().optional(),
  slots: z.number().min(1).max(4).default(1),
});
type BookForm = z.infer<typeof bookSchema>;

const METHOD_LABELS: Record<string, string> = {
  CASH: "💵 Naqd", CARD: "💳 Karta",
  TRANSFER: "🏦 O'tkazma", INSURANCE: "🏥 Sug'urta",
};

const TABS = [
  { id: "home", label: "Bosh sahifa", icon: Clock },
  { id: "appointments", label: "Qabullar", icon: Calendar },
  { id: "payments", label: "To'lovlar", icon: CreditCard },
  { id: "profile", label: "Profil", icon: User },
];

const XORAZM_DISTRICTS = [
  "Urganch", "Xiva", "Hazorasp", "Shovot",
  "Yangiariq", "Gurlan", "Qo'shko'pir", "Xonqa", "Bog'ot",
];

export default function PatientHomePage() {
  const { user } = useAuthStore();
  const [tab, setTab] = useState("home");
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalDebt, setTotalDebt] = useState(0);
  const [totalPaid, setTotalPaid] = useState(0);

  // patientId — klinika bo'yicha map
  const [patientIdMap, setPatientIdMap] = useState<Record<string, string>>({});

  // Navbat olish state
  const [scheduleModal, setScheduleModal] = useState(false);
  const [bookingStep, setBookingStep] = useState<"district" | "clinic" | "doctor">("district");
  const [selectedDistrict, setSelectedDistrict] = useState("");
  const [districtClinics, setDistrictClinics] = useState<any[]>([]);
  const [selectedClinic, setSelectedClinic] = useState<any>(null);
  const [selectedDoctor, setSelectedDoctor] = useState<any>(null);
  const [clinicDoctors, setClinicDoctors] = useState<any[]>([]);
  const [weekStart, setWeekStart] = useState(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const [doctorSchedule, setDoctorSchedule] = useState<Appointment[]>([]);
  const [scheduleLoading, setScheduleLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<{ date: Date; time: string; slots: number } | null>(null);
  const [bookModal, setBookModal] = useState(false);

  const form = useForm<BookForm>({
    resolver: zodResolver(bookSchema),
    defaultValues: { slots: 1 },
  });

  useEffect(() => {
    if (user) loadAll();
  }, [user]);

  const loadAll = async () => {
    if (!user) return;
    setLoading(true);
    try {
      const allAppointments: Appointment[] = [];
      const allPayments: Payment[] = [];
      const idMap: Record<string, string> = {};

      // ✅ Barcha tumanlardan klinikalarni olish
      let allClinics: any[] = [];
      try {
        const results = await Promise.allSettled(
          XORAZM_DISTRICTS.map(d => userService.getClinicsByDistrict(d))
        );
        results.forEach(r => {
          if (r.status === "fulfilled") {
            const data = Array.isArray(r.value) ? r.value : r.value?.data || [];
            allClinics.push(...data);
          }
        });
        // Dublikat olib tashlash
        allClinics = allClinics.filter((c, i, arr) => arr.findIndex(x => x.id === c.id) === i);
      } catch {}

      // ✅ Har klinikada o'z bemor profilini topish
      await Promise.allSettled(
        allClinics.map(async (clinic) => {
          try {
            const orig = tokenStorage.getClinicId();
            tokenStorage.setClinicId(clinic.id);

            const pRes = await patientService.list({ limit: 200 });
            const patients = pRes?.data || [];
            const mine = patients.find((p: any) => p.userId === user?.id)
              || patients.find((p: any) => user?.phone && p.phone === user?.phone)
              || patients.find((p: any) => p.email && p.email === user?.email);

            if (mine) {
              idMap[clinic.id] = mine.id;

              // ✅ Bu klinikadagi qabullarni olish - patientId filter bilan
              const apptRes = await appointmentService.list({
                patientId: mine.id,
                limit: 200,
              }).catch(() => ({ data: [] }));
              allAppointments.push(...(apptRes?.data || []));

              // ✅ Bu klinikadagi to'lovlarni olish
              const payRes = await billingService.listPayments({
                patientId: mine.id,
                limit: 200,
              }).catch(() => ({ data: [] }));
              allPayments.push(...(payRes?.data || []));
            }

            if (orig) tokenStorage.setClinicId(orig);
          } catch {}
        })
      );

      // Dublikat olib tashlash
      const uniqueAppts = allAppointments.filter(
        (a, i, arr) => arr.findIndex(x => x.id === a.id) === i
      ).sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());

      const uniquePayments = allPayments.filter(
        (p, i, arr) => arr.findIndex(x => x.id === p.id) === i
      );

      setPatientIdMap(idMap);
      setAppointments(uniqueAppts);
      setPayments(uniquePayments);
      setTotalPaid(uniquePayments.filter(p => p.status === "PAID").reduce((s, p) => s + Number(p.amount), 0));

      // Qarzlar
      try {
        const debtRes = await billingService.listDebts({ limit: 200 });
        const debts = (debtRes as any)?.data || [];
        setTotalDebt(debts.filter((d: any) => !d.isPaid).reduce((s: number, d: any) => s + Number(d.remaining), 0));
      } catch {}

    } finally {
      setLoading(false);
    }
  };

  // Tuman bo'yicha klinikalar
  const loadClinicsByDistrict = async (district: string) => {
    try {
      const res = await userService.getClinicsByDistrict(district);
      setDistrictClinics(Array.isArray(res) ? res : res?.data || []);
    } catch {
      toast.error("Klinikalar yuklanmadi");
      setDistrictClinics([]);
    }
  };

  // Klinikadagi shifokorlar
  const loadDoctorsByClinic = async (clinicId: string) => {
    try {
      const orig = tokenStorage.getClinicId();
      tokenStorage.setClinicId(clinicId);
      const res = await userService.list({ clinicId, limit: 100 });
      const data = Array.isArray(res) ? res : res?.data || [];
      setClinicDoctors(data.filter((u: any) => u.role === "DOCTOR"));
      if (orig) tokenStorage.setClinicId(orig);
    } catch {
      toast.error("Shifokorlar yuklanmadi");
      setClinicDoctors([]);
    }
  };

  // Shifokor jadvalini ochish
  const openDoctorSchedule = async (doc: any) => {
    setSelectedDoctor(doc);
    setScheduleLoading(true);
    try {
      if (selectedClinic?.id) tokenStorage.setClinicId(selectedClinic.id);
      const res = await appointmentService.getDoctorSchedule(
        doc.id,
        format(weekStart, "yyyy-MM-dd")
      );
      setDoctorSchedule(Array.isArray(res) ? res : []);
    } catch {
      setDoctorSchedule([]);
    } finally {
      setScheduleLoading(false);
    }
  };

  const changeWeek = async (dir: "prev" | "next") => {
    const newWeek = dir === "next" ? addWeeks(weekStart, 1) : subWeeks(weekStart, 1);
    setWeekStart(newWeek);
    if (!selectedDoctor) return;
    setScheduleLoading(true);
    try {
      if (selectedClinic?.id) tokenStorage.setClinicId(selectedClinic.id);
      const res = await appointmentService.getDoctorSchedule(
        selectedDoctor.id,
        format(newWeek, "yyyy-MM-dd")
      );
      setDoctorSchedule(Array.isArray(res) ? res : []);
    } catch {
      setDoctorSchedule([]);
    } finally {
      setScheduleLoading(false);
    }
  };

  const isSlotBooked = (date: Date, time: string) => {
    const [h, m] = time.split(":").map(Number);
    const slotStart = new Date(date);
    slotStart.setHours(h, m, 0, 0);
    return doctorSchedule.some(a => {
      const aStart = new Date(a.startTime);
      const aEnd = new Date(a.endTime);
      return slotStart >= aStart && slotStart < aEnd &&
        !["CANCELLED", "NO_SHOW"].includes(a.status);
    });
  };

  const isPast = (date: Date, time: string) => {
    const [h, m] = time.split(":").map(Number);
    const slotDate = new Date(date);
    slotDate.setHours(h, m, 0, 0);
    return isBefore(slotDate, new Date());
  };

  const selectSlot = (date: Date, time: string) => {
    if (isSlotBooked(date, time) || isPast(date, time)) return;
    setSelectedSlot({ date, time, slots: 1 });
    form.reset({ slots: 1 });
    setBookModal(true);
  };

  // ✅ Klinika uchun patientId olish yoki yaratish
  const getOrCreatePatientId = async (clinicId: string): Promise<string> => {
    if (patientIdMap[clinicId]) return patientIdMap[clinicId];

    const orig = tokenStorage.getClinicId();
    tokenStorage.setClinicId(clinicId);

    try {
      const pRes = await patientService.list({ limit: 200 });
      const patients = pRes?.data || [];
      const mine = patients.find((p: any) => p.userId === user?.id)
        || patients.find((p: any) => user?.phone && p.phone === user?.phone)
        || patients.find((p: any) => p.email && p.email === user?.email);

      if (mine) {
        setPatientIdMap(prev => ({ ...prev, [clinicId]: mine.id }));
        return mine.id;
      }

      // Yangi bemor yaratish
      const newPatient = await patientService.create({
  fullName: `${user?.firstName} ${user?.lastName}`,
  phone: user?.phone || "00000000",
} as any);
      setPatientIdMap(prev => ({ ...prev, [clinicId]: newPatient.id }));
      return newPatient.id;
    } finally {
      if (orig) tokenStorage.setClinicId(orig);
    }
  };

  const onBook = async (data: BookForm) => {
    if (!selectedSlot || !selectedDoctor || !selectedClinic) {
      toast.error("Vaqt yoki shifokor tanlanmagan");
      return;
    }
    try {
      tokenStorage.setClinicId(selectedClinic.id);
      const currentPatientId = await getOrCreatePatientId(selectedClinic.id);

      const [h, m] = selectedSlot.time.split(":").map(Number);
      const startDate = new Date(selectedSlot.date);
      startDate.setHours(h, m, 0, 0);
      const endDate = new Date(startDate.getTime() + data.slots * 30 * 60 * 1000);

      await appointmentService.create({
        patientId: currentPatientId,
        doctorId: selectedDoctor.id,
        title: data.title,
        notes: data.notes,
        startTime: startDate.toISOString(),
        endTime: endDate.toISOString(),
      });

      toast.success("✅ Navbat muvaffaqiyatli band qilindi!");
      setBookModal(false);
      setScheduleModal(false);
      setSelectedDoctor(null);
      setBookingStep("district");
      form.reset();
      loadAll();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const resetBooking = () => {
    setScheduleModal(false);
    setBookingStep("district");
    setSelectedDistrict("");
    setSelectedClinic(null);
    setSelectedDoctor(null);
    setDistrictClinics([]);
    setClinicDoctors([]);
    setDoctorSchedule([]);
  };

  if (loading) return (
    <div className="flex items-center justify-center h-64">
      <LoadingSpinner />
    </div>
  );

  const now = new Date();

  // ✅ Qabullar 3 ga bo'lingan
  const todayAppts = appointments.filter(a =>
    isSameDay(new Date(a.startTime), now) &&
    !["CANCELLED", "NO_SHOW"].includes(a.status)
  );
  const upcoming = appointments.filter(a =>
    new Date(a.startTime) > now &&
    !isSameDay(new Date(a.startTime), now) &&
    !["CANCELLED", "NO_SHOW"].includes(a.status)
  );
  const past = appointments.filter(a =>
    new Date(a.startTime) < now ||
    ["COMPLETED", "CANCELLED", "NO_SHOW"].includes(a.status)
  ).filter(a => !todayAppts.find(t => t.id === a.id));

  const weekDays = Array.from({ length: 6 }, (_, i) => addDays(weekStart, i));
  const DAY_NAMES = ["Du", "Se", "Ch", "Pa", "Ju", "Sh"];

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Header */}
      <div className="bg-gradient-to-r from-blue-500 to-blue-700 rounded-2xl p-6 text-white">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center flex-shrink-0">
            <span className="font-bold text-lg">
              {user?.firstName?.[0]}{user?.lastName?.[0]}
            </span>
          </div>
          <div>
            <h1 className="text-xl font-bold">Salom, {user?.firstName}!</h1>
            <p className="text-blue-100 text-sm">Sizning tibbiy kabineting</p>
          </div>
        </div>
        {totalDebt > 0 && (
          <div className="bg-white/20 rounded-xl px-4 py-2 flex items-center gap-2 mb-3">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <p className="text-sm font-medium">Qoldiq qarz: {formatCurrency(totalDebt)}</p>
          </div>
        )}
        <button
          onClick={() => { resetBooking(); setScheduleModal(true); }}
          className="flex items-center gap-2 bg-white text-blue-700 font-semibold px-4 py-2 rounded-xl text-sm hover:bg-blue-50 transition-colors"
        >
          <Plus className="w-4 h-4" /> Navbat olish
        </button>
      </div>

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
            <t.icon className="w-4 h-4" />
            {t.label}
            {t.id === "appointments" && appointments.length > 0 && (
              <span className="bg-primary text-primary-foreground text-xs rounded-full px-1.5 min-w-[18px] text-center">
                {appointments.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* HOME TAB */}
      {tab === "home" && (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            <Card>
              <CardContent className="text-center py-4">
                <p className="text-2xl font-bold text-blue-600">{upcoming.length + todayAppts.length}</p>
                <p className="text-xs text-muted-foreground mt-1">Kelayotgan</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="text-center py-4">
                <p className="text-2xl font-bold text-green-600">
                  {past.filter(a => a.status === "COMPLETED").length}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Bajarilgan</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="text-center py-4">
                <p className="text-2xl font-bold text-foreground">{appointments.length}</p>
                <p className="text-xs text-muted-foreground mt-1">Jami</p>
              </CardContent>
            </Card>
          </div>

          {/* Qarz holati */}
          <Card>
            <CardContent className="flex items-center gap-4 py-4">
              {totalDebt > 0 ? (
                <>
                  <div className="p-2.5 bg-red-100 dark:bg-red-900/30 rounded-lg flex-shrink-0">
                    <AlertCircle className="w-5 h-5 text-red-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-foreground">Qoldiq qarz mavjud</p>
                    <p className="text-sm text-muted-foreground">Klinikaga murojaat qiling</p>
                  </div>
                  <p className="font-bold text-red-600">{formatCurrency(totalDebt)}</p>
                </>
              ) : (
                <>
                  <div className="p-2.5 bg-green-100 dark:bg-green-900/30 rounded-lg flex-shrink-0">
                    <CheckCircle className="w-5 h-5 text-green-600" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-foreground">Barcha to'lovlar amalga oshirilgan</p>
                    <p className="text-sm text-muted-foreground">To'langan: {formatCurrency(totalPaid)}</p>
                  </div>
                </>
              )}
            </CardContent>
          </Card>

          {/* Bugungi qabullar */}
          {todayAppts.length > 0 && (
            <Card>
              <CardHeader>
                <h3 className="font-semibold flex items-center gap-2">
                  <Clock className="w-4 h-4 text-orange-500" />
                  Bugungi qabullar
                  <span className="bg-orange-100 text-orange-700 text-xs px-2 py-0.5 rounded-full">
                    {todayAppts.length}
                  </span>
                </h3>
              </CardHeader>
              <div className="divide-y divide-border">
                {todayAppts.map((a) => (
                  <div key={a.id} className="flex items-center gap-3 px-5 py-3">
                    <div className="w-1 h-10 bg-orange-400 rounded-full flex-shrink-0" />
                    <div className="flex-1">
                      <p className="font-medium text-foreground text-sm">{a.title}</p>
                      <p className="text-xs text-muted-foreground">
                        Dr. {a.doctor.firstName} {a.doctor.lastName} ·{" "}
                        {new Date(a.startTime).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Kelayotgan qabullar */}
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-primary" />
                  Kelayotgan qabullar
                </h3>
                {upcoming.length > 3 && (
                  <button onClick={() => setTab("appointments")}
                    className="text-xs text-primary flex items-center gap-1 hover:underline">
                    Barchasi <ChevronRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            </CardHeader>
            <div className="divide-y divide-border">
              {upcoming.length === 0 ? (
                <div className="py-10 text-center">
                  <Calendar className="w-10 h-10 text-muted-foreground/30 mx-auto mb-2" />
                  <p className="text-muted-foreground text-sm">Kelayotgan qabullar yo'q</p>
                  <button
                    onClick={() => { resetBooking(); setScheduleModal(true); }}
                    className="mt-2 text-primary text-sm font-medium hover:underline"
                  >
                    + Navbat olish
                  </button>
                </div>
              ) : upcoming.slice(0, 3).map((a) => (
                <div key={a.id} className="flex items-center gap-3 px-5 py-3">
                  <div className="w-1 h-10 bg-blue-400 rounded-full flex-shrink-0" />
                  <div className="flex-1">
                    <p className="font-medium text-foreground text-sm">{a.title}</p>
                    <p className="text-xs text-muted-foreground">Dr. {a.doctor.firstName} {a.doctor.lastName}</p>
                    <p className="text-xs text-primary">{formatDateTime(a.startTime)}</p>
                  </div>
                  <StatusBadge status={a.status} />
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* APPOINTMENTS TAB */}
      {tab === "appointments" && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="font-semibold text-foreground">Barcha qabullar ({appointments.length})</h2>
            <Button size="sm" icon={<Plus className="w-4 h-4" />}
              onClick={() => { resetBooking(); setScheduleModal(true); }}>
              Navbat olish
            </Button>
          </div>

          {appointments.length === 0 ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Calendar className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-muted-foreground">Hali qabullar yo'q</p>
                <button onClick={() => { resetBooking(); setScheduleModal(true); }}
                  className="mt-2 text-primary text-sm font-medium hover:underline">
                  + Birinchi navbatni oling
                </button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* ✅ BUGUNGI */}
              {todayAppts.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-orange-600 uppercase tracking-wide mb-2 px-1">
                    🕐 Bugungi qabullar ({todayAppts.length})
                  </p>
                  <Card>
                    <div className="divide-y divide-border">
                      {todayAppts.map((a) => (
                        <div key={a.id} className="flex items-center gap-3 px-5 py-3">
                          <div className="w-1 h-10 bg-orange-400 rounded-full flex-shrink-0" />
                          <div className="flex-1">
                            <p className="font-medium text-foreground text-sm">{a.title}</p>
                            <p className="text-xs text-muted-foreground">
                              Dr. {a.doctor.firstName} {a.doctor.lastName} ·{" "}
                              {new Date(a.startTime).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}

              {/* ✅ REJALASHTIRILGAN */}
              {upcoming.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-blue-600 uppercase tracking-wide mb-2 px-1">
                    📅 Rejalashtirilgan qabullar ({upcoming.length})
                  </p>
                  <Card>
                    <div className="divide-y divide-border">
                      {upcoming.map((a) => (
                        <div key={a.id} className="flex items-center gap-3 px-5 py-3">
                          <div className="w-1 h-10 bg-blue-400 rounded-full flex-shrink-0" />
                          <div className="flex-1">
                            <p className="font-medium text-foreground text-sm">{a.title}</p>
                            <p className="text-xs text-muted-foreground">
                              Dr. {a.doctor.firstName} {a.doctor.lastName}
                            </p>
                            <p className="text-xs text-primary">{formatDateTime(a.startTime)}</p>
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}

              {/* ✅ O'TGAN */}
              {past.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2 px-1">
                    ✅ O'tgan qabullar ({past.length})
                  </p>
                  <Card>
                    <div className="divide-y divide-border">
                      {past.map((a) => (
                        <div key={a.id} className="flex items-center gap-3 px-5 py-3 opacity-70">
                          <div className="w-1 h-10 bg-gray-300 dark:bg-gray-600 rounded-full flex-shrink-0" />
                          <div className="flex-1">
                            <p className="font-medium text-foreground text-sm">{a.title}</p>
                            <p className="text-xs text-muted-foreground">
                              Dr. {a.doctor.firstName} {a.doctor.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">{formatDateTime(a.startTime)}</p>
                          </div>
                          <StatusBadge status={a.status} />
                        </div>
                      ))}
                    </div>
                  </Card>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* PAYMENTS TAB */}
      {tab === "payments" && (
        <div className="space-y-4">
          <h2 className="font-semibold text-foreground">To'lovlar tarixi</h2>
          <div className="grid grid-cols-2 gap-3">
            <Card>
              <CardContent className="text-center py-4">
                <p className="text-xl font-bold text-green-600">{formatCurrency(totalPaid)}</p>
                <p className="text-xs text-muted-foreground mt-1">Jami to'langan</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="text-center py-4">
                <p className={`text-xl font-bold ${totalDebt > 0 ? "text-red-600" : "text-green-600"}`}>
                  {totalDebt > 0 ? formatCurrency(totalDebt) : "✅ Yo'q"}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Qoldiq qarz</p>
              </CardContent>
            </Card>
          </div>
          <Card>
            <CardHeader><h3 className="font-semibold">To'lovlar</h3></CardHeader>
            <div className="divide-y divide-border">
              {payments.length === 0 ? (
                <div className="py-12 text-center">
                  <CreditCard className="w-12 h-12 text-muted-foreground/30 mx-auto mb-3" />
                  <p className="text-muted-foreground text-sm">To'lovlar yo'q</p>
                </div>
              ) : payments.map((p) => (
                <div key={p.id} className="flex items-center gap-4 px-5 py-3">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">{METHOD_LABELS[p.method] || p.method}</p>
                    <p className="text-xs text-muted-foreground">{p.description || "—"}</p>
                    <p className="text-xs text-muted-foreground">
                      {p.paidAt ? formatDate(p.paidAt) : formatDate(p.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-foreground">{formatCurrency(Number(p.amount))}</p>
                    <Badge
                      label={p.status === "PAID" ? "✅ To'langan" : p.status === "PARTIAL" ? "⚠️ Qisman" : "⏳ Kutilmoqda"}
                      className={p.status === "PAID"
                        ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                        : "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                      }
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* PROFILE TAB */}
      {tab === "profile" && (
        <div className="space-y-4">
          <h2 className="font-semibold text-foreground">Mening profilim</h2>
          <Card>
            <CardContent className="py-6">
              <div className="flex flex-col items-center mb-6">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center mb-3">
                  <span className="text-white text-2xl font-bold">
                    {user?.firstName?.[0]}{user?.lastName?.[0]}
                  </span>
                </div>
                <h3 className="font-semibold text-foreground text-lg">
                  {user?.firstName} {user?.lastName}
                </h3>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
                {Object.keys(patientIdMap).length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {Object.keys(patientIdMap).length} ta klinikada ro'yxatdan o'tilgan
                  </p>
                )}
              </div>
              <div className="space-y-3">
                {user?.phone && (
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                    <Phone className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <span className="text-sm text-foreground">{user.phone}</span>
                  </div>
                )}
                {user?.email && (
                  <div className="flex items-center gap-3 p-3 bg-muted/30 rounded-lg">
                    <Mail className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                    <span className="text-sm text-foreground">{user.email}</span>
                  </div>
                )}
              </div>
              <div className="mt-4 pt-4 border-t border-border">
                <button
                  onClick={() => window.location.href = "/dashboard/settings"}
                  className="w-full flex items-center justify-center gap-2 py-2.5 border border-input rounded-lg text-sm text-foreground hover:bg-accent transition-colors"
                >
                  Profilni tahrirlash
                </button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* NAVBAT OLISH MODAL — 3 BOSQICH */}
      <Modal
        open={scheduleModal && !selectedDoctor}
        onClose={resetBooking}
        title={
          bookingStep === "district" ? "🗺️ Tumanni tanlang" :
          bookingStep === "clinic" ? "🏥 Klinikani tanlang" :
          "👨‍⚕️ Shifokorni tanlang"
        }
        size="md"
      >
        <div className="space-y-3">
          {/* Progress */}
          <div className="flex items-center gap-2 mb-4">
            {["district", "clinic", "doctor"].map((s, i) => (
              <div key={s} className="flex items-center gap-2 flex-1">
                <div className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 ${
                  bookingStep === s ? "bg-primary text-primary-foreground" :
                  ["district", "clinic", "doctor"].indexOf(bookingStep) > i
                    ? "bg-green-500 text-white" : "bg-muted text-muted-foreground"
                }`}>
                  {["district", "clinic", "doctor"].indexOf(bookingStep) > i ? "✓" : i + 1}
                </div>
                {i < 2 && (
                  <div className={`flex-1 h-0.5 ${
                    ["district", "clinic", "doctor"].indexOf(bookingStep) > i ? "bg-green-500" : "bg-muted"
                  }`} />
                )}
              </div>
            ))}
          </div>

          {/* Step 1: Tuman */}
          {bookingStep === "district" && (
            <>
              <p className="text-sm text-muted-foreground mb-2">
                Xorazm viloyatining qaysi tumanidan qabulga yozilmoqchisiz?
              </p>
              {XORAZM_DISTRICTS.map((district) => (
                <button key={district}
                  onClick={async () => {
                    setSelectedDistrict(district);
                    await loadClinicsByDistrict(district);
                    setBookingStep("clinic");
                  }}
                  className="w-full flex items-center justify-between p-3.5 rounded-xl border border-border hover:border-primary hover:bg-primary/5 transition-colors text-left"
                >
                  <span className="font-medium text-foreground">📍 {district}</span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground" />
                </button>
              ))}
            </>
          )}

          {/* Step 2: Klinika */}
          {bookingStep === "clinic" && (
            <>
              <button
                onClick={() => { setBookingStep("district"); setDistrictClinics([]); }}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2"
              >
                <ChevronLeft className="w-4 h-4" /> {selectedDistrict}
              </button>
              {districtClinics.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">Bu tumanda klinikalar topilmadi</p>
                </div>
              ) : districtClinics.map((clinic) => (
                <button key={clinic.id}
                  onClick={async () => {
                    setSelectedClinic(clinic);
                    await loadDoctorsByClinic(clinic.id);
                    setBookingStep("doctor");
                  }}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border border-border hover:border-primary hover:bg-primary/5 transition-colors text-left"
                >
                  <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-600 text-sm">🏥</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-foreground">{clinic.name}</p>
                    {clinic.address && <p className="text-xs text-muted-foreground">📍 {clinic.address}</p>}
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </button>
              ))}
            </>
          )}

          {/* Step 3: Shifokor */}
          {bookingStep === "doctor" && (
            <>
              <button
                onClick={() => { setBookingStep("clinic"); setClinicDoctors([]); }}
                className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-2"
              >
                <ChevronLeft className="w-4 h-4" /> {selectedClinic?.name}
              </button>
              {clinicDoctors.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-muted-foreground">Bu klinikada shifokorlar topilmadi</p>
                </div>
              ) : clinicDoctors.map((doc) => (
                <button key={doc.id}
                  onClick={() => openDoctorSchedule(doc)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl border border-border hover:border-primary hover:bg-primary/5 transition-colors text-left"
                >
                  <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-700 rounded-full flex items-center justify-center flex-shrink-0">
                    <span className="text-white font-bold">{doc.firstName[0]}{doc.lastName[0]}</span>
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold text-foreground">Dr. {doc.firstName} {doc.lastName}</p>
                    <p className="text-xs text-muted-foreground">Stomatolog</p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </button>
              ))}
            </>
          )}
        </div>
      </Modal>

      {/* JADVAL MODAL */}
      <Modal
        open={scheduleModal && !!selectedDoctor}
        onClose={() => { setSelectedDoctor(null); }}
        title={selectedDoctor ? `Dr. ${selectedDoctor.firstName} ${selectedDoctor.lastName}` : ""}
        size="xl"
      >
        <div className="space-y-4">
          <button onClick={() => setSelectedDoctor(null)}
            className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ChevronLeft className="w-4 h-4" /> Shifokorlar ro'yxatiga
          </button>
          <div className="flex items-center justify-between">
            <button onClick={() => changeWeek("prev")}
              className="p-2 rounded-lg border border-border hover:bg-accent">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-center">
              <p className="font-semibold text-sm">
                {format(weekStart, "dd MMM")} — {format(addDays(weekStart, 5), "dd MMM yyyy")}
              </p>
              <p className="text-xs text-muted-foreground">Yashil joyni bosib navbat oling</p>
            </div>
            <button onClick={() => changeWeek("next")}
              className="p-2 rounded-lg border border-border hover:bg-accent">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex gap-4 text-xs">
            {[["bg-green-500", "Bo'sh"], ["bg-red-400", "Band"], ["bg-gray-300", "O'tgan"]].map(([color, label]) => (
              <div key={label} className="flex items-center gap-1.5">
                <div className={`w-3 h-3 rounded-full ${color} dark:${color}`} />
                <span className="text-muted-foreground">{label}</span>
              </div>
            ))}
          </div>

          {scheduleLoading ? <LoadingSpinner /> : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr>
                    <th className="w-14 p-1 text-muted-foreground text-left sticky left-0 bg-card">Vaqt</th>
                    {weekDays.map((day, i) => (
                      <th key={i} className={`p-1 text-center min-w-[65px] ${isSameDay(day, new Date()) ? "text-primary" : "text-muted-foreground"}`}>
                        <div>{DAY_NAMES[i]}</div>
                        <div className={`w-7 h-7 mx-auto rounded-full flex items-center justify-center font-bold ${isSameDay(day, new Date()) ? "bg-primary text-primary-foreground" : ""}`}>
                          {format(day, "d")}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {TIME_SLOTS.map((time) => (
                    <tr key={time} className="border-t border-border/50">
                      <td className="p-1 text-muted-foreground sticky left-0 bg-card">{time}</td>
                      {weekDays.map((day, di) => {
                        const booked = isSlotBooked(day, time);
                        const past = isPast(day, time);
                        return (
                          <td key={di} className="p-0.5">
                            <button
                              onClick={() => selectSlot(day, time)}
                              disabled={booked || past}
                              className={`w-full h-7 rounded text-xs font-medium transition-all ${
                                booked ? "bg-red-100 dark:bg-red-900/30 text-red-600 cursor-not-allowed" :
                                past ? "bg-gray-100 dark:bg-gray-800 text-gray-400 cursor-not-allowed" :
                                "bg-green-100 dark:bg-green-900/30 text-green-700 hover:bg-green-200 cursor-pointer"
                              }`}
                            >
                              {booked ? "✕" : past ? "—" : "✓"}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Modal>

      {/* NAVBAT BAND QILISH MODAL */}
      <Modal open={bookModal} onClose={() => setBookModal(false)} title="Navbat band qilish" size="sm">
        {selectedSlot && selectedDoctor && (
          <div className="space-y-4">
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-xl p-4">
              <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                📅 {format(selectedSlot.date, "dd MMMM yyyy")} — {selectedSlot.time}
              </p>
              <p className="text-xs text-blue-600 mt-1">Dr. {selectedDoctor.firstName} {selectedDoctor.lastName}</p>
              {selectedClinic && <p className="text-xs text-blue-600 mt-0.5">🏥 {selectedClinic.name}</p>}
            </div>

            <form onSubmit={form.handleSubmit(onBook)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Qabul davomiyligi</label>
                <div className="flex gap-2">
                  {[1, 2, 3, 4].map((n) => (
                    <button key={n} type="button" onClick={() => form.setValue("slots", n)}
                      className={`flex-1 py-2 rounded-lg border text-xs font-medium transition-colors ${
                        form.watch("slots") === n
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input hover:bg-accent"
                      }`}>
                      {n * 30} daq
                    </button>
                  ))}
                </div>
              </div>

              <Input
                label="Qabul maqsadi *"
                {...form.register("title")}
                placeholder="Masalan: Tish og'rig'i, tekshiruv..."
                error={form.formState.errors.title?.message}
              />

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Izoh (ixtiyoriy)</label>
                <textarea {...form.register("notes")} rows={2}
                  placeholder="Qo'shimcha ma'lumot..."
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none text-sm"
                />
              </div>

              <div className="bg-yellow-50 dark:bg-yellow-900/20 border border-yellow-200 dark:border-yellow-800 rounded-lg p-3 text-xs text-yellow-700 dark:text-yellow-400">
                💡 Navbat band qilinganidan so'ng shifokor tasdiqlaydi.
              </div>

              <div className="flex gap-3">
                <Button type="button" variant="outline" onClick={() => setBookModal(false)} className="flex-1">
                  {UZ.cancel}
                </Button>
                <Button type="submit" loading={form.formState.isSubmitting} className="flex-1">
                  Band qilish
                </Button>
              </div>
            </form>
          </div>
        )}
      </Modal>
    </div>
  );
}