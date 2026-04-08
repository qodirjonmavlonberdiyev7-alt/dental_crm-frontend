"use client";
import { useState, useRef } from "react";
import { useTheme } from "next-themes";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Sun, Moon, Monitor, User, Lock, Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/store/authStore";
import { authService, userService } from "@/services";
import { Button, Input, Card, CardHeader, CardContent, PageHeader } from "@/components/ui";
import { UZ, ROLE_LABELS } from "@/utils/constants";
import { cn, getApiError, getInitials } from "@/utils";
import api from "@/services/api";

const profileSchema = z.object({
  firstName: z.string().min(1, UZ.required),
  lastName: z.string().min(1, UZ.required),
  phone: z.string().optional(),
});
const passwordSchema = z.object({
  currentPassword: z.string().min(1, UZ.required),
  newPassword: z.string().min(8, UZ.passwordMin),
  confirmPassword: z.string().min(1, UZ.required),
}).refine((d) => d.newPassword === d.confirmPassword, {
  message: "Parollar mos kelmadi",
  path: ["confirmPassword"],
});

type ProfileForm = z.infer<typeof profileSchema>;
type PasswordForm = z.infer<typeof passwordSchema>;

const TABS = [
  { id: "profile", label: UZ.profile, icon: User },
  { id: "password", label: UZ.changePassword, icon: Lock },
  { id: "appearance", label: "Ko'rinish", icon: Monitor },
];

export default function SettingsPage() {
  const { user, setUser, fetchMe } = useAuthStore();
  const { theme, setTheme } = useTheme();
  const [tab, setTab] = useState("profile");
  const [avatarLoading, setAvatarLoading] = useState(false);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(
    (user as any)?.avatar || null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pForm = useForm<ProfileForm>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      firstName: user?.firstName || "",
      lastName: user?.lastName || "",
      phone: user?.phone || "",
    },
  });
  const pwForm = useForm<PasswordForm>({ resolver: zodResolver(passwordSchema) });

  const onAvatarClick = () => fileInputRef.current?.click();

  const onAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      toast.error("Rasm hajmi 5MB dan oshmasligi kerak");
      return;
    }

    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      toast.error("Faqat JPEG, PNG yoki WebP rasm yuklash mumkin");
      return;
    }

    // Preview
    const reader = new FileReader();
    reader.onload = (ev) => setAvatarPreview(ev.target?.result as string);
    reader.readAsDataURL(file);

    // Upload
    setAvatarLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await api.post("/files/avatar", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      const avatarUrl = res.data?.data?.avatarUrl || res.data?.avatarUrl;
      if (avatarUrl) setAvatarPreview(`http://localhost:3000${avatarUrl}?t=${Date.now()}`);
      toast.success("✅ Avatar muvaffaqiyatli yangilandi");
      await fetchMe();
    } catch (err) {
      toast.error(getApiError(err));
      setAvatarPreview((user as any)?.avatar || null);
    } finally {
      setAvatarLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const onProfile = async (data: ProfileForm) => {
    try {
      if (!user) return;
      await userService.update(user.id, {
        firstName: data.firstName,
        lastName: data.lastName,
        phone: data.phone || undefined,
      } as any);
      toast.success(UZ.profileUpdated);
      setUser({ ...user, ...data });
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const onPassword = async (data: PasswordForm) => {
    try {
      await authService.changePassword(data.currentPassword, data.newPassword);
      toast.success("Parol muvaffaqiyatli o'zgartirildi");
      pwForm.reset();
    } catch (err) {
      toast.error(getApiError(err));
    }
  };

  const initials = user ? getInitials(`${user.firstName} ${user.lastName}`) : "U";

  return (
    <div>
      <PageHeader title={UZ.settings} />

      {/* User card */}
      <Card className="mb-6">
        <CardContent className="flex items-center gap-5 py-5">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center overflow-hidden">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Avatar"
                  className="w-full h-full object-cover"
                  onError={() => setAvatarPreview(null)}
                />
              ) : (
                <span className="text-white text-2xl font-bold">{initials}</span>
              )}
            </div>

            {/* Kamera tugmasi */}
            <button
              onClick={onAvatarClick}
              disabled={avatarLoading}
              title="Rasm o'zgartirish"
              aria-label="Rasm o'zgartirish"
              className="absolute bottom-0 right-0 w-7 h-7 bg-primary text-primary-foreground rounded-full flex items-center justify-center shadow-md hover:bg-primary/90 transition-colors disabled:opacity-60"
            >
              {avatarLoading
                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                : <Camera className="w-3.5 h-3.5" />
              }
            </button>

            {/* Hidden input */}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={onAvatarChange}
              className="hidden"
              aria-label="Rasm tanlash"
              title="Rasm tanlash"
            />
          </div>

          <div>
            <h2 className="text-xl font-bold text-foreground">
              {user?.firstName} {user?.lastName}
            </h2>
            <p className="text-muted-foreground text-sm">{user?.email}</p>
            {user?.role && user.role !== "PATIENT" && (
              <span className="inline-block mt-1 text-xs bg-primary/10 text-primary px-2 py-0.5 rounded-full font-medium">
                {ROLE_LABELS[user.role] || user.role}
              </span>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Rasmni o'zgartirish uchun ustiga bosing
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Tabs */}
      <div className="flex border-b border-border gap-1 mb-6">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors ${
              tab === t.id
                ? "border-primary text-primary"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="w-4 h-4" />{t.label}
          </button>
        ))}
      </div>

      {/* Profile tab */}
      {tab === "profile" && (
        <Card className="max-w-lg">
          <CardHeader>
            <h3 className="font-semibold">{UZ.profile}</h3>
          </CardHeader>
          <CardContent>
            <form onSubmit={pForm.handleSubmit(onProfile)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <Input
                  label={UZ.firstName}
                  {...pForm.register("firstName")}
                  error={pForm.formState.errors.firstName?.message}
                />
                <Input
                  label={UZ.lastName}
                  {...pForm.register("lastName")}
                  error={pForm.formState.errors.lastName?.message}
                />
              </div>
              <Input
                label={UZ.phone}
                {...pForm.register("phone")}
                placeholder="+998901234567"
              />
              <div>
                <label className="block text-sm font-medium text-foreground mb-1.5">
                  {UZ.email}
                </label>
                <input
                  value={user?.email || ""}
                  disabled
                  aria-label="Email"
                  title="Email o'zgartirib bo'lmaydi"
                  className="w-full px-3 py-2.5 rounded-lg border border-input bg-muted text-muted-foreground cursor-not-allowed text-sm"
                />
                <p className="text-xs text-muted-foreground mt-1">
                  Elektron pochtani o'zgartirib bo'lmaydi
                </p>
              </div>
              <Button type="submit" loading={pForm.formState.isSubmitting}>
                {UZ.saveChanges}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Password tab */}
      {tab === "password" && (
        <Card className="max-w-lg">
          <CardHeader>
            <h3 className="font-semibold">{UZ.changePassword}</h3>
          </CardHeader>
          <CardContent>
            <form onSubmit={pwForm.handleSubmit(onPassword)} className="space-y-4">
              <Input
                label={UZ.currentPassword}
                type="password"
                {...pwForm.register("currentPassword")}
                error={pwForm.formState.errors.currentPassword?.message}
              />
              <Input
                label={UZ.newPassword}
                type="password"
                {...pwForm.register("newPassword")}
                error={pwForm.formState.errors.newPassword?.message}
              />
              <Input
                label={UZ.confirmPassword}
                type="password"
                {...pwForm.register("confirmPassword")}
                error={pwForm.formState.errors.confirmPassword?.message}
              />
              <Button type="submit" loading={pwForm.formState.isSubmitting}>
                {UZ.saveChanges}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Appearance tab */}
      {tab === "appearance" && (
        <Card className="max-w-lg">
          <CardHeader>
            <h3 className="font-semibold">Mavzu tanlash</h3>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3">
              {[
                { value: "light", label: UZ.lightMode, icon: Sun },
                { value: "dark", label: UZ.darkMode, icon: Moon },
                { value: "system", label: "Tizim", icon: Monitor },
              ].map((t) => (
                <button
                  key={t.value}
                  onClick={() => setTheme(t.value)}
                  title={t.label}
                  aria-label={t.label}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-colors",
                    theme === t.value
                      ? "border-primary bg-primary/5 text-primary"
                      : "border-border hover:border-primary/50 text-muted-foreground"
                  )}
                >
                  <t.icon className="w-6 h-6" />
                  <span className="text-sm font-medium">{t.label}</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground mt-4">
              Joriy mavzu: <strong>{theme}</strong>
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}