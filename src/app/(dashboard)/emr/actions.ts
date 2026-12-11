"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent } from "@/lib/audit";

const emrSchema = z.object({
  appointment_id: z.string().uuid(),
  patient_id: z.string().uuid(),
  doctor_id: z.string().uuid(),
  bp: z.string().optional(),
  hr: z.string().optional(),
  temp: z.string().optional(),
  weight: z.string().optional(),
  height: z.string().optional(),
  subjective: z.string().min(3, "Keluhan utama (Subjective) wajib diisi."),
  objective: z.string().optional(),
  assessment: z.string().min(2, "Diagnosis kerja (Assessment) wajib diisi."),
  icd10_code: z.string().optional(),
  plan: z.string().optional(),
});

export interface EmrActionState {
  error: string | null;
  success: string | null;
}

export async function callNextPatientAction(appointmentId: string) {
  const supabase = await createClient();
  await supabase
    .from("appointments")
    .update({ status: "IN_CONSULTATION" })
    .eq("id", appointmentId);

  revalidatePath("/emr");
  revalidatePath("/appointments");
  revalidatePath("/queue-display");
  redirect(`/emr/${appointmentId}`);
}

export async function saveAndLockEmrAction(
  payload: {
    appointmentId: string;
    patientId: string;
    doctorId: string;
    vitalSigns: {
      bp?: string;
      hr?: number;
      temp?: number;
      weight?: number;
      height?: number;
    };
    subjective: string;
    objective: string;
    assessment: string;
    icd10Code: string;
    plan: string;
    serviceIds: string[];
    prescriptionItems: {
      medicineId: string;
      quantity: number;
      dosageInstruction: string;
      notes?: string;
    }[];
    lockNow: boolean;
  }
): Promise<EmrActionState> {
  const parsed = emrSchema.safeParse({
    appointment_id: payload.appointmentId,
    patient_id: payload.patientId,
    doctor_id: payload.doctorId,
    subjective: payload.subjective,
    objective: payload.objective,
    assessment: payload.assessment,
    icd10_code: payload.icd10Code,
    plan: payload.plan,
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data SOAP belum lengkap.",
      success: null,
    };
  }

  const supabase = await createClient();

  // Upsert medical record (selama belum terkunci)
  const { data: existing } = await supabase
    .from("medical_records")
    .select("id, is_locked")
    .eq("appointment_id", payload.appointmentId)
    .maybeSingle();

  if (existing?.is_locked) {
    return {
      error: "Rekam medis sudah dikunci. Gunakan fitur Addendum untuk catatan tambahan.",
      success: null,
    };
  }

  let recordId = existing?.id;

  if (recordId) {
    const { error: updateErr } = await supabase
      .from("medical_records")
      .update({
        vital_signs: payload.vitalSigns,
        subjective: payload.subjective,
        objective: payload.objective || null,
        assessment: payload.assessment,
        icd10_code: payload.icd10Code || null,
        plan: payload.plan || null,
      })
      .eq("id", recordId);

    if (updateErr) {
      return { error: updateErr.message, success: null };
    }
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from("medical_records")
      .insert({
        appointment_id: payload.appointmentId,
        patient_id: payload.patientId,
        doctor_id: payload.doctorId,
        vital_signs: payload.vitalSigns,
        subjective: payload.subjective,
        objective: payload.objective || null,
        assessment: payload.assessment,
        icd10_code: payload.icd10Code || null,
        plan: payload.plan || null,
      })
      .select("id")
      .single();

    if (insertErr || !inserted) {
      return {
        error: insertErr?.message ?? "Gagal menyimpan rekam medis.",
        success: null,
      };
    }
    recordId = inserted.id;
  }

  if (!payload.lockNow) {
    await logAuditEvent({
      action: "EMR_DRAFT_SAVED",
      entityType: "medical_records",
      entityId: recordId,
      metadata: { appointment_id: payload.appointmentId, icd10_code: payload.icd10Code },
    });
    revalidatePath(`/emr/${payload.appointmentId}`);
    return { error: null, success: "Draft rekam medis berhasil disimpan." };
  }

  // Buat E-Resep jika ada item obat (retry-safe jika sebelumnya gagal lock)
  const hasPrescription = payload.prescriptionItems.length > 0;
  if (hasPrescription) {
    const { data: existingRx } = await supabase
      .from("prescriptions")
      .select("id")
      .eq("medical_record_id", recordId)
      .maybeSingle();

    if (!existingRx) {
      const { data: rx, error: rxErr } = await supabase
        .from("prescriptions")
        .insert({
          medical_record_id: recordId,
          status: "PENDING",
        })
        .select("id")
        .single();

      if (rxErr || !rx) {
        return {
          error: rxErr?.message ?? "Gagal membuat E-Resep.",
          success: null,
        };
      }

      const { error: itemsErr } = await supabase
        .from("prescription_items")
        .insert(
          payload.prescriptionItems.map((item) => ({
            prescription_id: rx.id,
            medicine_id: item.medicineId,
            quantity: item.quantity,
            dosage_instruction: item.dosageInstruction,
            notes: item.notes || null,
          }))
        );

      if (itemsErr) {
        return { error: itemsErr.message, success: null };
      }
    }
  }

  // Kunci rekam medis & transisi status kunjungan secara atomik
  const { error: lockErr } = await supabase.rpc("lock_medical_record", {
    p_record_id: recordId,
    p_has_prescription: hasPrescription,
    p_service_ids: payload.serviceIds,
  });

  if (lockErr) {
    return { error: lockErr.message, success: null };
  }

  await logAuditEvent({
    action: "EMR_LOCKED",
    entityType: "medical_records",
    entityId: recordId,
    metadata: {
      appointment_id: payload.appointmentId,
      has_prescription: hasPrescription,
      icd10_code: payload.icd10Code,
    },
  });

  revalidatePath("/emr");
  revalidatePath(`/emr/${payload.appointmentId}`);
  revalidatePath("/appointments");
  revalidatePath("/pharmacy");
  revalidatePath("/billing");
  revalidatePath("/queue-display");

  return {
    error: null,
    success: hasPrescription
      ? "Rekam medis dikunci & E-Resep dikirim ke Farmasi."
      : "Rekam medis dikunci & tagihan diteruskan ke Kasir.",
  };
}

export async function addAddendumAction(
  medicalRecordId: string,
  appointmentId: string,
  doctorId: string,
  content: string
): Promise<EmrActionState> {
  if (!content || content.trim().length < 3) {
    return { error: "Isi addendum minimal 3 karakter.", success: null };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("medical_record_addendums").insert({
    medical_record_id: medicalRecordId,
    doctor_id: doctorId,
    content: content.trim(),
  });

  if (error) {
    return { error: error.message, success: null };
  }

  await logAuditEvent({
    action: "EMR_ADDENDUM",
    entityType: "medical_records",
    entityId: medicalRecordId,
    metadata: { appointment_id: appointmentId },
  });

  revalidatePath(`/emr/${appointmentId}`);
  return { error: null, success: "Addendum berhasil ditambahkan." };
}
