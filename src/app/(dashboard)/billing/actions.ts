"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent } from "@/lib/audit";
import type { PaymentMethod } from "@/types/database";

export async function processPaymentAction(
  invoiceId: string,
  paymentMethod: PaymentMethod
): Promise<{ error: string | null; success: string | null }> {
  const supabase = await createClient();

  const { error } = await supabase.rpc("process_invoice_payment", {
    p_invoice_id: invoiceId,
    p_payment_method: paymentMethod,
  });

  if (error) {
    return { error: error.message, success: null };
  }

  await logAuditEvent({
    action: "INVOICE_PAID",
    entityType: "invoices",
    entityId: invoiceId,
    metadata: { payment_method: paymentMethod },
  });

  revalidatePath("/billing");
  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  revalidatePath("/queue-display");
  return {
    error: null,
    success: `Pembayaran (${paymentMethod}) berhasil dicatat. Kunjungan selesai.`,
  };
}
