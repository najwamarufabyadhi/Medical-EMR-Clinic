"use client";

import { useState, useTransition } from "react";
import {
  BarChart3,
  Calendar,
  Database,
  Download,
  Pill,
  Plus,
  Receipt,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/auth/rbac";
import type {
  AuditLog,
  Doctor,
  DoctorSchedule,
  Invoice,
  Medicine,
  Profile,
  Service,
} from "@/types/database";
import {
  addMedicineAction,
  addScheduleAction,
  addServiceAction,
  createStaffAccountAction,
  restockMedicineAction,
  toggleActiveAction,
  type AdminActionResult,
} from "@/app/(dashboard)/admin/actions";

const DAY_NAMES = [
  "Minggu",
  "Senin",
  "Selasa",
  "Rabu",
  "Kamis",
  "Jumat",
  "Sabtu",
];

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const escape = (val: string | number) => {
    const s = String(val).replace(/"/g, '""');
    return `"${s}"`;
  };
  const csv = [
    headers.map(escape).join(","),
    ...rows.map((r) => r.map(escape).join(",")),
  ].join("\n");
  const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

interface AdminManagerProps {
  medicines: Medicine[];
  services: Service[];
  doctors: Doctor[];
  schedules: DoctorSchedule[];
  profiles: Profile[];
  paidInvoices: Invoice[];
  auditLogs: AuditLog[];
}

export function AdminManager({
  medicines,
  services,
  doctors,
  schedules,
  profiles,
  paidInvoices,
  auditLogs,
}: AdminManagerProps) {
  const [tab, setTab] = useState<
    "medicines" | "services" | "doctors" | "staff" | "revenue" | "audit"
  >("medicines");
  const [staffRoleInput, setStaffRoleInput] = useState<
    "RECEPTIONIST" | "DOCTOR" | "PHARMACIST" | "CLINIC_ADMIN"
  >("RECEPTIONIST");
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  function handleFormSubmit(fn: (fd: FormData) => Promise<AdminActionResult>) {
    return (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const form = e.currentTarget;
      const formData = new FormData(form);
      setError(null);
      setSuccess(null);
      startTransition(async () => {
        const res = await fn(formData);
        if (res.error) {
          setError(res.error);
        } else {
          setSuccess(res.success ?? "Berhasil disimpan.");
          form.reset();
        }
      });
    };
  }

  function handleRestock(m: Medicine, delta: number) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await restockMedicineAction(
        m.id,
        m.stock_quantity + delta,
        m.price
      );
      if (res.error) setError(res.error);
      else if (res.success) setSuccess(res.success);
    });
  }

  function handleToggle(
    table: "services" | "doctors" | "profiles",
    id: string,
    nextActive: boolean
  ) {
    setError(null);
    setSuccess(null);
    startTransition(async () => {
      const res = await toggleActiveAction(table, id, nextActive);
      if (res.error) setError(res.error);
      else if (res.success) setSuccess(res.success);
    });
  }

  const totalRevenue = paidInvoices.reduce(
    (sum, i) => sum + Number(i.total_amount),
    0
  );
  const totalConsult = paidInvoices.reduce(
    (sum, i) => sum + Number(i.consultation_amount),
    0
  );
  const totalMedicine = paidInvoices.reduce(
    (sum, i) => sum + Number(i.medicine_amount),
    0
  );
  const totalTreatment = paidInvoices.reduce(
    (sum, i) => sum + Number(i.treatment_amount),
    0
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink-primary">
          Master Data &amp; Manajemen Klinik
        </h1>
        <p className="text-sm text-ink-secondary">
          Kelola master obat, tarif layanan, jadwal praktik dokter, akun staf, dan laporan pendapatan.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "medicines", label: "Master Obat", icon: Pill },
          { id: "services", label: "Tarif Layanan", icon: Receipt },
          { id: "doctors", label: "Dokter & Jadwal", icon: Calendar },
          { id: "staff", label: "Akun Staf", icon: Users },
          { id: "revenue", label: "Laporan Pendapatan", icon: BarChart3 },
          { id: "audit", label: "Audit Trail", icon: ShieldCheck },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition ${
                active
                  ? "bg-brand-mint text-white"
                  : "border border-border-hairline bg-surface-card text-ink-secondary hover:bg-surface-mint-subtle"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-2xl border border-alert-allergy/20 bg-alert-allergy-bg p-4 text-sm text-alert-allergy">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded-2xl border border-brand-mint/30 bg-surface-mint-subtle p-4 text-sm font-medium text-brand-forest">
          {success}
        </div>
      )}

      {tab === "medicines" && (
        <div className="space-y-4">
          <form
            onSubmit={handleFormSubmit(addMedicineAction)}
            className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3"
          >
            <h2 className="text-sm font-semibold text-ink-primary">
              Tambah Master Obat Baru
            </h2>
            <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <input
                name="code"
                required
                placeholder="OBT-009"
                className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
              />
              <input
                name="name"
                required
                placeholder="Nama Obat"
                className="sm:col-span-2 rounded-xl border border-border-hairline px-3 py-2 text-xs"
              />
              <input
                name="unit"
                required
                placeholder="Tablet / Botol"
                className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
              />
              <input
                name="price"
                type="number"
                required
                placeholder="Harga"
                className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
              />
              <input
                name="stock_quantity"
                type="number"
                required
                placeholder="Stok"
                className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
              />
              <input type="hidden" name="min_stock_alert" value="20" />
            </div>
            <Button
              type="submit"
              disabled={isPending}
              size="sm"
              className="rounded-xl bg-brand-mint text-white"
            >
              Simpan Obat
            </Button>
          </form>

          <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3 overflow-x-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-primary">
                Daftar Stok Obat ({medicines.length})
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadCsv(
                    "medicore-stok-obat.csv",
                    ["Kode", "Nama Obat", "Satuan", "Harga", "Stok", "Min Alert"],
                    medicines.map((m) => [
                      m.code,
                      m.name,
                      m.unit,
                      m.price,
                      m.stock_quantity,
                      m.min_stock_alert,
                    ])
                  )
                }
                className="rounded-xl text-xs"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Ekspor CSV Stok
              </Button>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-ink-secondary">
                  <th className="py-2 pr-4">Kode</th>
                  <th className="py-2 pr-4">Nama Obat</th>
                  <th className="py-2 pr-4">Satuan</th>
                  <th className="py-2 pr-4">Harga</th>
                  <th className="py-2 pr-4">Stok</th>
                  <th className="py-2 text-right">Restock Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {medicines.map((m) => (
                  <tr key={m.id}>
                    <td className="py-2.5 pr-4 font-mono">{m.code}</td>
                    <td className="py-2.5 pr-4 font-medium">{m.name}</td>
                    <td className="py-2.5 pr-4">{m.unit}</td>
                    <td className="py-2.5 pr-4 font-mono">
                      {formatCurrency(m.price)}
                    </td>
                    <td
                      className={`py-2.5 pr-4 font-mono font-bold ${
                        m.stock_quantity <= m.min_stock_alert
                          ? "text-alert-allergy"
                          : "text-brand-forest"
                      }`}
                    >
                      {m.stock_quantity}
                    </td>
                    <td className="py-2.5 text-right space-x-1.5">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRestock(m, 10)}
                        className="inline-flex items-center gap-0.5 rounded-lg border border-border-hairline px-2 py-1 text-[11px] font-medium text-brand-forest hover:bg-surface-mint-subtle"
                      >
                        <Plus className="h-3 w-3" /> 10
                      </button>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() => handleRestock(m, 50)}
                        className="inline-flex items-center gap-0.5 rounded-lg border border-border-hairline px-2 py-1 text-[11px] font-medium text-brand-forest hover:bg-surface-mint-subtle"
                      >
                        <Plus className="h-3 w-3" /> 50
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "services" && (
        <div className="space-y-4">
          <form
            onSubmit={handleFormSubmit(addServiceAction)}
            className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3"
          >
            <h2 className="text-sm font-semibold text-ink-primary">
              Tambah Tarif Layanan / Tindakan
            </h2>
            <div className="grid gap-3 sm:grid-cols-4">
              <input
                name="code"
                required
                placeholder="SRV-007"
                className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
              />
              <input
                name="name"
                required
                placeholder="Nama Tindakan"
                className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
              />
              <select
                name="category"
                className="rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-xs"
              >
                <option value="TINDAKAN">TINDAKAN</option>
                <option value="LAB">LAB</option>
                <option value="ADMINISTRASI">ADMINISTRASI</option>
              </select>
              <input
                name="price"
                type="number"
                required
                placeholder="Tarif (Rp)"
                className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
              />
            </div>
            <Button
              type="submit"
              disabled={isPending}
              size="sm"
              className="rounded-xl bg-brand-mint text-white"
            >
              Simpan Layanan
            </Button>
          </form>

          <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3 overflow-x-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-primary">
                Daftar Stok Obat ({medicines.length})
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadCsv(
                    "medicore-stok-obat.csv",
                    ["Kode", "Nama Obat", "Satuan", "Harga", "Stok", "Min Alert"],
                    medicines.map((m) => [
                      m.code,
                      m.name,
                      m.unit,
                      m.price,
                      m.stock_quantity,
                      m.min_stock_alert,
                    ])
                  )
                }
                className="rounded-xl text-xs"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Ekspor CSV Stok
              </Button>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-ink-secondary">
                  <th className="py-2 pr-4">Kode</th>
                  <th className="py-2 pr-4">Layanan</th>
                  <th className="py-2 pr-4">Kategori</th>
                  <th className="py-2 pr-4">Tarif</th>
                  <th className="py-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {services.map((s) => (
                  <tr key={s.id}>
                    <td className="py-2.5 pr-4 font-mono">{s.code}</td>
                    <td className="py-2.5 pr-4 font-medium">{s.name}</td>
                    <td className="py-2.5 pr-4">{s.category}</td>
                    <td className="py-2.5 pr-4 font-mono font-semibold">
                      {formatCurrency(s.price)}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleToggle("services", s.id, !s.is_active)
                        }
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          s.is_active
                            ? "bg-surface-mint-subtle text-brand-forest"
                            : "bg-slate-100 text-ink-secondary"
                        }`}
                      >
                        {s.is_active ? "Aktif" : "Nonaktif"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "doctors" && (
        <div className="space-y-4">
          {doctors.length > 0 && (
            <form
              onSubmit={handleFormSubmit(addScheduleAction)}
              className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3"
            >
              <h2 className="text-sm font-semibold text-ink-primary">
                Tambah Jadwal Praktik Dokter
              </h2>
              <div className="grid gap-3 sm:grid-cols-5">
                <select
                  name="doctor_id"
                  className="rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-xs"
                >
                  {doctors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name}
                    </option>
                  ))}
                </select>
                <select
                  name="day_of_week"
                  className="rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-xs"
                >
                  {DAY_NAMES.map((name, idx) => (
                    <option key={idx} value={idx}>
                      {name}
                    </option>
                  ))}
                </select>
                <input
                  name="start_time"
                  type="time"
                  defaultValue="08:00"
                  className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
                />
                <input
                  name="end_time"
                  type="time"
                  defaultValue="16:00"
                  className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
                />
                <input
                  name="slot_duration_minutes"
                  type="number"
                  defaultValue={15}
                  className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
                />
              </div>
              <Button
                type="submit"
                disabled={isPending}
                size="sm"
                className="rounded-xl bg-brand-mint text-white"
              >
                Tambah Jadwal
              </Button>
            </form>
          )}

          <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3">
            <h2 className="text-sm font-semibold text-ink-primary">
              Daftar Dokter &amp; Jadwal Aktif
            </h2>
            {doctors.map((doc) => {
              const docSched = schedules.filter((s) => s.doctor_id === doc.id);
              return (
                <div
                  key={doc.id}
                  className="rounded-xl border border-border-hairline bg-canvas p-4 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink-primary">
                      {doc.full_name} ({doc.specialization})
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-brand-forest">
                        Jasa: {formatCurrency(doc.consultation_fee)}
                      </span>
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={() =>
                          handleToggle("doctors", doc.id, !doc.is_active)
                        }
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          doc.is_active
                            ? "bg-surface-mint-subtle text-brand-forest"
                            : "bg-alert-allergy-bg text-alert-allergy"
                        }`}
                      >
                        {doc.is_active ? "Aktif" : "Nonaktif"}
                      </button>
                    </div>
                  </div>
                  <p className="text-ink-secondary">STR: {doc.str_number}</p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {docSched.map((s) => (
                      <span
                        key={s.id}
                        className="rounded-lg bg-surface-mint-subtle px-2.5 py-1 font-mono text-[11px] text-brand-forest"
                      >
                        {DAY_NAMES[s.day_of_week]} {s.start_time.slice(0, 5)}-
                        {s.end_time.slice(0, 5)}
                      </span>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "staff" && (
        <div className="space-y-4">
          <form
            onSubmit={handleFormSubmit(createStaffAccountAction)}
            className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3"
          >
            <h2 className="text-sm font-semibold text-ink-primary">
              Buat Akun Staf / Dokter Baru
            </h2>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <input
                name="full_name"
                required
                placeholder="Nama Lengkap"
                className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
              />
              <input
                name="email"
                type="email"
                required
                placeholder="email@medicore.id"
                className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
              />
              <input
                name="password"
                type="password"
                required
                minLength={6}
                placeholder="Password (min. 6)"
                className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
              />
              <select
                name="role"
                value={staffRoleInput}
                onChange={(e) =>
                  setStaffRoleInput(e.target.value as typeof staffRoleInput)
                }
                className="rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-xs"
              >
                <option value="RECEPTIONIST">Resepsionis &amp; Kasir</option>
                <option value="DOCTOR">Dokter Poli</option>
                <option value="PHARMACIST">Apoteker</option>
                <option value="CLINIC_ADMIN">Clinic Admin</option>
              </select>
            </div>

            {staffRoleInput === "DOCTOR" && (
              <div className="grid gap-3 sm:grid-cols-3 pt-1">
                <input
                  name="specialization"
                  required
                  placeholder="Poli / Spesialisasi (mis. Poli Gigi)"
                  className="rounded-xl border border-border-hairline px-3 py-2 text-xs"
                />
                <input
                  name="str_number"
                  required
                  placeholder="Nomor STR"
                  className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
                />
                <input
                  name="consultation_fee"
                  type="number"
                  defaultValue={120000}
                  placeholder="Tarif Konsultasi (Rp)"
                  className="rounded-xl border border-border-hairline px-3 py-2 font-mono text-xs"
                />
              </div>
            )}

            <Button
              type="submit"
              disabled={isPending}
              size="sm"
              className="rounded-xl bg-brand-mint text-white"
            >
              {isPending ? "Membuat Akun..." : "Buat Akun Staf"}
            </Button>
          </form>

          <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
              <Database className="h-4 w-4 text-brand-mint" />
              Akun Staf Terdaftar ({profiles.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border-hairline text-ink-secondary">
                    <th className="py-2 pr-4">Nama Lengkap</th>
                    <th className="py-2 pr-4">Peran (RBAC)</th>
                    <th className="py-2 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline">
                  {profiles.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4 font-medium">{p.full_name}</td>
                      <td className="py-2.5 pr-4">{ROLE_LABELS[p.role]}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          disabled={isPending}
                          onClick={() =>
                            handleToggle("profiles", p.id, !p.is_active)
                          }
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            p.is_active
                              ? "bg-surface-mint-subtle text-brand-forest"
                              : "bg-alert-allergy-bg text-alert-allergy"
                          }`}
                        >
                          {p.is_active ? "Aktif" : "Nonaktif"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === "revenue" && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-border-hairline bg-surface-lime p-5 text-brand-forest space-y-1">
              <p className="text-xs font-medium opacity-80">Total Pendapatan Lunas</p>
              <p className="text-xl font-bold tabular-nums">
                {formatCurrency(totalRevenue)}
              </p>
            </div>
            <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-1">
              <p className="text-xs text-ink-secondary">Jasa Konsultasi</p>
              <p className="text-xl font-bold tabular-nums text-ink-primary">
                {formatCurrency(totalConsult)}
              </p>
            </div>
            <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-1">
              <p className="text-xs text-ink-secondary">Penjualan Obat</p>
              <p className="text-xl font-bold tabular-nums text-ink-primary">
                {formatCurrency(totalMedicine)}
              </p>
            </div>
            <div className="rounded-2xl border border-border-hairline bg-surface-card p-5 space-y-1">
              <p className="text-xs text-ink-secondary">Tindakan Medis</p>
              <p className="text-xl font-bold tabular-nums text-ink-primary">
                {formatCurrency(totalTreatment)}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3 overflow-x-auto">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink-primary">
                Transaksi Lunas Terbaru ({paidInvoices.length})
              </h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadCsv(
                    "medicore-laporan-pendapatan.csv",
                    [
                      "No. Invoice",
                      "Metode",
                      "Waktu Bayar",
                      "Konsultasi",
                      "Obat",
                      "Tindakan",
                      "Total",
                    ],
                    paidInvoices.map((inv) => [
                      inv.invoice_no,
                      inv.payment_method ?? "-",
                      inv.paid_at ?? "-",
                      inv.consultation_amount,
                      inv.medicine_amount,
                      inv.treatment_amount,
                      inv.total_amount,
                    ])
                  )
                }
                className="rounded-xl text-xs"
              >
                <Download className="mr-1.5 h-3.5 w-3.5" />
                Ekspor CSV Pendapatan
              </Button>
            </div>
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-ink-secondary">
                  <th className="py-2 pr-4">No. Invoice</th>
                  <th className="py-2 pr-4">Metode</th>
                  <th className="py-2 pr-4">Waktu Bayar</th>
                  <th className="py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {paidInvoices.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-ink-secondary">
                      Belum ada transaksi lunas.
                    </td>
                  </tr>
                ) : (
                  paidInvoices.map((inv) => (
                    <tr key={inv.id}>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-brand-forest">
                        {inv.invoice_no}
                      </td>
                      <td className="py-2.5 pr-4">{inv.payment_method ?? "-"}</td>
                      <td className="py-2.5 pr-4 font-mono text-ink-secondary">
                        {inv.paid_at
                          ? new Date(inv.paid_at).toLocaleString("id-ID")
                          : "-"}
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold text-ink-primary">
                        {formatCurrency(inv.total_amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "audit" && (
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-ink-primary">
            <ShieldCheck className="h-4 w-4 text-brand-mint" />
            Catatan Audit Sistem ({auditLogs.length})
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline text-ink-secondary">
                  <th className="py-2 pr-4">Waktu</th>
                  <th className="py-2 pr-4">Peran</th>
                  <th className="py-2 pr-4">Aksi</th>
                  <th className="py-2 pr-4">Entitas</th>
                  <th className="py-2">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="py-6 text-center text-ink-secondary"
                    >
                      Belum ada catatan audit (atau jalankan migrasi{" "}
                      <span className="font-mono">
                        20261207000003_security_audit.sql
                      </span>
                      ).
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-4 font-mono text-ink-secondary">
                        {new Date(log.created_at).toLocaleString("id-ID")}
                      </td>
                      <td className="py-2.5 pr-4">
                        {log.actor_role
                          ? ROLE_LABELS[log.actor_role]
                          : "-"}
                      </td>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-brand-forest">
                        {log.action}
                      </td>
                      <td className="py-2.5 pr-4 font-mono">
                        {log.entity_type}
                      </td>
                      <td className="py-2.5 font-mono text-[11px] text-ink-secondary">
                        {JSON.stringify(log.metadata)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
