# 🦷 Dental CRM — Frontend

Next.js 14 + TypeScript + TailwindCSS + Zustand asosida qurilgan zamonaviy stomatologiya CRM tizimi.

## Ishga tushirish

```bash
npm install
npm run dev
```

http://localhost:3001 da ochiladi (agar backend 3000 portda ishlayotgan bo'lsa)

## Muhit o'zgaruvchilari

`.env.local` faylida:
```
NEXT_PUBLIC_API_URL=http://localhost:3000/api/v1
```

## Texnologiyalar

- **Next.js 14** — App Router
- **TypeScript** — To'liq tipizatsiya
- **TailwindCSS** — Stillar
- **Zustand** — State management
- **React Hook Form + Zod** — Formalar va validatsiya
- **Recharts** — Grafiklar
- **Axios** — API so'rovlari
- **sonner** — Toast bildirishnomalar
- **next-themes** — Dark/Light rejim

## Sahifalar

| Sahifa | URL |
|--------|-----|
| Login | `/auth/login` |
| Register | `/auth/register` |
| Dashboard | `/dashboard` |
| Bemorlar | `/dashboard/patients` |
| Bemor profili | `/dashboard/patients/[id]` |
| Qabullar | `/dashboard/appointments` |
| Davolashlar | `/dashboard/treatments` |
| To'lovlar | `/dashboard/billing` |
| Hisobotlar | `/dashboard/reports` |
| Sozlamalar | `/dashboard/settings` |

## Demo kirish

```
admin@dentalcrm.com / Admin@123456
doctor@brightsmile.uz / Doctor@123
```
