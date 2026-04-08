import { cn } from "@/utils";

interface LogoProps {
  size?: "sm" | "md" | "lg";
  showText?: boolean;
  className?: string;
}

export function ToothIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
    >
      {/* Tish shakli */}
      <path
        d="M20 4C15 4 10 7 9 12C8 16 9 19 10 22C11 25 11 28 11 31C11 34 12 36 14 36C16 36 17 33 18 30C18.5 28 19 27 20 27C21 27 21.5 28 22 30C23 33 24 36 26 36C28 36 29 34 29 31C29 28 29 25 30 22C31 19 32 16 31 12C30 7 25 4 20 4Z"
        fill="white"
        stroke="white"
        strokeWidth="0.5"
      />
      {/* Tish ildizi chiziqlar */}
      <path
        d="M16 27C16 27 15.5 30 15 32"
        stroke="rgba(255,255,255,0.4)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      <path
        d="M24 27C24 27 24.5 30 25 32"
        stroke="rgba(255,255,255,0.4)"
        strokeWidth="1"
        strokeLinecap="round"
      />
      {/* Yuqori yaltiroq */}
      <ellipse
        cx="16"
        cy="11"
        rx="3"
        ry="2"
        fill="rgba(255,255,255,0.3)"
        transform="rotate(-15 16 11)"
      />
    </svg>
  );
}

export function Logo({ size = "md", showText = true, className }: LogoProps) {
  const sizes = {
    sm: { wrapper: "w-7 h-7", text: "text-sm", sub: "text-[10px]" },
    md: { wrapper: "w-9 h-9", text: "text-base", sub: "text-xs" },
    lg: { wrapper: "w-12 h-12", text: "text-xl", sub: "text-sm" },
  };

  const s = sizes[size];

  return (
    <div className={cn("flex items-center gap-2.5", className)}>
      <div
        className={cn(
          s.wrapper,
          "rounded-xl flex items-center justify-center flex-shrink-0",
          "bg-gradient-to-br from-blue-500 to-blue-700 shadow-md"
        )}
      >
        <ToothIcon className="w-[70%] h-[70%]" />
      </div>
      {showText && (
        <div className="leading-tight">
          <p className={cn("font-bold text-foreground", s.text)}>Dental CRM</p>
          <p className={cn("text-muted-foreground", s.sub)}>Boshqaruv tizimi</p>
        </div>
      )}
    </div>
  );
}
