import { useState } from "react";

interface AvatarProps {
  src: string;
  name: string;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_MAP = {
  sm: "w-7 h-7 text-xs",
  md: "w-9 h-9 text-xs",
  lg: "w-11 h-11 text-sm",
  xl: "w-16 h-16 text-lg",
};

export function Avatar({ src, name, size = "md", className = "" }: AvatarProps) {
  const [errored, setErrored] = useState(false);

  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  if (errored || !src) {
    return (
      <div
        aria-label={name}
        className={`${SIZE_MAP[size]} rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold flex items-center justify-center shrink-0 select-none ${className}`}
      >
        {initials || "SS"}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setErrored(true)}
      className={`${SIZE_MAP[size]} rounded-full object-cover bg-slate-200 dark:bg-slate-800 shrink-0 ${className}`}
    />
  );
}
