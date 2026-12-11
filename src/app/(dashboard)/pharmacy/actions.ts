"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent } from "@/lib/audit";

export async function dispensePrescriptionAction(
  prescriptionId: string
): Promise<{ error: string | null; success: string | null }> {
  const supabase = await createClient();

  const { error } = await supabase.rpc("dispense_prescription", {
    p_prescription_id: prescriptionId,
  });

  if (error) {
    return { error: error.message, success: null };
  }

  await logAuditEvent({
    action: "RX_DISPENSED",
    entityType: "prescriptions",
    entityId: prescriptionId,
  });

  revalidatePath("/pharmacy");
  revalidatePath("/billing");
  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  revalidatePath("/queue-display");
  return {
    error: null,
    success: "Obat berhasil diserahkan, stok terpotong otomatis, dan tagihan diteruskan ke Kasir.",
  };
}
