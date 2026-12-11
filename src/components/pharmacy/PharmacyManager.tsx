"use client";

import { useEffect, useState, useTransition } from "react";
import { AlertTriangle, CheckCircle2, PackageCheck, Pill, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import type { Medicine, StaffRole } from "@/types/database";
import { dispensePrescriptionAction } from "@/app/(dashboard)/pharmacy/actions";

export interface PrescriptionRow {
  id: string;
  status: "PENDING" | "DISPENSED";
  created_at: string;
  dispensed_at: string | null;
  medical_record: {
    appointment: {
      queue_number: string;
      patient: {
        full_name: string;
        mrn: string;
        allergies: string[];
      } | null;
      doctor: {
        full_name: string;
      } | null;
    } | null;
  } | null;
  items: {
    id: string;
    quantity: number;
    dosage_instruction: string;
    medicine: {
      name: string;
      unit: string;
      stock_quantity: number;
      price: number;
    } | null;
  }[];
}

interface PharmacyManagerProps {
  prescriptions: PrescriptionRow[];
  medicines: Medicine[];
  role: StaffRole;
}

export function PharmacyManager({
  prescriptions,
  medicines,
  role,
}: PharmacyManagerProps) {
  const [isPending, startTransition] = useTransition();
  const [printingRxId, setPrintingRxId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    error: string | null;
    success: string | null;
  }>({ error: null, success: null });

  useEffect(() => {
    const onAfterPrint = () => setPrintingRxId(null);
    window.addEventListener("afterprint", onAfterPrint);
    return () => window.removeEventListener("afterprint", onAfterPrint);
  }, []);

  function handlePrintLabels(rxId: string) {
    setPrintingRxId(rxId);
    setTimeout(() => window.print(), 60);
  }

  function handleDispense(id: string) {
    setFeedback({ error: null, success: null });
    startTransition(async () => {
      const res = await dispensePrescriptionAction(id);
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-xl font-semibold text-ink-primary">
          Unit Farmasi &amp; E-Resep
        </h1>
        <p className="text-sm text-ink-secondary">
          Verifikasi alergi pasien dan serahkan obat untuk memotong stok secara atomik.
        </p>
      </div>

      {feedback.error && (
        <div className="rounded-2xl border border-alert-allergy/20 bg-alert-allergy-bg p-4 text-sm text-alert-allergy">
          {feedback.error}
        </div>
      )}
      {feedback.success && (
        <div className="rounded-2xl border border-brand-mint/30 bg-surface-mint-subtle p-4 text-sm font-medium text-brand-forest">
          {feedback.success}
        </div>
      )}

      {/* E-Prescriptions List */}
      <section className="space-y-4">
        {prescriptions.length === 0 ? (
          <div className="rounded-2xl border border-border-hairline bg-surface-card p-8 text-center text-sm text-ink-secondary">
            Belum ada E-Resep masuk.
          </div>
        ) : (
          prescriptions.map((rx) => {
            const patient = rx.medical_record?.appointment?.patient;
            const doctor = rx.medical_record?.appointment?.doctor;
            const queueNo = rx.medical_record?.appointment?.queue_number;
            const allergies = patient?.allergies ?? [];
            const hideOnPrint =
              printingRxId !== null && printingRxId !== rx.id
                ? "print:hidden"
                : "";

            return (
              <div
                key={rx.id}
                className={`rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4 print:border-none print:p-0 ${hideOnPrint}`}
              >
                {/* Printable Drug Labels */}
                {printingRxId === rx.id && (
                  <div className="hidden gap-3 print:grid print:grid-cols-2">
                    {rx.items.map((item) => (
                      <div
                        key={`lbl-${item.id}`}
                        className="rounded-xl border border-ink-primary/40 p-3 text-xs space-y-1"
                      >
                        <div className="flex justify-between border-b border-border-hairline pb-1 font-bold">
                          <span>KLINIK MEDICORE</span>
                          <span className="font-mono">{patient?.mrn}</span>
                        </div>
                        <p className="font-semibold">
                          {patient?.full_name ?? "Pasien"}
                        </p>
                        <p className="font-medium text-ink-primary">
                          {item.medicine?.name} ({item.quantity}{" "}
                          {item.medicine?.unit})
                        </p>
                        <p className="rounded bg-slate-100 px-2 py-1 font-semibold">
                          Aturan Pakai: {item.dosage_instruction}
                        </p>
                        <p className="text-[10px] text-ink-secondary">
                          {new Date().toLocaleDateString("id-ID")}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:hidden">
                  <div>
                    <div className="flex items-center gap-2">
                      {queueNo && (
                        <span className="rounded-lg bg-surface-mint-subtle px-2.5 py-0.5 font-mono text-xs font-bold text-brand-forest">
                          {queueNo}
                        </span>
                      )}
                      <span className="font-mono text-xs text-ink-secondary">
                        {patient?.mrn}
                      </span>
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-ink-primary">
                      {patient?.full_name ?? "Pasien"}
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Dokter: {doctor?.full_name ?? "-"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => handlePrintLabels(rx.id)}
                      className="rounded-xl text-xs"
                    >
                      <Printer className="mr-1 h-3.5 w-3.5" />
                      Cetak Etiket
                    </Button>

                    {rx.status === "DISPENSED" ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-mint-subtle px-3 py-1 text-xs font-semibold text-brand-forest">
                        <CheckCircle2 className="h-3.5 w-3.5 text-brand-mint" />
                        Sudah Diserahkan
                      </span>
                    ) : (
                      role === "PHARMACIST" && (
                        <Button
                          type="button"
                          disabled={isPending}
                          onClick={() => handleDispense(rx.id)}
                          className="rounded-xl bg-brand-mint text-white hover:bg-brand-mint/90"
                        >
                          <PackageCheck className="mr-1.5 h-4 w-4" />
                          {isPending ? "Memproses..." : "Serahkan Obat (Dispense)"}
                        </Button>
                      )
                    )}
                  </div>
                </div>

                {allergies.length > 0 && (
                  <div className="flex items-center gap-2 rounded-xl border border-alert-allergy/20 bg-alert-allergy-bg px-3.5 py-2.5 text-xs font-medium text-alert-allergy">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>Riwayat Alergi Pasien: {allergies.join(", ")}</span>
                  </div>
                )}

                <div className="overflow-x-auto print:hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border-hairline text-ink-secondary">
                        <th className="py-2 pr-4">Nama Obat</th>
                        <th className="py-2 pr-4">Jumlah</th>
                        <th className="py-2 pr-4">Aturan Pakai</th>
                        <th className="py-2">Stok Gudang</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-hairline">
                      {rx.items.map((item) => (
                        <tr key={item.id}>
                          <td className="py-2.5 pr-4 font-medium text-ink-primary">
                            {item.medicine?.name ?? "-"}
                          </td>
                          <td className="py-2.5 pr-4 font-mono">
                            {item.quantity} {item.medicine?.unit}
                          </td>
                          <td className="py-2.5 pr-4 text-ink-secondary">
                            {item.dosage_instruction}
                          </td>
                          <td className="py-2.5 font-mono text-ink-secondary">
                            {item.medicine?.stock_quantity ?? 0} {item.medicine?.unit}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })
        )}
      </section>

      {/* Low Stock Overview */}
      <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4 print:hidden">
        <div className="flex items-center gap-2 text-base font-semibold text-ink-primary">
          <Pill className="h-4 w-4 text-brand-mint" />
          Monitoring Stok Obat
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {medicines.map((m) => {
            const isLow = m.stock_quantity <= m.min_stock_alert;
            return (
              <div
                key={m.id}
                className={`rounded-xl border p-3.5 text-xs ${
                  isLow
                    ? "border-alert-allergy/30 bg-alert-allergy-bg"
                    : "border-border-hairline bg-canvas"
                }`}
              >
                <p className="font-mono text-[11px] text-ink-secondary">
                  {m.code}
                </p>
                <p className="mt-0.5 font-semibold text-ink-primary">
                  {m.name}
                </p>
                <div className="mt-2 flex items-center justify-between">
                  <span
                    className={`font-mono font-bold ${
                      isLow ? "text-alert-allergy" : "text-brand-forest"
                    }`}
                  >
                    Stok: {m.stock_quantity} {m.unit}
                  </span>
                  <span className="text-ink-secondary">
                    {formatCurrency(m.price)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
