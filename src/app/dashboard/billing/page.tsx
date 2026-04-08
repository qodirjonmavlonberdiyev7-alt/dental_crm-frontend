"use client";
import { useEffect, useState, useCallback } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Plus, CreditCard, AlertTriangle, Briefcase, TrendingUp } from "lucide-react";
import { toast } from "sonner";
import {
  PageHeader, Button, Input, Select, Modal, EmptyState,
  LoadingSpinner, Pagination, Card, CardHeader, CardContent,
  PaymentMethodBadge, Badge, StatCard,
} from "@/components/ui";
import { billingService, patientService } from "@/services";
import { Payment, Debt, Service } from "@/types";
import { UZ } from "@/utils/constants";
import { formatCurrency, formatDate, getApiError } from "@/utils";

const paymentSchema = z.object({
  patientId: z.string().min(1, UZ.required),
  amount: z.number({ invalid_type_error: UZ.required }).positive(),
  method: z.enum(["CASH", "CARD", "TRANSFER", "INSURANCE"]),
  description: z.string().optional(),
  debtId: z.string().optional(),
});

const serviceSchema = z.object({
  name: z.string().min(1, UZ.required),
  price: z.number({ invalid_type_error: UZ.required }).positive(),
  duration: z.number({ invalid_type_error: UZ.required }).positive(),
  description: z.string().optional(),
});

type PaymentForm = z.infer<typeof paymentSchema>;
type ServiceForm = z.infer<typeof serviceSchema>;

const TABS = [
  { id: "payments", label: UZ.paymentList, icon: CreditCard },
  { id: "debts", label: UZ.debts, icon: AlertTriangle },
  { id: "services", label: UZ.services, icon: Briefcase },
];

const METHOD_LABELS: Record<string, string> = {
  CASH: "💵 Naqd",
  CARD: "💳 Karta",
  TRANSFER: "🏦 O'tkazma",
  INSURANCE: "🏥 Sug'urta",
};

export default function BillingPage() {
  const [tab, setTab] = useState("payments");
  const [payments, setPayments] = useState<Payment[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [meta, setMeta] = useState({ total: 0, page: 1, totalPages: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalDebt, setTotalDebt] = useState(0);
  const [totalPaid, setTotalPaid] = useState(0);
  const [paymentModal, setPaymentModal] = useState(false);
  const [serviceModal, setServiceModal] = useState(false);
  const [patients, setPatients] = useState<{ value: string; label: string }[]>([]);
  const [patientDebts, setPatientDebts] = useState<{ value: string; label: string }[]>([]);

  const pForm = useForm<PaymentForm>({ resolver: zodResolver(paymentSchema) });
  const sForm = useForm<ServiceForm>({ resolver: zodResolver(serviceSchema) });

  const selectedPatientId = pForm.watch("patientId");
  const selectedMethod = pForm.watch("method");
  const selectedAmount = pForm.watch("amount");

  // Bemor tanlanganda uning qarzlarini yuklash
  useEffect(() => {
    if (!selectedPatientId) return;
    billingService.listDebts({ limit: 100 }).then((res) => {
      const patDebts = res.data
        .filter((d: Debt) => (d as any).patient?.id === selectedPatientId && !d.isPaid)
        .map((d: Debt) => ({
          value: d.id,
          label: `${d.description || "Qarz"} — ${formatCurrency(Number(d.remaining))} qoldiq`,
        }));
      setPatientDebts(patDebts);
    }).catch(() => {});
  }, [selectedPatientId]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === "payments") {
        const res = await billingService.listPayments({ page, limit: 20 });
        setPayments(res.data);
        setMeta(res.meta);
        setTotalPaid(Number((res as any).totalPaid) || 0);
        setTotalDebt(Number((res as any).totalOutstanding) || 0);
      } else if (tab === "debts") {
        const res = await billingService.listDebts({ page, limit: 20 });
        setDebts(res.data);
        setMeta(res.meta);
        setTotalDebt(Number(res.totalOutstanding) || 0);
      } else {
        const res = await billingService.listServices({ page, limit: 20 });
        setServices(res.data);
        setMeta(res.meta);
      }
    } catch { toast.error(UZ.somethingWentWrong); }
    finally { setLoading(false); }
  }, [tab, page]);

  useEffect(() => { loadData(); }, [loadData]);

  useEffect(() => {
    patientService.list({ limit: 100 }).then((res) =>
      setPatients(res.data.map((p: any) => ({
        value: p.id,
        label: `${p.fullName} (${p.phone})`,
      })))
    ).catch(() => {});
  }, []);

  const onPayment = async (data: PaymentForm) => {
    try {
      const methodLabel = METHOD_LABELS[data.method] || data.method;
      const description = data.description ||
        `${methodLabel} orqali ${new Intl.NumberFormat("uz-UZ").format(data.amount)} so'm to'landi`;

      await billingService.createPayment({
        ...data,
        description,
      });

      toast.success(`✅ ${methodLabel} orqali to'lov qabul qilindi`);
      setPaymentModal(false);
      pForm.reset();
      loadData();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const onService = async (data: ServiceForm) => {
    try {
      await billingService.createService(data);
      toast.success("Xizmat qo'shildi");
      setServiceModal(false);
      sForm.reset();
      loadData();
    } catch (err) { toast.error(getApiError(err)); }
  };

  const deleteService = async (id: string) => {
    if (!confirm(UZ.deleteConfirm)) return;
    try {
      await billingService.deleteService(id);
      toast.success("Xizmat o'chirildi");
      loadData();
    } catch (err) { toast.error(getApiError(err)); }
  };

  return (
    <div>
      <PageHeader
        title={UZ.billing}
        action={
          tab === "payments"
            ? <Button icon={<Plus className="w-4 h-4" />} onClick={() => setPaymentModal(true)}>{UZ.makePayment}</Button>
            : tab === "services"
            ? <Button icon={<Plus className="w-4 h-4" />} onClick={() => setServiceModal(true)}>{UZ.addService}</Button>
            : undefined
        }
      />

      {/* Statistika */}
      {tab === "payments" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <StatCard
            title="Jami to'lovlar"
            value={formatCurrency(totalPaid)}
            icon={<TrendingUp className="w-5 h-5" />}
            color="bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400"
          />
          <StatCard
            title="Qoldiq qarzlar"
            value={formatCurrency(totalDebt)}
            icon={<AlertTriangle className="w-5 h-5" />}
            color="bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400"
          />
          <StatCard
            title="To'lovlar soni"
            value={`${meta.total} ta`}
            icon={<CreditCard className="w-5 h-5" />}
            color="bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400"
          />
        </div>
      )}

      {/* Qarz banneri */}
      {tab === "debts" && totalDebt > 0 && (
        <div className="mb-4 p-4 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0" />
          <div>
            <p className="font-semibold text-red-700 dark:text-red-400">
              Jami qoldiq: {formatCurrency(totalDebt)}
            </p>
            <p className="text-sm text-red-600 dark:text-red-500">
              {meta.total} ta to'lanmagan qarz
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex border-b border-border gap-1 mb-4">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => { setTab(t.id); setPage(1); }}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t.id ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="w-4 h-4" />{t.label}
          </button>
        ))}
      </div>

      <Card>
        {loading ? <LoadingSpinner /> : (
          <>
            {/* Payments tab */}
            {tab === "payments" && (
              payments.length === 0
                ? <EmptyState icon={<CreditCard className="w-12 h-12" />} title={UZ.noPayments} />
                : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          {["Bemor", "Miqdor", "Usul", "Holat", "Tavsif", "Sana"].map((h) => (
                            <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {payments.map((p) => (
                          <tr key={p.id} className="hover:bg-muted/30">
                            <td className="px-4 py-3">
                              <p className="font-medium text-foreground">{p.patient.fullName}</p>
                              <p className="text-xs text-muted-foreground">{p.patient.phone}</p>
                            </td>
                            <td className="px-4 py-3 font-bold text-green-600">
                              {formatCurrency(Number(p.amount))}
                            </td>
                            <td className="px-4 py-3">
                              <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${
                                p.method === "CASH"
                                  ? "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                                  : p.method === "CARD"
                                  ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                                  : p.method === "TRANSFER"
                                  ? "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400"
                                  : "bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                              }`}>
                                {METHOD_LABELS[p.method] || p.method}
                              </span>
                            </td>
                            <td className="px-4 py-3">
                              <Badge
                                label={
                                  p.status === "PAID" ? "✅ To'langan"
                                  : p.status === "PARTIAL" ? "⚠️ Qisman"
                                  : "⏳ Kutilmoqda"
                                }
                                className={
                                  p.status === "PAID"
                                    ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                                    : p.status === "PARTIAL"
                                    ? "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400"
                                    : "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
                                }
                              />
                            </td>
                            <td className="px-4 py-3 text-muted-foreground max-w-48 truncate">
                              {p.description || "—"}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground whitespace-nowrap">
                              {p.paidAt ? formatDate(p.paidAt) : formatDate(p.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
            )}

            {/* Debts tab */}
            {tab === "debts" && (
              debts.length === 0
                ? <EmptyState icon={<AlertTriangle className="w-12 h-12" />} title={UZ.noDebts} />
                : (
                  <div className="divide-y divide-border">
                    {debts.map((d) => (
                      <div key={d.id} className="flex items-center gap-4 px-5 py-4">
                        <div className="flex-1">
                          <p className="font-medium text-foreground">
                            {(d as any).patient?.fullName}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {(d as any).patient?.phone}
                          </p>
                          <p className="text-xs text-muted-foreground mt-0.5">
                            {d.description || "Davolash qarzi"}
                          </p>
                          {d.dueDate && (
                            <p className={`text-xs mt-0.5 ${
                              new Date(d.dueDate) < new Date()
                                ? "text-destructive font-medium"
                                : "text-muted-foreground"
                            }`}>
                              Muddat: {formatDate(d.dueDate)}
                              {new Date(d.dueDate) < new Date() && " ⚠️ Muddati o'tgan"}
                            </p>
                          )}
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-destructive text-lg">
                            {formatCurrency(Number(d.remaining))}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Jami: {formatCurrency(Number(d.amount))}
                          </p>
                          <p className="text-xs text-green-600">
                            To'langan: {formatCurrency(Number(d.amount) - Number(d.remaining))}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )
            )}

            {/* Services tab */}
            {tab === "services" && (
              services.length === 0
                ? (
                  <EmptyState
                    icon={<Briefcase className="w-12 h-12" />}
                    title="Xizmatlar yo'q"
                    action={
                      <Button icon={<Plus className="w-4 h-4" />} onClick={() => setServiceModal(true)}>
                        {UZ.addService}
                      </Button>
                    }
                  />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border">
                          {["Xizmat nomi", "Narxi", "Davomiyligi", "Tavsif", "Amallar"].map((h) => (
                            <th key={h} className="text-left px-4 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border">
                        {services.map((s) => (
                          <tr key={s.id} className="hover:bg-muted/30">
                            <td className="px-4 py-3 font-medium text-foreground">{s.name}</td>
                            <td className="px-4 py-3 font-semibold text-green-600">
                              {formatCurrency(Number(s.price))}
                            </td>
                            <td className="px-4 py-3 text-muted-foreground">{s.duration} daqiqa</td>
                            <td className="px-4 py-3 text-muted-foreground">{s.description || "—"}</td>
                            <td className="px-4 py-3">
                              <button
                                onClick={() => deleteService(s.id)}
                                className="text-xs text-destructive hover:underline"
                              >
                                O'chirish
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )
            )}

            {meta.totalPages > 1 && (
              <div className="px-4 pb-4">
                <Pagination
                  page={meta.page}
                  totalPages={meta.totalPages}
                  total={meta.total}
                  limit={meta.limit}
                  onPage={setPage}
                />
              </div>
            )}
          </>
        )}
      </Card>

      {/* To'lov modal */}
      <Modal open={paymentModal} onClose={() => setPaymentModal(false)} title="To'lov qilish" size="md">
        <form onSubmit={pForm.handleSubmit(onPayment)} className="space-y-4">
          <Select
            label={`${UZ.patient} *`}
            {...pForm.register("patientId")}
            options={patients}
            placeholder="Bemor tanlang"
            error={pForm.formState.errors.patientId?.message}
          />

          {patientDebts.length > 0 && (
            <Select
              label="Qarz tanlang (ixtiyoriy)"
              {...pForm.register("debtId")}
              options={patientDebts}
              placeholder="Barcha qarzlar uchun"
            />
          )}

          <Select
            label="To'lov usuli *"
            {...pForm.register("method")}
            options={[
              { value: "CASH", label: "💵 Naqd pul" },
              { value: "CARD", label: "💳 Plastik karta" },
              { value: "TRANSFER", label: "🏦 Bank o'tkazmasi" },
              { value: "INSURANCE", label: "🏥 Sug'urta" },
            ]}
            placeholder="Usul tanlang"
            error={pForm.formState.errors.method?.message}
          />

          <Input
            label="Miqdor (so'm) *"
            type="number"
            {...pForm.register("amount", { valueAsNumber: true })}
            placeholder="150000"
            error={pForm.formState.errors.amount?.message}
          />

          {selectedMethod && selectedAmount > 0 && (
            <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 text-sm text-blue-700 dark:text-blue-400">
              <p className="font-medium">
                {METHOD_LABELS[selectedMethod]} orqali{" "}
                <span className="font-bold">
                  {new Intl.NumberFormat("uz-UZ").format(selectedAmount)} so'm
                </span>{" "}
                to'lov
              </p>
            </div>
          )}

          <Input
            label="Izoh (ixtiyoriy)"
            {...pForm.register("description")}
            placeholder="Masalan: Tish plombasi uchun..."
          />

          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setPaymentModal(false)} className="flex-1">
              {UZ.cancel}
            </Button>
            <Button type="submit" loading={pForm.formState.isSubmitting} className="flex-1">
              ✅ To'lovni tasdiqlash
            </Button>
          </div>
        </form>
      </Modal>

      {/* Xizmat modal */}
      <Modal open={serviceModal} onClose={() => setServiceModal(false)} title={UZ.addService}>
        <form onSubmit={sForm.handleSubmit(onService)} className="space-y-4">
          <Input
            label="Xizmat nomi *"
            {...sForm.register("name")}
            placeholder="Root Canal Treatment"
            error={sForm.formState.errors.name?.message}
          />
          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Narxi (so'm) *"
              type="number"
              {...sForm.register("price", { valueAsNumber: true })}
              error={sForm.formState.errors.price?.message}
            />
            <Input
              label="Vaqt (daqiqa) *"
              type="number"
              {...sForm.register("duration", { valueAsNumber: true })}
              error={sForm.formState.errors.duration?.message}
            />
          </div>
          <Input label="Tavsif" {...sForm.register("description")} />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setServiceModal(false)} className="flex-1">
              {UZ.cancel}
            </Button>
            <Button type="submit" loading={sForm.formState.isSubmitting} className="flex-1">
              {UZ.save}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}