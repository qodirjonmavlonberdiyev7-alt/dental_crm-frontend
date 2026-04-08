"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, Search, Eye, Pencil, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import {
  PageHeader, Button, Input, Modal, Select, EmptyState,
  LoadingSpinner, Pagination, Card,
} from "@/components/ui";
import { patientService } from "@/services";
import { Patient } from "@/types";
import { UZ } from "@/utils/constants";
import { formatDate, getApiError } from "@/utils";
import { tokenStorage } from "@/services/api";

const schema = z.object({
  fullName: z.string().min(1, UZ.required),
  phone: z.string().min(7, "Telefon raqam noto'g'ri"),
  dateOfBirth: z.string().optional(),
  gender: z.string().optional(),
  address: z.string().optional(),
  medicalHistory: z.string().optional(),
  notes: z.string().optional(),
});
type FormData = z.infer<typeof schema>;

export default function PatientsPage() {
  const router = useRouter();
  const [patients, setPatients] = useState<Patient[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<FormData>({
    resolver: zodResolver(schema),
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const clinicId = tokenStorage.getClinicId() || undefined;
      const res = await patientService.list({ 
        page, limit: 20, 
        search: search || undefined,
        ...(clinicId && { clinicId }),
      } as any);
      setPatients(res.data);
      setMeta(res.meta);
    } catch { toast.error(UZ.somethingWentWrong); }
    finally { setLoading(false); }
  }, [page, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [search]);

  const openAdd = () => { reset({}); setEditingPatient(null); setModalOpen(true); };

  const openEdit = (p: Patient) => {
    reset({
      fullName: p.fullName,
      phone: p.phone,
      dateOfBirth: p.dateOfBirth?.slice(0, 10),
      gender: p.gender ?? "",
      address: p.address ?? "",
      medicalHistory: p.medicalHistory ?? "",
      notes: p.notes ?? "",
    });
    setEditingPatient(p);
    setModalOpen(true);
  };

  const onSubmit = async (data: FormData) => {
    try {
      const payload = {
        fullName: data.fullName,
        phone: data.phone,
        dateOfBirth: data.dateOfBirth || undefined,
        gender: (data.gender as "male" | "female" | "other" | undefined) || undefined,
        address: data.address || undefined,
        medicalHistory: data.medicalHistory || undefined,
        notes: data.notes || undefined,
      };

      if (editingPatient) {
        await patientService.update(editingPatient.id, payload);
        toast.success("Bemor ma'lumotlari yangilandi");
      } else {
        await patientService.create(payload);
        toast.success("Yangi bemor qo'shildi");
      }
      setModalOpen(false);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await patientService.delete(deleteId);
      toast.success("Bemor o'chirildi");
      setDeleteId(null);
      load();
    } catch (err) { toast.error(getApiError(err)); }
  };

  return (
    <div>
      <PageHeader
        title={UZ.patientList}
        subtitle={`Jami ${meta.total} ta bemor`}
        action={<Button icon={<Plus className="w-4 h-4" />} onClick={openAdd}>{UZ.addPatient}</Button>}
      />

      <div className="mb-4">
        <Input
          placeholder={UZ.searchPatients}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          icon={<Search className="w-4 h-4" />}
          className="max-w-sm"
        />
      </div>

      <Card>
        {loading ? <LoadingSpinner /> : patients.length === 0 ? (
          <EmptyState
            icon={<Users className="w-12 h-12" />}
            title={UZ.noPatients}
            action={<Button icon={<Plus className="w-4 h-4" />} onClick={openAdd}>{UZ.addPatient}</Button>}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  {["To'liq ism", "Telefon", "Tug'ilgan sana", "Jinsi", "Qayerdan", "Qabullar", "Amallar"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {patients.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/30 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{p.fullName}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{p.phone}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {p.dateOfBirth ? formatDate(p.dateOfBirth) : "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {p.gender === "male" ? UZ.male : p.gender === "female" ? UZ.female : p.gender ? UZ.other : "—"}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{p.address || "—"}</td>
                    <td className="px-4 py-3">
                      <span className="text-xs bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">
                        {p._count?.appointments ?? 0} ta
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => router.push(`/dashboard/patients/${p.id}`)}
                          className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                          title={UZ.view}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(p)}
                          className="p-1.5 rounded hover:bg-accent text-muted-foreground hover:text-foreground transition-colors"
                          title={UZ.edit}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteId(p.id)}
                          className="p-1.5 rounded hover:bg-red-100 text-muted-foreground hover:text-red-600 transition-colors"
                          title={UZ.delete}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 pb-4">
              <Pagination
                page={meta.page}
                totalPages={meta.totalPages}
                total={meta.total}
                limit={meta.limit}
                onPage={setPage}
              />
            </div>
          </div>
        )}
      </Card>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPatient ? UZ.editPatient : UZ.addPatient}
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="To'liq ism *"
              {...register("fullName")}
              error={errors.fullName?.message}
              placeholder="Ism Familiya"
              className="col-span-2"
            />
            <Input
              label="Telefon *"
              {...register("phone")}
              error={errors.phone?.message}
              placeholder="+998901234567"
            />
            <Input
              label="Tug'ilgan sana"
              {...register("dateOfBirth")}
              type="date"
            />
            <Select
              label="Jinsi"
              {...register("gender")}
              placeholder="Tanlang"
              options={[
                { value: "male", label: UZ.male },
                { value: "female", label: UZ.female },
                { value: "other", label: UZ.other },
              ]}
            />
            <Input
              label="Qayerdan (shahar/tuman)"
              {...register("address")}
              placeholder="Toshkent, Chilonzor"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Tibbiy tarix</label>
            <textarea
              {...register("medicalHistory")}
              rows={3}
              placeholder="Kasalliklar, dorilar, allergiyalar..."
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">Izohlar</label>
            <textarea
              {...register("notes")}
              rows={2}
              placeholder="Qo'shimcha ma'lumotlar..."
              className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)} className="flex-1">
              {UZ.cancel}
            </Button>
            <Button type="submit" loading={isSubmitting} className="flex-1">
              {UZ.save}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete confirm */}
      <Modal open={!!deleteId} onClose={() => setDeleteId(null)} title={UZ.deleteConfirm} size="sm">
        <p className="text-muted-foreground text-sm mb-5">{UZ.deleteWarning}</p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => setDeleteId(null)} className="flex-1">{UZ.cancel}</Button>
          <Button variant="destructive" onClick={handleDelete} className="flex-1">{UZ.delete}</Button>
        </div>
      </Modal>
    </div>
  );
}