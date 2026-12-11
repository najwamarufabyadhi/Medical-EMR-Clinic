"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { CheckCircle2, CreditCard, Printer, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCurrency } from "@/lib/format";
import type { InvoiceItem, PaymentMethod } from "@/types/database";
import { processPaymentAction } from "@/app/(dashboard)/billing/actions";

export interface InvoiceRow {
  id: string;
  invoice_no: string;
  consultation_amount: number;
  medicine_amount: number;
  treatment_amount: number;
  total_amount: number;
  payment_method: PaymentMethod | null;
  payment_status: "UNPAID" | "PAID";
  paid_at: string | null;
  created_at: string;
  appointment: {
    queue_number: string;
    patient: { full_name: string; mrn: string } | null;
    doctor: { full_name: string } | null;
  } | null;
  items: InvoiceItem[];
}

const PAGE_SIZE = 10;

export function BillingManager({ invoices }: { invoices: InvoiceRow[] }) {
  const [isPending, startTransition] = useTransition();
  const [methods, setMethods] = useState<Record<string, PaymentMethod>>({});
  const [statusFilter, setStatusFilter] = useState<"ALL" | "UNPAID" | "PAID">(
    "ALL"
  );
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [printingId, setPrintingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    error: string | null;
    success: string | null;
  }>({ error: null, success: null });

  useEffect(() => {
    const handleAfterPrint = () => setPrintingId(null);
    window.addEventListener("afterprint", handleAfterPrint);
    return () => window.removeEventListener("afterprint", handleAfterPrint);
  }, []);

  function handlePrintReceipt(invoiceId: string) {
    setPrintingId(invoiceId);
    setTimeout(() => {
      window.print();
    }, 50);
  }

  function handlePay(invoiceId: string) {
    const method = methods[invoiceId] ?? "CASH";
    setFeedback({ error: null, success: null });
    startTransition(async () => {
      const res = await processPaymentAction(invoiceId, method);
      setFeedback(res);
    });
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== "ALL" && inv.payment_status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        inv.invoice_no.toLowerCase().includes(q) ||
        (inv.appointment?.patient?.full_name ?? "").toLowerCase().includes(q) ||
        (inv.appointment?.patient?.mrn ?? "").toLowerCase().includes(q)
      );
    });
  }, [invoices, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-xl font-semibold text-ink-primary">
          Kasir &amp; Penagihan (Billing)
        </h1>
        <p className="text-sm text-ink-secondary">
          Kalkulasi otomatis biaya konsultasi, tindakan medis, dan obat E-Resep.
        </p>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-col gap-3 rounded-2xl border border-border-hairline bg-surface-card p-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Cari No. Invoice, nama, atau No. RM..."
            className="w-full rounded-xl border border-border-hairline bg-canvas py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-mint focus:bg-surface-card"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(["ALL", "UNPAID", "PAID"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                statusFilter === st
                  ? "bg-brand-mint text-white"
                  : "border border-border-hairline bg-surface-card text-ink-secondary hover:bg-surface-mint-subtle"
              }`}
            >
              {st === "ALL" ? "Semua" : st === "UNPAID" ? "Belum Lunas" : "Lunas"}
            </button>
          ))}
        </div>
      </div>

      {feedback.error && (
        <div className="rounded-2xl border border-alert-allergy/20 bg-alert-allergy-bg p-4 text-sm text-alert-allergy print:hidden">
          {feedback.error}
        </div>
      )}
      {feedback.success && (
        <div className="rounded-2xl border border-brand-mint/30 bg-surface-mint-subtle p-4 text-sm font-medium text-brand-forest print:hidden">
          {feedback.success}
        </div>
      )}

      {paginated.length === 0 ? (
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-8 text-center text-sm text-ink-secondary print:hidden">
          Tidak ada tagihan yang sesuai filter.
        </div>
      ) : (
        <div className="space-y-4">
          {paginated.map((inv) => {
            const selectedMethod = methods[inv.id] ?? "CASH";
            const hideOnPrint =
              printingId !== null && printingId !== inv.id ? "print:hidden" : "";

            return (
              <div
                key={inv.id}
                className={`rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4 print:border-none print:p-2 ${hideOnPrint}`}
              >
                {/* Print-only Official Clinic Header */}
                <div className="hidden border-b border-border-hairline pb-3 print:block">
                  <p className="text-lg font-bold text-ink-primary">
                    MediCore Clinic &amp; EMR
                  </p>
                  <p className="text-xs text-ink-secondary">
                    Kuitansi Pembayaran Resmi &bull; Dicetak{" "}
                    {new Date().toLocaleString("id-ID")}
                  </p>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-brand-forest">
                        {inv.invoice_no}
                      </span>
                      <span className="font-mono text-xs text-ink-secondary">
                        &bull; {inv.appointment?.queue_number}
                      </span>
                    </div>
                    <h2 className="mt-1 text-base font-semibold text-ink-primary">
                      {inv.appointment?.patient?.full_name ?? "Pasien"} (
                      <span className="font-mono text-xs">
                        {inv.appointment?.patient?.mrn}
                      </span>
                      )
                    </h2>
                    <p className="text-xs text-ink-secondary">
                      Dokter: {inv.appointment?.doctor?.full_name ?? "-"}
                    </p>
                  </div>

                  <div className="text-left sm:text-right">
                    <p className="text-xs text-ink-secondary">Total Tagihan</p>
                    <p className="text-2xl font-bold tabular-nums text-ink-primary">
                      {formatCurrency(inv.total_amount)}
                    </p>
                  </div>
                </div>

                {/* Itemized Breakdown */}
                <div className="rounded-xl border border-border-hairline bg-canvas p-3.5 text-xs space-y-1.5 print:bg-white">
                  {inv.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between"
                    >
                      <span className="text-ink-primary">
                        {item.item_name}{" "}
                        <span className="text-ink-secondary">
                          ({item.quantity}x)
                        </span>
                      </span>
                      <span className="font-mono font-medium text-ink-primary">
                        {formatCurrency(item.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Payment Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  {inv.payment_status === "PAID" ? (
                    <>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-mint-subtle px-3 py-1 text-xs font-semibold text-brand-forest">
                        <CheckCircle2 className="h-3.5 w-3.5 text-brand-mint" />
                        Lunas via {inv.payment_method}
                        {inv.paid_at
                          ? ` • ${new Date(inv.paid_at).toLocaleString("id-ID")}`
                          : ""}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => handlePrintReceipt(inv.id)}
                        className="rounded-xl text-xs print:hidden"
                      >
                        <Printer className="mr-1.5 h-3.5 w-3.5" />
                        Cetak Kuitansi
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="flex items-center gap-2 print:hidden">
                        <span className="text-xs font-medium text-ink-secondary">
                          Metode:
                        </span>
                        {(["CASH", "QRIS", "DEBIT"] as PaymentMethod[]).map(
                          (m) => (
                            <button
                              key={m}
                              type="button"
                              onClick={() =>
                                setMethods((prev) => ({ ...prev, [inv.id]: m }))
                              }
                              className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                                selectedMethod === m
                                  ? "bg-brand-mint text-white"
                                  : "border border-border-hairline bg-surface-card text-ink-secondary hover:bg-surface-mint-subtle"
                              }`}
                            >
                              {m}
                            </button>
                          )
                        )}
                      </div>

                      <Button
                        type="button"
                        disabled={isPending}
                        onClick={() => handlePay(inv.id)}
                        className="rounded-xl bg-brand-mint text-white hover:bg-brand-mint/90 print:hidden"
                      >
                        <CreditCard className="mr-1.5 h-4 w-4" />
                        {isPending ? "Memproses..." : "Konfirmasi Pembayaran"}
                      </Button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-border-hairline bg-surface-card px-5 py-3 text-xs text-ink-secondary print:hidden">
          <span>
            Halaman {currentPage} dari {totalPages} ({filtered.length} tagihan)
          </span>
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-xl text-xs"
            >
              Sebelumnya
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="rounded-xl text-xs"
            >
              Berikutnya
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
