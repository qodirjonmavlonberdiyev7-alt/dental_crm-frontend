"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { toast } from "sonner";
import { authService } from "@/services";
import { useAuthStore } from "@/store/authStore";
import { tokenStorage } from "@/services/api";
import { Eye, EyeOff, ChevronRight, ChevronLeft } from "lucide-react";
import Link from "next/link";

const step1Schema = z.object({
  firstName: z.string().min(1, "Ism kiritilishi shart"),
  lastName: z.string().min(1, "Familiya kiritilishi shart"),
  email: z.string().email("Email noto'g'ri formatda"),
  password: z.string().min(8, "Parol kamida 8 ta belgi"),
});

const step2Schema = z.object({
  phone: z.string().min(9, "Telefon raqam noto'g'ri").optional().or(z.literal("")),
  gender: z.enum(["male", "female", "other"]).optional(),
  address: z.string().optional(),
  dateOfBirth: z.string().optional(),
});

type Step1Data = z.infer<typeof step1Schema>;
type Step2Data = z.infer<typeof step2Schema>;

export default function RegisterPage() {
  const router = useRouter();
  const { fetchMe } = useAuthStore();
  const [step, setStep] = useState(1);
  const [step1Data, setStep1Data] = useState<Step1Data | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form1 = useForm<Step1Data>({ resolver: zodResolver(step1Schema) });
  const form2 = useForm<Step2Data>({ resolver: zodResolver(step2Schema) });

  const onStep1 = (data: Step1Data) => {
    setStep1Data(data);
    setStep(2);
  };

  const onStep2 = async (data: Step2Data) => {
    if (!step1Data) return;
    setIsSubmitting(true);
    try {
      const tokens = await authService.register({
        firstName: step1Data.firstName,
        lastName: step1Data.lastName,
        email: step1Data.email,
        password: step1Data.password,
        phone: data.phone || undefined,
        role: "PATIENT",
        clinicId: "00000000-0000-0000-0000-000000000001",
      });
      tokenStorage.setTokens(tokens.accessToken, tokens.refreshToken);
      tokenStorage.setClinicId("00000000-0000-0000-0000-000000000001");
      await fetchMe();
      toast.success("Xush kelibsiz! Ro'yxatdan o'tdingiz.");
      router.replace("/dashboard/patient-home");
    } catch (err: any) {
      const msg = err?.response?.data?.message || "Ro'yxatdan o'tishda xato";
      toast.error(Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-6">
          <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-700 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <span className="text-white text-2xl">🦷</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground">Ro'yxatdan o'tish</h1>
          <p className="text-muted-foreground text-sm mt-1">Bemor sifatida tizimga qo'shiling</p>
        </div>

        {/* Progress */}
        <div className="flex items-center gap-2 mb-6">
          <div className={`flex-1 h-1.5 rounded-full ${step >= 1 ? "bg-primary" : "bg-muted"}`} />
          <div className={`flex-1 h-1.5 rounded-full ${step >= 2 ? "bg-primary" : "bg-muted"}`} />
        </div>
        <p className="text-xs text-muted-foreground text-center mb-6">
          {step === 1 ? "1-qadam: Asosiy ma'lumotlar" : "2-qadam: Qo'shimcha ma'lumotlar"}
        </p>

        <div className="bg-card border border-border rounded-2xl p-8 shadow-sm">
          {/* Step 1 */}
          {step === 1 && (
            <form onSubmit={form1.handleSubmit(onStep1)} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Ism *</label>
                  <input
                    {...form1.register("firstName")}
                    placeholder="Ali"
                    className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
                  />
                  {form1.formState.errors.firstName && (
                    <p className="text-destructive text-xs mt-1">{form1.formState.errors.firstName.message}</p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1.5">Familiya *</label>
                  <input
                    {...form1.register("lastName")}
                    placeholder="Karimov"
                    className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
                  />
                  {form1.formState.errors.lastName && (
                    <p className="text-destructive text-xs mt-1">{form1.formState.errors.lastName.message}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Email *</label>
                <input
                  {...form1.register("email")}
                  type="email"
                  placeholder="ali@example.com"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
                />
                {form1.formState.errors.email && (
                  <p className="text-destructive text-xs mt-1">{form1.formState.errors.email.message}</p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Parol *</label>
                <div className="relative">
                  <input
                    {...form1.register("password")}
                    type={showPassword ? "text" : "password"}
                    placeholder="Kamida 8 ta belgi"
                    className="w-full px-3 py-2.5 pr-10 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {form1.formState.errors.password && (
                  <p className="text-destructive text-xs mt-1">{form1.formState.errors.password.message}</p>
                )}
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-2"
              >
                Davom etish <ChevronRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {/* Step 2 */}
          {step === 2 && (
            <form onSubmit={form2.handleSubmit(onStep2)} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  Telefon raqam
                </label>
                <input
                  {...form2.register("phone")}
                  placeholder="+998901234567"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">Jinsi</label>
                <select
                  {...form2.register("gender")}
                  title="Jinsni tanlang"
                  aria-label="Jinsi"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  <option value="">Tanlang (ixtiyoriy)</option>
                  <option value="male">Erkak</option>
                  <option value="female">Ayol</option>
                  <option value="other">Boshqa</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  Tug'ilgan sana
                </label>
                <input
                  {...form2.register("dateOfBirth")}
                  type="date"
                  title="Tug'ilgan sana"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  Yashash manzili
                </label>
                <input
                  {...form2.register("address")}
                  placeholder="Toshkent, Chilonzor tumani"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring text-sm"
                />
              </div>

              <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg p-3 text-xs text-blue-700 dark:text-blue-400">
                ℹ️ Bu ma'lumotlar ixtiyoriy. Keyinchalik profilingizdan o'zgartirishingiz mumkin.
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex items-center gap-1.5 px-4 py-2.5 border border-input rounded-lg text-sm text-muted-foreground hover:bg-accent transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" /> Orqaga
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 py-2.5 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors disabled:opacity-60"
                >
                  {isSubmitting ? "Yuklanmoqda..." : "Ro'yxatdan o'tish"}
                </button>
              </div>
            </form>
          )}

          <div className="mt-6 text-center">
            <p className="text-sm text-muted-foreground">
              Hisobingiz bormi?{" "}
              <Link href="/auth/login" className="text-primary font-medium hover:underline">
                Kirish
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}