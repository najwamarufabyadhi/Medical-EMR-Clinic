import { Suspense } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CalendarClock,
  Pill,
  Receipt,
  Stethoscope,
  Users,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getNavItemsForRole, ROLE_LABELS } from "@/lib/auth/rbac";
import { getTodayWibDateString } from "@/lib/format";
import type { Profile, StaffRole } from "@/types/database";

interface DashboardPageProps {
  searchParams: Promise<{ error?: string }>;
}

async function DashboardContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user!.id)
    .single();

  const typedProfile = profile as Profile;
  const role: StaffRole = typedProfile.role;
  const todayStr = getTodayWibDateString();

  const [{ count: patientCount }, { count: todayAppointmentCount }] =
    await Promise.all([
      supabase.from("patients").select("id", { count: "exact", head: true }),
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("appointment_date", todayStr),
    ]);

  let pendingPrescriptionCount: number | null = null;
  if (role === "PHARMACIST" || role === "DOCTOR") {
    const { count } = await supabase
      .from("prescriptions")
      .select("id", { count: "exact", head: true })
      .eq("status", "PENDING");
    pendingPrescriptionCount = count ?? 0;
  }

  let unpaidInvoiceCount: number | null = null;
  if (role === "CLINIC_ADMIN" || role === "RECEPTIONIST") {
    const { count } = await supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("payment_status", "UNPAID");
    unpaidInvoiceCount = count ?? 0;
  }

  const navItems = getNavItemsForRole(role).filter(
    (item) => item.href !== "/dashboard"
  );

  return (
    <div className="space-y-6">
      {params.error === "forbidden" && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-alert-allergy/20 bg-alert-allergy-bg p-4 text-sm text-alert-allergy">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>
            Akses ditolak: peran <strong>{ROLE_LABELS[role]}</strong> tidak
            memiliki izin membuka modul tersebut.
          </span>
        </div>
      )}

      {/* Welcome Highlight Card */}
      <section className="rounded-2xl border border-border-hairline bg-surface-lime p-6 text-brand-forest">
        <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
          {ROLE_LABELS[role]}
        </p>
        <h1 className="mt-1 text-xl font-semibold">
          Selamat datang, {typedProfile.full_name}
        </h1>
        <p className="mt-1 text-sm opacity-90">
          Seluruh modul di ruang kerja ini disesuaikan dengan hak akses peran
          Anda dan dilindungi oleh PostgreSQL Row Level Security.
        </p>
      </section>

      {/* KPI Cards */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>Total Pasien Terdaftar</span>
            <Users className="h-4 w-4 text-brand-mint" />
          </div>
          <p className="text-2xl font-bold tabular-nums text-ink-primary">
            {patientCount ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
            <span>Kunjungan Hari Ini</span>
            <CalendarClock className="h-4 w-4 text-brand-mint" />
          </div>
          <p className="text-2xl font-bold tabular-nums text-ink-primary">
            {todayAppointmentCount ?? 0}
          </p>
        </div>

        {pendingPrescriptionCount !== null && (
          <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
              <span>E-Resep Menunggu</span>
              <Pill className="h-4 w-4 text-brand-mint" />
            </div>
            <p className="text-2xl font-bold tabular-nums text-ink-primary">
              {pendingPrescriptionCount}
            </p>
          </div>
        )}

        {unpaidInvoiceCount !== null && (
          <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-ink-secondary">
              <span>Tagihan Belum Lunas</span>
              <Receipt className="h-4 w-4 text-brand-mint" />
            </div>
            <p className="text-2xl font-bold tabular-nums text-ink-primary">
              {unpaidInvoiceCount}
            </p>
          </div>
        )}
      </section>

      {/* Available Modules for Current Role */}
      <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink-primary">
            Modul Tersedia untuk Peran Anda
          </h2>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-mint-subtle px-3 py-1 text-xs font-medium text-brand-forest">
            <Stethoscope className="h-3.5 w-3.5" />
            Fase 3 Aktif
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="flex items-center justify-between rounded-xl border border-border-hairline p-4 transition hover:border-brand-mint/40 hover:bg-surface-mint-subtle/50"
            >
              <div>
                <p className="text-sm font-semibold text-ink-primary">
                  {item.label}
                </p>
                <p className="font-mono text-xs text-ink-secondary">
                  {item.href}
                </p>
              </div>
              <span className="text-xs font-medium text-brand-forest">
                Buka &rarr;
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

export default function DashboardPage({ searchParams }: DashboardPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 text-sm text-ink-secondary">
          Memuat ringkasan dashboard...
        </div>
      }
    >
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}
