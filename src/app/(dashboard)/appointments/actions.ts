"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import type { AppointmentStatus } from "@/types/database";

const bookSchema = z.object({
  patient_id: z.string().uuid("Pilih pasien yang valid."),
  doctor_id: z.string().uuid("Pilih dokter yang valid."),
  appointment_date: z.string().min(1, "Tanggal kunjungan wajib diisi."),
  slot_time: z.string().min(4, "Pilih slot waktu praktik."),
  notes: z.string().optional(),
});

export interface AppointmentActionResult {
  error: string | null;
  success: string | null;
}

export async function bookAppointmentAction(
  _prev: AppointmentActionResult,
  formData: FormData
): Promise<AppointmentActionResult> {
  const parsed = bookSchema.safeParse({
    patient_id: formData.get("patient_id"),
    doctor_id: formData.get("doctor_id"),
    appointment_date: formData.get("appointment_date"),
    slot_time: formData.get("slot_time"),
    notes: formData.get("notes") || undefined,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data antrean tidak valid.",
      success: null,
    };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("book_appointment", {
    p_patient_id: parsed.data.patient_id,
    p_doctor_id: parsed.data.doctor_id,
    p_appointment_date: parsed.data.appointment_date,
    p_slot_time: parsed.data.slot_time,
    p_notes: parsed.data.notes ?? null,
  });

  if (error) {
    return {
      error: error.message.includes("idx_appointments_unique_active_slot")
        ? "Slot waktu tersebut sudah dipesan pasien lain (double-booking dicegah)."
        : error.message,
      success: null,
    };
  }

  revalidatePath("/appointments");
  revalidatePath("/dashboard");
  revalidatePath("/queue-display");
  return {
    error: null,
    success: `Antrean berhasil dibuat dengan nomor ${data?.queue_number ?? "baru"}.`,
  };
}

export async function updateAppointmentStatusAction(
  appointmentId: string,
  status: AppointmentStatus
): Promise<{ error: string | null }> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("appointments")
    .update({ status })
    .eq("id", appointmentId);

  if (error) {
    return { error: error.message };
  }

  revalidatePath("/appointments");
  revalidatePath("/emr");
  revalidatePath("/dashboard");
  revalidatePath("/queue-display");
  return { error: null };
}
