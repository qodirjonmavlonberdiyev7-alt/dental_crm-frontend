"use client";
import { useEffect, useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Calendar, List, Search, X } from "lucide-react";
import { toast } from "sonner";
import {
  PageHeader, Button, Input, Select, Modal,
  StatusBadge, EmptyState, LoadingSpinner, Pagination, Card,
} from "@/components/ui";
import { appointmentService, patientService, userService } from "@/services";
import { Appointment } from "@/types";
import { UZ } from "@/utils/constants";
import { formatDateTime, getApiError } from "@/utils";

const schema = z.object({
  patientId: z.string().min(1, UZ.required),
  doctorId: z.string().min(1, UZ.required),
  title: z.string().min(1, UZ.required),
  startTime: z.string().min(1, UZ.required),
  endTime: z.string().min(1, UZ.required),
  notes: z.string().optional(),
  serviceId: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

const STATUS_OPTIONS = [
  { value: "", label: "Barchasi" },
  { value: "PENDING", label: UZ.PENDING },
  { value: "CONFIRMED", label: UZ.CONFIRMED },
  { value: "IN_PROGRESS", label: UZ.IN_PROGRESS },
  { value: "COMPLETED", label: UZ.COMPLETED },
  { value: "CANCELLED", label: UZ.CANCELLED },
];

export default function AppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editAppt, setEditAppt] = useState<Appointment | null>(null);
  const [cancelId, setCancelId] = useState<string | null>(null);
  const [patients, setPatients] = useState<{ value: string; label: string }[]>([]);
  const [doctors, setDoctors] = useState<{ value: string; label: string }[]>([]);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await appointmentService.list({
        page, limit: 20,
        status: statusFilter || undefined,
        dateFrom: dateFilter || undefined,
        dateTo: dateFilter || undefined,
      });
      setAppointments(res.data);
      setMeta(res.meta);
    } catch { toast.error(UZ.somethingWentWrong); }
    finally { setLoading(false); }
  }, [page, statusFilter, dateFilter]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    Promise.all([
      patientService.list({ limit: 100 }),
      userService.list({ limit: 100 }),
    ]).then(([pts, usrs]) => {
      setPatients(pts.data.map((p: any) => ({ value: p.id, label: `${p.fullName} (${p.phone})` })));
      setDoctors(usrs.data.filter((u: any) => u.role === "DOCTOR").map((u: any) => ({
        value: u.id, label: `Dr. ${u.firstName} ${u.lastName}`,
      })));
    }).catch(() => {});
  }, []);

  const openAdd = () => { reset({}); setEditAppt(null); setModalOpen(true); };

  const onSubmit = async (data: FormData) => {
    try {
      if (editAppt) {
        await appointmentService.update(editAppt.id, data);
        toast.success("Qabul yangilandi");
      } else {
        await appointmentService.create(data);
        toast.success("Yangi qabul qo'shildi");
      }
      setModalOpen(false);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const handleCancel = async () => {
    if (!cancelId) return;
    try {
      await appointmentService.update(cancelId, { status: "CANCELLED", cancelReason: "Administrator tomonidan bekor qilindi" });
      toast.success("Qabul bekor qilindi");
      setCancelId(null);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  return (
    <div>
      <PageHeader
        title={UZ.appointmentList}
        subtitle={`Jami ${meta.total} ta qabul`}
        action={<Button icon={<Plus className="w-4 h-4" />} onClick={openAdd}>{UZ.addAppointment}</Button>}
      />

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <Select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          options={STATUS_OPTIONS}
          placeholder="Holat bo'yicha"
          className="w-44"
        />
        <Input
          type="date"
          value={dateFilter}
          onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
          className="w-44"
        />
        {(statusFilter || dateFilter) && (
          <Button variant="ghost" size="sm" icon={<X className="w-4 h-4" />}
            onClick={() => { setStatusFilter(""); setDateFilter(""); }}>
            Filterni tozalash
          </Button>
        )}
      </div>

      {/* Table */}
      <Card>
        {loading ? <LoadingSpinner /> : appointments.length === 0 ? (
          <EmptyState icon={<Calendar className="w-12 h-12" />} title={UZ.noAppointments}
            action={<Button icon={<Plus className="w-4 h-4" />} onClick={openAdd}>{UZ.addAppointment}</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {["Bemor", "Shifokor", "Sarlavha", "Boshlanish", "Tugash", "Holat", "Amallar"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {appointments.map((a) => (
                  <tr key={a.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3 font-medium text-foreground">{a.patient.fullName}</td>
                    <td className="px-4 py-3 text-muted-foreground">Dr. {a.doctor.lastName}</td>
                    <td className="px-4 py-3 text-muted-foreground">{a.title}</td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                      {new Date(a.startTime).toLocaleString("uz-UZ", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                      {new Date(a.endTime).toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td className="px-4 py-3"><StatusBadge status={a.status} /></td>
                    <td className="px-4 py-3">
                      {a.status !== "CANCELLED" && a.status !== "COMPLETED" && (
                        <button onClick={() => setCancelId(a.id)}
                          className="text-xs text-destructive hover:underline">
                          Bekor qilish
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 pb-4">
              <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} limit={meta.limit} onPage={setPage} />
            </div>
          </div>
        )}
      </Card>

      {/* Add modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={UZ.addAppointment} size="lg">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Select label={`${UZ.patient} *`} {...register("patientId")} options={patients}
            placeholder="Bemor tanlang" error={errors.patientId?.message} />
          <Select label={`${UZ.doctor} *`} {...register("doctorId")} options={doctors}
            placeholder="Shifokor tanlang" error={errors.doctorId?.message} />
          <Input label={`${UZ.appointmentTitle} *`} {...register("title")} placeholder="Masalan: Dastlabki ko'rik" error={errors.title?.message} />
          <div className="grid grid-cols-2 gap-4">
            <Input label={`${UZ.startTime} *`} {...register("startTime")} type="datetime-local" error={errors.startTime?.message} />
            <Input label={`${UZ.endTime} *`} {...register("endTime")} type="datetime-local" error={errors.endTime?.message} />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Izoh</label>
            <textarea {...register("notes")} rows={2} className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} className="flex-1">{UZ.cancel}</Button>
            <Button type="submit" loading={isSubmitting} className="flex-1">{UZ.save}</Button>
          </div>
        </form>
      </Modal>

      {/* Cancel confirm */}
      <Modal open={!!cancelId} onClose={() => setCancelId(null)} title="Qabulni bekor qilish" size="sm">
        <p className="text-muted-foreground text-sm mb-5">Qabulni bekor qilmoqchimisiz?</p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setCancelId(null)} className="flex-1">{UZ.cancel}</Button>
          <Button variant="destructive" onClick={handleCancel} className="flex-1">Bekor qilish</Button>
        </div>
      </Modal>
    </div>
  );
}
