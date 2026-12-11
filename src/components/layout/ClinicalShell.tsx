"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  CalendarClock,
  Database,
  LayoutDashboard,
  LogOut,
  Menu,
  Monitor,
  Pill,
  Receipt,
  Search,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
} from "lucide-react";
import { getNavItemsForRole, ROLE_LABELS, type NavItem } from "@/lib/auth/rbac";
import type { Profile } from "@/types/database";
import { signOutAction } from "@/app/login/actions";
import { MiniCalendar } from "./MiniCalendar";

const ICONS: Record<NavItem["icon"], typeof LayoutDashboard> = {
  LayoutDashboard,
  CalendarClock,
  Users,
  Stethoscope,
  Pill,
  Receipt,
  Database,
};

export interface ShellContextSummary {
  waitingToday: number;
  inConsultationToday: number;
  pendingRx: number | null;
  unpaidInvoices: number | null;
  lowStockMedicines: number | null;
}

export interface ShellNotification {
  id: string;
  title: string;
  description: string;
  href: string;
  tone: "mint" | "alert";
}

interface ClinicalShellProps {
  profile: Profile;
  contextSummary: ShellContextSummary;
  notifications: ShellNotification[];
  children: ReactNode;
}

export function ClinicalShell({
  profile,
  contextSummary,
  notifications,
  children,
}: ClinicalShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const navItems = getNavItemsForRole(profile.role);

  function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/patients?q=${encodeURIComponent(q)}`);
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-surface-card p-4">
      <div className="space-y-6">
        <Link href="/dashboard" className="flex items-center gap-2.5 px-2 pt-1">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-mint text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <p className="text-sm font-semibold leading-tight text-ink-primary">
              MediCore
            </p>
            <p className="text-[11px] text-ink-secondary">EMR &amp; Klinik</p>
          </div>
        </Link>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const Icon = ICONS[item.icon];
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? "bg-brand-mint text-white shadow-xs"
                    : "text-ink-secondary hover:bg-surface-mint-subtle hover:text-brand-forest"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5">
        <Link
          href="/queue-display"
          target="_blank"
          className="flex items-center justify-between rounded-xl border border-border-hairline px-3 py-2 text-xs font-medium text-ink-secondary transition hover:bg-surface-mint-subtle hover:text-brand-forest"
        >
          <span className="flex items-center gap-2">
            <Monitor className="h-3.5 w-3.5 text-brand-mint" />
            Monitor Antrean
          </span>
          <span>&nearr;</span>
        </Link>

        <div className="rounded-2xl bg-surface-mint-subtle p-3.5 text-xs text-brand-forest space-y-1">
          <div className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck className="h-4 w-4 text-brand-mint" />
            <span>RLS Aktif</span>
          </div>
          <p className="text-[11px] leading-relaxed opacity-85">
            Sesi terproteksi untuk peran{" "}
            <span className="font-semibold">{ROLE_LABELS[profile.role]}</span>.
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-ink-primary print:bg-white">
      {/* Desktop Left Sidebar (230px) */}
      <aside className="hidden w-[230px] shrink-0 border-r border-border-hairline bg-surface-card lg:block print:hidden">
        <div className="sticky top-0 h-screen overflow-y-auto">
          {sidebarContent}
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-ink-primary/30"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[250px] border-r border-border-hairline bg-surface-card">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1 text-ink-secondary hover:bg-surface-mint-subtle"
              aria-label="Tutup menu"
            >
              <X className="h-4 w-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Wrapper */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-border-hairline bg-surface-card/95 px-4 backdrop-blur-xs md:px-6 print:hidden">
          <div className="flex items-center gap-3 flex-1 max-w-md">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-xl border border-border-hairline p-2 text-ink-secondary hover:bg-surface-mint-subtle lg:hidden"
              aria-label="Buka menu"
            >
              <Menu className="h-4 w-4" />
            </button>

            <form onSubmit={handleSearch} className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari No. RM atau nama pasien..."
                className="w-full rounded-xl border border-border-hairline bg-canvas py-2 pl-9 pr-3 text-sm text-ink-primary outline-none transition placeholder:text-ink-secondary focus:border-brand-mint focus:bg-surface-card"
              />
            </form>
          </div>

          <div className="flex items-center gap-3">
            {/* Live Notification Bell */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                className="relative rounded-xl border border-border-hairline bg-surface-card p-2 text-ink-secondary hover:bg-surface-mint-subtle hover:text-brand-forest"
                aria-label="Notifikasi"
              >
                <Bell className="h-4 w-4" />
                {notifications.length > 0 && (
                  <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-brand-mint" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-border-hairline bg-surface-card p-3 shadow-lg space-y-2 z-50">
                  <div className="flex items-center justify-between px-1">
                    <p className="text-xs font-semibold text-ink-primary">
                      Notifikasi Sistem ({notifications.length})
                    </p>
                    <button
                      type="button"
                      onClick={() => setNotifOpen(false)}
                      className="text-[11px] text-ink-secondary hover:text-ink-primary"
                    >
                      Tutup
                    </button>
                  </div>
                  {notifications.length === 0 ? (
                    <p className="px-1 py-2 text-xs text-ink-secondary">
                      Tidak ada peringatan aktif saat ini.
                    </p>
                  ) : (
                    <div className="space-y-1.5">
                      {notifications.map((n) => (
                        <Link
                          key={n.id}
                          href={n.href}
                          onClick={() => setNotifOpen(false)}
                          className={`block rounded-xl border p-2.5 text-xs transition ${
                            n.tone === "alert"
                              ? "border-alert-allergy/25 bg-alert-allergy-bg text-alert-allergy"
                              : "border-border-hairline bg-canvas text-ink-primary hover:bg-surface-mint-subtle"
                          }`}
                        >
                          <p className="font-semibold">{n.title}</p>
                          <p className="mt-0.5 text-[11px] opacity-85">
                            {n.description}
                          </p>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-ink-primary">
                {profile.full_name}
              </p>
              <p className="text-[11px] text-ink-secondary">
                {ROLE_LABELS[profile.role]}
              </p>
            </div>

            <form action={signOutAction}>
              <button
                type="submit"
                title="Keluar"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-xs font-medium text-ink-secondary transition hover:border-alert-allergy/30 hover:bg-alert-allergy-bg hover:text-alert-allergy"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Keluar</span>
              </button>
            </form>
          </div>
        </header>

        {/* Center Workspace + Right Context Panel */}
        <div className="flex flex-1 gap-6 p-4 md:p-6 print:p-0">
          <main className="min-w-0 flex-1 space-y-6">{children}</main>

          {/* Right Context Panel (290px) */}
          <aside className="hidden w-[290px] shrink-0 space-y-4 xl:block print:hidden">
            <MiniCalendar />

            <div className="rounded-2xl border border-border-hairline bg-surface-lime p-4 text-brand-forest space-y-3">
              {pathname.startsWith("/emr") ? (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    Antrean Poli Hari Ini
                  </p>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold tabular-nums">
                      {contextSummary.waitingToday}
                    </span>
                    <span className="text-xs opacity-85">Menunggu diperiksa</span>
                  </div>
                  <p className="text-xs opacity-90">
                    Sedang diperiksa:{" "}
                    <strong className="font-mono">
                      {contextSummary.inConsultationToday}
                    </strong>{" "}
                    pasien.
                  </p>
                  <Link
                    href="/emr"
                    className="block w-full rounded-xl bg-brand-mint py-2 text-center text-xs font-semibold text-white transition hover:bg-brand-mint/90"
                  >
                    Lihat Antrean Poli
                  </Link>
                </>
              ) : pathname.startsWith("/pharmacy") ? (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    Antrean E-Resep
                  </p>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold tabular-nums">
                      {contextSummary.pendingRx ?? 0}
                    </span>
                    <span className="text-xs opacity-85">Resep PENDING</span>
                  </div>
                  <p className="text-xs opacity-90">
                    Obat stok menipis:{" "}
                    <strong className="font-mono">
                      {contextSummary.lowStockMedicines ?? 0}
                    </strong>{" "}
                    item.
                  </p>
                </>
              ) : pathname.startsWith("/billing") ? (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    Ringkasan Kasir
                  </p>
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold tabular-nums">
                      {contextSummary.unpaidInvoices ?? 0}
                    </span>
                    <span className="text-xs opacity-85">Tagihan UNPAID</span>
                  </div>
                  <p className="text-xs opacity-90">
                    Mendukung pembayaran Tunai, QRIS, dan Kartu Debit beserta cetak kuitansi.
                  </p>
                </>
              ) : pathname.startsWith("/patients") ? (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    Standar Registrasi
                  </p>
                  <p className="text-sm font-semibold">
                    Format No. RM Otomatis
                  </p>
                  <p className="text-xs leading-relaxed opacity-90">
                    Setiap pasien baru otomatis mendapat nomor unik{" "}
                    <span className="font-mono font-semibold">RM-YYYY-XXXX</span>{" "}
                    dan peringatan alergi klinis.
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                    Ringkasan Hari Ini
                  </p>
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span>Menunggu Poli</span>
                      <span className="font-mono font-bold">
                        {contextSummary.waitingToday}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Sedang Diperiksa</span>
                      <span className="font-mono font-bold">
                        {contextSummary.inConsultationToday}
                      </span>
                    </div>
                    {contextSummary.pendingRx !== null && (
                      <div className="flex justify-between">
                        <span>E-Resep Pending</span>
                        <span className="font-mono font-bold">
                          {contextSummary.pendingRx}
                        </span>
                      </div>
                    )}
                    {contextSummary.unpaidInvoices !== null && (
                      <div className="flex justify-between">
                        <span>Tagihan Belum Lunas</span>
                        <span className="font-mono font-bold">
                          {contextSummary.unpaidInvoices}
                        </span>
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
