import type { StaffRole } from "@/types/database";

export interface NavItem {
  label: string;
  href: string;
  icon:
    | "LayoutDashboard"
    | "CalendarClock"
    | "Users"
    | "Stethoscope"
    | "Pill"
    | "Receipt"
    | "Database";
  roles: StaffRole[];
}

export const ROLE_LABELS: Record<StaffRole, string> = {
  CLINIC_ADMIN: "Clinic Admin",
  RECEPTIONIST: "Resepsionis & Kasir",
  DOCTOR: "Dokter Poli",
  PHARMACIST: "Apoteker",
};

export const NAV_ITEMS: NavItem[] = [
  {
    label: "Dashboard",
    href: "/dashboard",
    icon: "LayoutDashboard",
    roles: ["CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR", "PHARMACIST"],
  },
  {
    label: "Antrean Poli",
    href: "/appointments",
    icon: "CalendarClock",
    roles: ["CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR"],
  },
  {
    label: "Data Pasien",
    href: "/patients",
    icon: "Users",
    roles: ["CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR"],
  },
  {
    label: "Rekam Medis",
    href: "/emr",
    icon: "Stethoscope",
    roles: ["DOCTOR"],
  },
  {
    label: "E-Resep Farmasi",
    href: "/pharmacy",
    icon: "Pill",
    roles: ["PHARMACIST", "DOCTOR"],
  },
  {
    label: "Kasir & Tagihan",
    href: "/billing",
    icon: "Receipt",
    roles: ["RECEPTIONIST", "CLINIC_ADMIN"],
  },
  {
    label: "Master Data",
    href: "/admin",
    icon: "Database",
    roles: ["CLINIC_ADMIN"],
  },
];

const ROUTE_RULES: { prefix: string; roles: StaffRole[] }[] = [
  {
    prefix: "/dashboard",
    roles: ["CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR", "PHARMACIST"],
  },
  {
    prefix: "/appointments",
    roles: ["CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR"],
  },
  {
    prefix: "/patients",
    roles: ["CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR"],
  },
  {
    prefix: "/emr",
    roles: ["DOCTOR"],
  },
  {
    prefix: "/pharmacy",
    roles: ["PHARMACIST", "DOCTOR"],
  },
  {
    prefix: "/billing",
    roles: ["RECEPTIONIST", "CLINIC_ADMIN"],
  },
  {
    prefix: "/admin",
    roles: ["CLINIC_ADMIN"],
  },
];

export function canAccessPath(role: StaffRole, pathname: string): boolean {
  const matched = ROUTE_RULES.find(
    (rule) => pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)
  );
  if (!matched) return true;
  return matched.roles.includes(role);
}

export function getNavItemsForRole(role: StaffRole): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
