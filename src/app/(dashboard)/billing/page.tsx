import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  BillingManager,
  type InvoiceRow,
} from "@/components/billing/BillingManager";

async function BillingContent() {
  const supabase = await createClient();

  const { data: invoices } = await supabase
    .from("invoices")
    .select(
      `
      *,
      appointment:appointments(
        queue_number,
        patient:patients(full_name, mrn),
        doctor:doctors(full_name)
      ),
      items:invoice_items(*)
    `
    )
    .order("created_at", { ascending: false })
    .limit(100);

  return <BillingManager invoices={(invoices ?? []) as unknown as InvoiceRow[]} />;
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 text-sm text-ink-secondary">
          Memuat daftar tagihan kasir...
        </div>
      }
    >
      <BillingContent />
    </Suspense>
  );
}
