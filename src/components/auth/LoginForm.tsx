"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, AlertCircle, Lock, Mail, Monitor } from "lucide-react";
import { Button } from "@/components/ui/button";

interface LoginFormProps {
  redirectTo: string;
  urlError: string | null;
}

export function LoginForm({ redirectTo, urlError }: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    urlError === "inactive_profile"
      ? "Akun Anda belum memiliki profil/peran aktif di tabel profiles. Hubungi Clinic Admin."
      : null
  );
  const [isPending, setIsPending] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setIsPending(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !data.ok) {
        setError(data.error ?? "Email atau password salah.");
        setIsPending(false);
        return;
      }

      const target = redirectTo.startsWith("/") ? redirectTo : "/dashboard";
      window.location.assign(target);
    } catch {
      setError("Gagal terhubung ke server lokal. Pastikan npm run dev aktif.");
      setIsPending(false);
    }
  }

  return (
    <div className="w-full max-w-md space-y-5">
      <div className="rounded-2xl border border-border-hairline bg-surface-card p-8 shadow-xs space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-mint text-white">
            <Activity className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-semibold text-ink-primary">
              MediCore EMR
            </h1>
            <p className="text-xs text-ink-secondary">
              Masuk ke Ruang Kerja Klinis Terpadu
            </p>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-alert-allergy/20 bg-alert-allergy-bg p-3.5 text-xs text-alert-allergy">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="email"
              className="text-sm font-medium text-ink-primary"
            >
              Email Staf / Dokter
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                id="email"
                name="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="dokter@medicore.id"
                className="w-full rounded-xl border border-border-hairline bg-surface-card py-2.5 pl-9 pr-3 text-sm text-ink-primary outline-none transition focus:border-brand-mint focus:ring-2 focus:ring-brand-mint/20"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="password"
              className="text-sm font-medium text-ink-primary"
            >
              Kata Sandi
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
              <input
                id="password"
                name="password"
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-border-hairline bg-surface-card py-2.5 pl-9 pr-3 text-sm text-ink-primary outline-none transition focus:border-brand-mint focus:ring-2 focus:ring-brand-mint/20"
              />
            </div>
          </div>

          <Button
            type="submit"
            disabled={isPending}
            className="w-full rounded-xl bg-brand-mint py-2.5 text-sm font-semibold text-white hover:bg-brand-mint/90"
          >
            {isPending ? "Memverifikasi..." : "Masuk ke Sistem"}
          </Button>
        </form>

        <div className="flex items-center justify-between border-t border-border-hairline pt-4 text-xs text-ink-secondary">
          <Link href="/" className="hover:text-ink-primary">
            &larr; Halaman Status
          </Link>
          <Link
            href="/queue-display"
            className="inline-flex items-center gap-1.5 font-medium text-brand-forest hover:underline"
          >
            <Monitor className="h-3.5 w-3.5" />
            Papan Antrean Publik
          </Link>
        </div>
      </div>

      <div className="rounded-2xl border border-border-hairline bg-surface-lime p-4 text-xs text-brand-forest space-y-1.5">
        <p className="font-semibold">
          Akun Demo (jika sudah dijalankan seed.sql):
        </p>
        <div className="grid grid-cols-2 gap-1 font-mono text-[11px]">
          <span>admin@medicore.id</span>
          <span>resepsionis@medicore.id</span>
          <span>dokter@medicore.id</span>
          <span>apoteker@medicore.id</span>
        </div>
      </div>
    </div>
  );
}
