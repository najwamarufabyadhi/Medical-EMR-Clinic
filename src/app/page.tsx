import Link from "next/link";
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  Database,
  FileText,
  Monitor,
  ShieldCheck,
} from "lucide-react";
import { isSupabaseServerConfigured } from "@/lib/supabase/server";

export default function HomePage() {
  const supabaseReady = isSupabaseServerConfigured();

  return (
    <main className="min-h-screen bg-canvas p-6 md:p-10">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Header Card */}
        <header className="flex flex-col gap-4 rounded-2xl border border-border-hairline bg-surface-card p-6 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-mint text-white">
              <Activity className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-ink-primary">
                MediCore EMR &amp; Clinic Management System
              </h1>
              <p className="text-sm text-ink-secondary">
                Next.js App Router + Tailwind CSS v4 + Supabase PostgreSQL
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/queue-display"
              className="inline-flex items-center gap-1.5 rounded-xl border border-border-hairline bg-surface-card px-4 py-2 text-xs font-semibold text-ink-primary transition hover:bg-surface-mint-subtle hover:text-brand-forest"
            >
              <Monitor className="h-4 w-4 text-brand-mint" />
              Papan Antrean Publik
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-brand-mint px-4 py-2 text-xs font-semibold text-white transition hover:bg-brand-mint/90"
            >
              Masuk ke Aplikasi
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </header>

        {/* Highlight Banner (Soft Lime Surface) */}
        <section className="rounded-2xl border border-border-hairline bg-surface-lime p-6 text-brand-forest">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80">
                Sistem Klinis Siap Digunakan
              </p>
              <h2 className="text-lg font-semibold">
                Seluruh Modul MVP (Fase 1&ndash;6) Aktif &amp; Terintegrasi
              </h2>
              <p className="text-sm opacity-90">
                Klik <strong>Masuk ke Aplikasi</strong> untuk membuka 3-Pane Clinical Workspace sesuai peran Anda, atau buka <strong>Papan Antrean Publik</strong> untuk monitor ruang tunggu.
              </p>
            </div>
            <div className="shrink-0 rounded-xl bg-surface-card/85 px-4 py-3 font-mono text-xs text-ink-primary">
              Status: {supabaseReady ? "Supabase Terhubung" : "Menunggu .env"}
            </div>
          </div>
        </section>

        {/* Status Grid */}
        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <Database className="h-4 w-4 text-brand-mint" />
              Koneksi Supabase
            </div>
            <p className="text-2xl font-bold tabular-nums text-ink-primary">
              {supabaseReady ? "Terhubung" : "Menunggu .env"}
            </p>
            <p className="text-xs text-ink-secondary">
              {supabaseReady
                ? "URL dan Anon Key Supabase terdeteksi di .env.local."
                : "Isi NEXT_PUBLIC_SUPABASE_URL & ANON_KEY di .env.local untuk menghubungkan Supabase Cloud."}
            </p>
          </div>

          <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <ShieldCheck className="h-4 w-4 text-brand-mint" />
              Skema &amp; Granular RLS
            </div>
            <p className="text-2xl font-bold tabular-nums text-ink-primary">
              13 Tabel + 5 RPC
            </p>
            <p className="text-xs text-ink-secondary">
              Mencakup RBAC 4 peran, EMR immutable + addendum, anti double-booking, dan potong stok atomik.
            </p>
          </div>

          <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <FileText className="h-4 w-4 text-brand-mint" />
              Referensi Klinis
            </div>
            <p className="text-2xl font-bold tabular-nums text-ink-primary">
              32 Kode ICD-10
            </p>
            <p className="text-xs text-ink-secondary">
              Dataset JSON lokal siap pakai beserta <span className="font-mono">seed.sql</span> untuk 4 akun demo.
            </p>
          </div>
        </section>

        {/* Checklist Card */}
        <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-ink-primary">
            Akses Cepat Modul Aplikasi
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Link
              href="/login"
              className="flex items-start gap-2.5 rounded-xl border border-border-hairline p-3.5 transition hover:border-brand-mint/40 hover:bg-surface-mint-subtle/40"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-mint" />
              <div className="text-sm">
                <p className="font-medium text-ink-primary">
                  Login Staf &amp; Dokter (/login)
                </p>
                <p className="text-xs text-ink-secondary">
                  Akses Dashboard, Pasien, Antrean Poli, EMR SOAP, Farmasi, Kasir, dan Admin.
                </p>
              </div>
            </Link>

            <Link
              href="/queue-display"
              className="flex items-start gap-2.5 rounded-xl border border-border-hairline p-3.5 transition hover:border-brand-mint/40 hover:bg-surface-mint-subtle/40"
            >
              <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-brand-mint" />
              <div className="text-sm">
                <p className="font-medium text-ink-primary">
                  Papan Antrean Real-Time (/queue-display)
                </p>
                <p className="text-xs text-ink-secondary">
                  Layar monitor ruang tunggu tanpa login dengan pembaruan instan Supabase Realtime.
                </p>
              </div>
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
