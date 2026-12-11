"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent } from "@/lib/audit";

const patientBaseSchema = z.object({
  full_name: z.string().min(2, "Nama lengkap minimal 2 karakter."),
  nik: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || /^\d{16}$/.test(v), "NIK harus terdiri dari 16 digit angka."),
  date_of_birth: z.string().min(1, "Tanggal lahir wajib diisi."),
  gender: z.enum(["MALE", "FEMALE"]),
  phone: z.string().trim().optional(),
  address: z.string().trim().optional(),
  emergency_contact_name: z.string().trim().optional(),
  emergency_contact_phone: z.string().trim().optional(),
  allergies_raw: z.string().optional(),
});

const updatePatientSchema = patientBaseSchema.extend({
  id: z.string().uuid("ID pasien tidak valid."),
});

export interface ActionResult {
  error: string | null;
  success: string | null;
}

function parseAllergies(raw?: string): string[] {
  return (raw ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

export async function createPatientAction(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = patientBaseSchema.safeParse({
    full_name: formData.get("full_name"),
    nik: formData.get("nik") || undefined,
    date_of_birth: formData.get("date_of_birth"),
    gender: formData.get("gender"),
    phone: formData.get("phone") || undefined,
    address: formData.get("address") || undefined,
    emergency_contact_name: formData.get("emergency_contact_name") || undefined,
    emergency_contact_phone: formData.get("emergency_contact_phone") || undefined,
    allergies_raw: formData.get("allergies_raw") || "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data pasien tidak valid.",
      success: null,
    };
  }

  const supabase = await createClient();

  const { data: mrn, error: mrnError } = await supabase.rpc("generate_next_mrn");
  if (mrnError || !mrn) {
    return {
      error: mrnError?.message ?? "Gagal membuat Nomor Rekam Medis otomatis.",
      success: null,
    };
  }

  const { error: insertError } = await supabase.from("patients").insert({
    mrn,
    nik: parsed.data.nik ?? null,
    full_name: parsed.data.full_name,
    date_of_birth: parsed.data.date_of_birth,
    gender: parsed.data.gender,
    phone: parsed.data.phone ?? null,
    address: parsed.data.address ?? null,
    emergency_contact_name: parsed.data.emergency_contact_name ?? null,
    emergency_contact_phone: parsed.data.emergency_contact_phone ?? null,
    allergies: parseAllergies(parsed.data.allergies_raw),
  });

  if (insertError) {
    return {
      error: insertError.message.includes("duplicate")
        ? "NIK sudah terdaftar pada pasien lain."
        : insertError.message,
      success: null,
    };
  }

  revalidatePath("/patients");
  revalidatePath("/dashboard");
  return {
    error: null,
    success: `Pasien ${parsed.data.full_name} terdaftar dengan No. RM ${mrn}.`,
  };
}

export async function updatePatientAction(
  _prev: ActionResult,
  formData: FormData
): Promise<ActionResult> {
  const parsed = updatePatientSchema.safeParse({
    id: formData.get("id"),
    full_name: formData.get("full_name"),
    nik: formData.get("nik") || undefined,
    date_of_birth: formData.get("date_of_birth"),
    gender: formData.get("gender"),
    phone: formData.get("phone") || undefined,
    address: formData.get("address") || undefined,
    emergency_contact_name: formData.get("emergency_contact_name") || undefined,
    emergency_contact_phone: formData.get("emergency_contact_phone") || undefined,
    allergies_raw: formData.get("allergies_raw") || "",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Data pasien tidak valid.",
      success: null,
    };
  }

  const supabase = await createClient();
  const allergies = parseAllergies(parsed.data.allergies_raw);

  const { error } = await supabase
    .from("patients")
    .update({
      nik: parsed.data.nik ?? null,
      full_name: parsed.data.full_name,
      date_of_birth: parsed.data.date_of_birth,
      gender: parsed.data.gender,
      phone: parsed.data.phone ?? null,
      address: parsed.data.address ?? null,
      emergency_contact_name: parsed.data.emergency_contact_name ?? null,
      emergency_contact_phone: parsed.data.emergency_contact_phone ?? null,
      allergies,
    })
    .eq("id", parsed.data.id);

  if (error) {
    return {
      error: error.message.includes("duplicate")
        ? "NIK sudah digunakan pasien lain."
        : error.message,
      success: null,
    };
  }

  await logAuditEvent({
    action: "PATIENT_UPDATED",
    entityType: "patients",
    entityId: parsed.data.id,
    metadata: { allergies_count: allergies.length },
  });

  revalidatePath("/patients");
  revalidatePath("/appointments");
  revalidatePath("/pharmacy");
  return {
    error: null,
    success: `Profil pasien ${parsed.data.full_name} berhasil diperbarui.`,
  };
}
