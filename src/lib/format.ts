import type { AppointmentStatus } from "@/types/database";

export function getTodayWibDateString(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function calculateAge(dob: string): number {
  const birth = new Date(dob);
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age--;
  }
  return Math.max(0, age);
}

export const APPOINTMENT_STATUS_META: Record<
  AppointmentStatus,
  { label: string; className: string }
> = {
  SCHEDULED: {
    label: "Terjadwal",
    className: "bg-slate-100 text-ink-secondary",
  },
  WAITING: {
    label: "Menunggu",
    className: "bg-amber-50 text-amber-700 border border-amber-200",
  },
  IN_CONSULTATION: {
    label: "Diperiksa",
    className: "bg-surface-mint-subtle text-brand-forest border border-brand-mint/30",
  },
  PHARMACY: {
    label: "Farmasi",
    className: "bg-surface-lime text-brand-forest border border-brand-forest/20",
  },
  PAYMENT: {
    label: "Kasir",
    className: "bg-sky-50 text-sky-700 border border-sky-200",
  },
  COMPLETED: {
    label: "Selesai",
    className: "bg-emerald-50 text-emerald-700 border border-emerald-200",
  },
  CANCELLED: {
    label: "Dibatalkan",
    className: "bg-alert-allergy-bg text-alert-allergy border border-alert-allergy/20",
  },
};
