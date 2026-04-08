"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, User, Phone, Calendar, Stethoscope, CreditCard, FileText, AlertCircle } from "lucide-react";
import { patientService, billingService } from "@/services";
import { PatientDetail, Debt } from "@/types";
import { Button, StatusBadge, LoadingSpinner, Card, CardHeader, CardContent, Badge, Modal, Input, Select } from "@/components/ui";
import { formatDate, formatDateTime, formatCurrency, getApiError } from "@/utils";
import { UZ } from "@/utils/constants";
import { toast } from "sonner";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

const TABS = [
  { id: "info", label: UZ.personalInfo, icon: User },
  { id: "appointments", label: UZ.appointments, icon: Calendar },
  { id: "treatments", label: UZ.treatments, icon: Stethoscope },
  { id: "billing", label: UZ.billing, icon: CreditCard },
];

const paymentSchema = z.object({
  amount: z.number({ invalid_type_error: UZ.required }).positive(),
  method: z.enum(["CASH", "CARD", "TRANSFER", "INSURANCE"]),
  description: z.string().optional(),
  debtId: z.string().optional(),
});
type PaymentForm = z.infer<typeof paymentSchema>;

export default function PatientDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("info");
  const [paymentModal, setPaymentModal] = useState(false);
  const [selectedDebt, setSelectedDebt] = useState<Debt | null>(null);
  const [totalDebt, setTotalDebt] = useState(0);

  const pForm = useForm<PaymentForm>({
    resolver: zodResolver(paymentSchema),
    defaultValues: { method: "CASH" },
  });

  const loadPatient = async () => {
    try {
      const data = await patientService.get(id);
      setPatient(data);
      const debtTotal = data.debts?.reduce((s, d) => s + Number(d.remaining), 0) ?? 0;
      setTotalDebt(debtTotal);
    } catch {
      toast.error("Bemor topilmadi");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { loadPatient(); }, [id]);

  const openPayment = (debt?: Debt) => {
    setSelectedDebt(debt ?? null);
    pForm.reset({
      method: "CASH",
      debtId: debt?.id,
      amount: debt ? Number(debt.remaining) : undefined,
    });
    setPaymentModal(true);
  };

  const onPayment = async (data: PaymentForm) => {
    try {
      await billingService.createPayment({
        patientId: id,
        amount: data.amount,
        method: data.method,
        description: data.description,
        debtId: data.debtId,
      });
      toast.success("To'lov qabul qilindi");
      setPaymentModal(false);
      loadPatient();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  if (loading) return <LoadingSpinner />;
  if (!patient) return <div className="text-center py-10 text-muted-foreground">Bemor topilmadi</div>;

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" icon={<ArrowLeft className="w-4 h-4" />} onClick={() => router.back()}>
          {UZ.back}
        </Button>
      </div>

      {/* Bemor kartasi */}
      <Card>
        <CardContent className="flex flex-col sm:flex-row items-start gap-5">
          <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
            <span className="text-2xl font-bold text-primary">
              {patient.fullName.split(" ").map((n) => n[0]).join("").toUpperCase().slice(0, 2)}
            </span>
          </div>

          <div className="flex-1">
            <h1 className="text-xl font-bold text-foreground">{patient.fullName}</h1>
            <div className="flex flex-wrap gap-4 mt-2 text-sm text-muted-foreground">
              {patient.phone && (
                <span className="flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5" />{patient.phone}
                </span>
              )}
              {patient.dateOfBirth && (
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" />{formatDate(patient.dateOfBirth)}
                </span>
              )}
              {patient.address && (
                <span>📍 {patient.address}</span>
              )}
            </div>
            <div className="flex flex-wrap gap-2 mt-3">
              {patient.gender && (
                <Badge
                  label={patient.gender === "male" ? UZ.male : patient.gender === "female" ? UZ.female : UZ.other}
                  className="bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                />
              )}
              {(patient.allergies?.length ?? 0) > 0 && (
                <Badge
                  label={`Allergiya: ${patient.allergies.join(", ")}`}
                  className="bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-400"
                />
              )}
            </div>
          </div>

          {/* Qoldiq qarz */}
          <div className="flex-shrink-0">
            {totalDebt > 0 ? (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4 text-right">
                <div className="flex items-center gap-2 text-red-600 dark:text-red-400 mb-1">
                  <AlertCircle className="w-4 h-4" />
                  <span className="text-xs font-medium">Qoldiq qarz</span>
                </div>
                <p className="text-2xl font-bold text-red-600 dark:text-red-400">
                  {formatCurrency(totalDebt)}
                </p>
                <Button size="sm" variant="destructive" onClick={() => openPayment()} className="mt-2 w-full">
                  To'lov qilish
                </Button>
              </div>
            ) : (
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-xl p-4 text-center">
                <p className="text-green-600 dark:text-green-400 text-sm font-medium">✅ Qarzsiz</p>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex border-b border-border gap-1 overflow-x-auto">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              activeTab === tab.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Info tab */}
      {activeTab === "info" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card>
            <CardHeader>
              <h3 className="font-semibold">{UZ.personalInfo}</h3>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {patient.address && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 flex-shrink-0">Manzil:</span>
                  <span className="text-foreground">{patient.address}</span>
                </div>
              )}
              {patient.emergencyName && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 flex-shrink-0">Favqulodda aloqa:</span>
                  <span className="text-foreground">{patient.emergencyName}</span>
                </div>
              )}
              {patient.emergencyPhone && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 flex-shrink-0">Favqulodda tel.:</span>
                  <span className="text-foreground">{patient.emergencyPhone}</span>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <h3 className="font-semibold">{UZ.medicalHistory}</h3>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-foreground whitespace-pre-wrap">
                {patient.medicalHistory || "Ma'lumot kiritilmagan"}
              </p>
              {patient.notes && (
                <>
                  <div className="border-t border-border my-3" />
                  <p className="text-xs text-muted-foreground">{patient.notes}</p>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Appointments tab */}
      {activeTab === "appointments" && (
        <Card>
          <CardHeader>
            <h3 className="font-semibold">{UZ.appointments}</h3>
          </CardHeader>
          <div className="divide-y divide-border">
            {!patient.appointments?.length ? (
              <p className="py-8 text-center text-muted-foreground text-sm">Qabullar yo'q</p>
            ) : patient.appointments.map((appt) => (
              <div key={appt.id} className="flex items-center gap-4 px-5 py-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">{appt.title}</p>
                  <p className="text-xs text-muted-foreground">
                    Dr. {appt.doctor.firstName} {appt.doctor.lastName} · {formatDateTime(appt.startTime)}
                  </p>
                </div>
                <StatusBadge status={appt.status} />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Treatments tab */}
      {activeTab === "treatments" && (
        <Card>
          <CardHeader>
            <h3 className="font-semibold">{UZ.treatments}</h3>
          </CardHeader>
          <div className="divide-y divide-border">
            {!patient.treatments?.length ? (
              <p className="py-8 text-center text-muted-foreground text-sm">Davolashlar yo'q</p>
            ) : patient.treatments.map((t) => (
              <div key={t.id} className="flex items-center gap-4 px-5 py-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-foreground">{t.procedure}</p>
                  <p className="text-xs text-muted-foreground">
                    Dr. {t.doctor.firstName} {t.doctor.lastName} · {formatDate(t.createdAt)}
                  </p>
                </div>
                <p className="font-semibold text-foreground">{formatCurrency(Number(t.price))}</p>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Billing tab */}
      {activeTab === "billing" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Card>
              <CardContent className="text-center py-4">
                <p className="text-2xl font-bold text-foreground">
                  {formatCurrency(patient.treatments?.reduce((s, t) => s + Number(t.price), 0) ?? 0)}
                </p>
                <p className="text-xs text-muted-foreground mt-1">Jami davolash narxi</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="text-center py-4">
                <p className="text-2xl font-bold text-green-600">
                  {formatCurrency(
                    (patient.treatments?.reduce((s, t) => s + Number(t.price), 0) ?? 0) - totalDebt
                  )}
                </p>
                <p className="text-xs text-muted-foreground mt-1">To'langan</p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="text-center py-4">
                <p className="text-2xl font-bold text-red-600">{formatCurrency(totalDebt)}</p>
                <p className="text-xs text-muted-foreground mt-1">Qoldiq qarz</p>
                {totalDebt > 0 && (
                  <Button size="sm" variant="destructive" onClick={() => openPayment()} className="mt-2">
                    To'lov qilish
                  </Button>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">Qarzlar tarixi</h3>
                {totalDebt > 0 && (
                  <Button size="sm" onClick={() => openPayment()}>
                    To'lov qilish
                  </Button>
                )}
              </div>
            </CardHeader>
            <div className="divide-y divide-border">
              {!patient.debts?.length ? (
                <p className="py-8 text-center text-muted-foreground text-sm">Qarzlar yo'q ✅</p>
              ) : patient.debts.map((d) => (
                <div key={d.id} className="flex items-center gap-4 px-5 py-4">
                  <div className="flex-1">
                    <p className="text-sm font-medium text-foreground">
                      {d.description || "Davolash qarzi"}
                    </p>
                    {d.dueDate && (
                      <p className={`text-xs mt-0.5 ${
                        new Date(d.dueDate) < new Date() ? "text-destructive" : "text-muted-foreground"
                      }`}>
                        Muddat: {formatDate(d.dueDate)}
                      </p>
                    )}
                  </div>
                  <div className="text-right mr-4">
                    <p className="font-bold text-destructive">{formatCurrency(Number(d.remaining))}</p>
                    <p className="text-xs text-muted-foreground">/ {formatCurrency(Number(d.amount))}</p>
                    {!d.isPaid && (
                      <button
                        onClick={() => openPayment(d)}
                        className="text-xs text-primary hover:underline mt-1"
                      >
                        To'lash
                      </button>
                    )}
                  </div>
                  <div>
                    {d.isPaid ? (
                      <Badge label="To'langan" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" />
                    ) : (
                      <Badge label="Qarzdor" className="bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" />
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* To'lov modal */}
      <Modal
        open={paymentModal}
        onClose={() => setPaymentModal(false)}
        title={selectedDebt
          ? `To'lov: ${formatCurrency(Number(selectedDebt.remaining))} qoldiq`
          : "To'lov qilish"
        }
      >
        <form onSubmit={pForm.handleSubmit(onPayment)} className="space-y-4">
          {selectedDebt && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-3">
              <p className="text-sm text-red-700 dark:text-red-400">
                <span className="font-medium">Jami qarz:</span> {formatCurrency(Number(selectedDebt.amount))}
              </p>
              <p className="text-sm text-red-700 dark:text-red-400">
                <span className="font-medium">Qoldiq:</span> {formatCurrency(Number(selectedDebt.remaining))}
              </p>
            </div>
          )}
          <Input
            label="To'lov miqdori (so'm) *"
            type="number"
            {...pForm.register("amount", { valueAsNumber: true })}
            error={pForm.formState.errors.amount?.message}
            placeholder="150000"
          />
          <Select
            label="To'lov usuli *"
            {...pForm.register("method")}
            options={[
              { value: "CASH", label: UZ.CASH },
              { value: "CARD", label: UZ.CARD },
              { value: "TRANSFER", label: UZ.TRANSFER },
              { value: "INSURANCE", label: UZ.INSURANCE },
            ]}
            error={pForm.formState.errors.method?.message}
          />
          <Input
            label="Izoh"
            {...pForm.register("description")}
            placeholder="To'lov maqsadi..."
          />
          <div className="flex gap-3 pt-2">
            <Button type="button" variant="outline" onClick={() => setPaymentModal(false)} className="flex-1">
              {UZ.cancel}
            </Button>
            <Button type="submit" loading={pForm.formState.isSubmitting} className="flex-1">
              To'lovni tasdiqlash
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}