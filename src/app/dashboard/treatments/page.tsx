"use client";
import { useEffect, useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import {
  PageHeader, Button, Input, Select, Modal,
  EmptyState, LoadingSpinner, Pagination, Card,
} from "@/components/ui";
import { treatmentService, patientService } from "@/services";
import { Treatment } from "@/types";
import { UZ } from "@/utils/constants";
import { formatCurrency, formatDate, getApiError } from "@/utils";

const schema = z.object({
  patientId: z.string().min(1, UZ.required),
  toothNumber: z.number().min(1).max(32).optional(),
  procedure: z.string().min(1, UZ.required),
  diagnosis: z.string().optional(),
  notes: z.string().optional(),
  price: z.number({ invalid_type_error: UZ.required }).positive(),
});
type FormData = z.infer<typeof schema>;

export default function TreatmentsPage() {
  const [treatments, setTreatments] = useState<Treatment[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [selectedPatient, setSelectedPatient] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [patients, setPatients] = useState<{ value: string; label: string }[]>([]);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  useEffect(() => {
    patientService.list({ limit: 100 }).then((res) =>
      setPatients(res.data.map((p: any) => ({ value: p.id, label: `${p.fullName} (${p.phone})` })))
    ).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    if (!selectedPatient) { setLoading(false); return; }
    setLoading(true);
    try {
      const res = await treatmentService.listByPatient(selectedPatient, { page, limit: 20 });
      setTreatments(res.data);
      setMeta(res.meta);
    } catch { toast.error(UZ.somethingWentWrong); }
    finally { setLoading(false); }
  }, [selectedPatient, page]);

  useEffect(() => { load(); }, [load]);

  const onSubmit = async (data: FormData) => {
    try {
      await treatmentService.create(data);
      toast.success("Davolash yozuvi qo'shildi");
      setModalOpen(false);
      reset({});
      if (data.patientId === selectedPatient) load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  return (
    <div>
      <PageHeader
        title={UZ.treatmentList}
        action={<Button icon={<Plus className="w-4 h-4" />} onClick={() => { reset({}); setModalOpen(true); }}>{UZ.addTreatment}</Button>}
      />

      {/* Patient filter */}
      <div className="mb-4">
        <Select
          value={selectedPatient}
          onChange={(e) => { setSelectedPatient(e.target.value); setPage(1); }}
          options={patients}
          placeholder="Bemor tanlang (davolashlarni ko'rish uchun)"
          className="max-w-sm"
        />
      </div>

      <Card>
        {!selectedPatient ? (
          <EmptyState
            icon={<Stethoscope className="w-12 h-12" />}
            title="Bemor tanlang"
            description="Davolash tarixini ko'rish uchun bemorni tanlang"
          />
        ) : loading ? <LoadingSpinner /> : treatments.length === 0 ? (
          <EmptyState icon={<Stethoscope className="w-12 h-12" />} title={UZ.noTreatments}
            action={<Button icon={<Plus className="w-4 h-4" />} onClick={() => setModalOpen(true)}>{UZ.addTreatment}</Button>}
          />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-border">
                  {["Tish", "Muolaja", "Tashxis", "Shifokor", "Narxi", "Sana"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{h}</th>
                  ))}
                </tr></thead>
                <tbody className="divide-y divide-border">
                  {treatments.map((t) => (
                    <tr key={t.id} className="hover:bg-muted/30">
                      <td className="px-4 py-3">
                        {t.toothNumber ? (
                          <span className="w-8 h-8 rounded-full bg-primary/10 text-primary font-bold text-xs flex items-center justify-center">
                            {t.toothNumber}
                          </span>
                        ) : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className="px-4 py-3 font-medium text-foreground">{t.procedure}</td>
                      <td className="px-4 py-3 text-muted-foreground">{t.diagnosis || "—"}</td>
                      <td className="px-4 py-3 text-muted-foreground">Dr. {t.doctor.lastName}</td>
                      <td className="px-4 py-3 font-semibold text-green-600">{formatCurrency(t.price)}</td>
                      <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">{formatDate(t.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="px-4 pb-4">
              <Pagination page={meta.page} totalPages={meta.totalPages} total={meta.total} limit={meta.limit} onPage={setPage} />
            </div>
          </>
        )}
      </Card>

      {/* Add modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={UZ.addTreatment} size="lg">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Select label={`${UZ.patient} *`} {...register("patientId")} options={patients}
            placeholder="Bemor tanlang" error={errors.patientId?.message} />
          <div className="grid grid-cols-2 gap-4">
            <Input label="Tish raqami (1-32)" type="number" {...register("toothNumber", { valueAsNumber: true })}
              placeholder="16" min={1} max={32} />
            <Input label={`${UZ.price} (so'm) *`} type="number" {...register("price", { valueAsNumber: true })}
              error={errors.price?.message} placeholder="150000" />
          </div>
          <Input label={`${UZ.procedure} *`} {...register("procedure")} error={errors.procedure?.message}
            placeholder="Kanal davolash, plomba qo'yish..." />
          <Input label={UZ.diagnosis} {...register("diagnosis")} placeholder="Pulpit, karies..." />
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">{UZ.treatmentNotes}</label>
            <textarea {...register("notes")} rows={3}
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none" />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} className="flex-1">{UZ.cancel}</Button>
            <Button type="submit" loading={isSubmitting} className="flex-1">{UZ.save}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
