"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { logAuditEvent } from "@/lib/audit";

export interface AdminActionResult {
  error: string | null;
  success?: string | null;
}

const medicineSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  unit: z.string().min(1),
  price: z.coerce.number().min(0),
  stock_quantity: z.coerce.number().int().min(0),
  min_stock_alert: z.coerce.number().int().min(0),
});

const serviceSchema = z.object({
  code: z.string().min(2),
  name: z.string().min(2),
  category: z.string().min(2),
  price: z.coerce.number().min(0),
});

const scheduleSchema = z.object({
  doctor_id: z.string().uuid(),
  day_of_week: z.coerce.number().int().min(0).max(6),
  start_time: z.string().min(4),
  end_time: z.string().min(4),
  slot_duration_minutes: z.coerce.number().int().min(5).max(120),
});

const createStaffSchema = z.object({
  email: z.string().email("Email tidak valid."),
  password: z.string().min(6, "Password minimal 6 karakter."),
  full_name: z.string().min(2, "Nama lengkap wajib diisi."),
  role: z.enum(["CLINIC_ADMIN", "RECEPTIONIST", "DOCTOR", "PHARMACIST"]),
  specialization: z.string().optional(),
  str_number: z.string().optional(),
  consultation_fee: z.coerce.number().min(0).optional(),
});

export async function addMedicineAction(
  formData: FormData
): Promise<AdminActionResult> {
  const parsed = medicineSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
    unit: formData.get("unit"),
    price: formData.get("price"),
    stock_quantity: formData.get("stock_quantity"),
    min_stock_alert: formData.get("min_stock_alert"),
  });
  if (!parsed.success) return { error: "Data obat tidak valid." };

  const supabase = await createClient();
  const { error } = await supabase.from("medicines").insert(parsed.data);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/pharmacy");
  return { error: null, success: `Obat ${parsed.data.name} berhasil ditambahkan.` };
}

export async function restockMedicineAction(
  medicineId: string,
  newStock: number,
  newPrice: number
): Promise<AdminActionResult> {
  if (newStock < 0 || newPrice < 0) {
    return { error: "Stok dan harga tidak boleh negatif." };
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("medicines")
    .update({ stock_quantity: newStock, price: newPrice })
    .eq("id", medicineId);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/pharmacy");
  return { error: null, success: `Stok obat diperbarui menjadi ${newStock}.` };
}

export async function addServiceAction(
  formData: FormData
): Promise<AdminActionResult> {
  const parsed = serviceSchema.safeParse({
    code: formData.get("code"),
    name: formData.get("name"),
    category: formData.get("category"),
    price: formData.get("price"),
  });
  if (!parsed.success) return { error: "Data layanan tidak valid." };

  const supabase = await createClient();
  const { error } = await supabase.from("services").insert(parsed.data);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  return { error: null, success: `Layanan ${parsed.data.name} berhasil ditambahkan.` };
}

export async function toggleActiveAction(
  table: "services" | "doctors" | "profiles",
  id: string,
  isActive: boolean
): Promise<AdminActionResult> {
  const supabase = await createClient();
  const { error } = await supabase
    .from(table)
    .update({ is_active: isActive })
    .eq("id", id);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/appointments");
  return {
    error: null,
    success: isActive ? "Status diaktifkan." : "Status dinonaktifkan.",
  };
}

export async function addScheduleAction(
  formData: FormData
): Promise<AdminActionResult> {
  const parsed = scheduleSchema.safeParse({
    doctor_id: formData.get("doctor_id"),
    day_of_week: formData.get("day_of_week"),
    start_time: formData.get("start_time"),
    end_time: formData.get("end_time"),
    slot_duration_minutes: formData.get("slot_duration_minutes"),
  });
  if (!parsed.success) return { error: "Data jadwal praktik tidak valid." };

  const supabase = await createClient();
  const { error } = await supabase.from("doctor_schedules").insert(parsed.data);
  if (error) return { error: error.message };

  revalidatePath("/admin");
  revalidatePath("/appointments");
  return { error: null, success: "Jadwal praktik dokter berhasil ditambahkan." };
}

export async function createStaffAccountAction(
  formData: FormData
): Promise<AdminActionResult> {
  const parsed = createStaffSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    full_name: formData.get("full_name"),
    role: formData.get("role"),
    specialization: formData.get("specialization") || undefined,
    str_number: formData.get("str_number") || undefined,
    consultation_fee: formData.get("consultation_fee") || undefined,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Data staf tidak valid." };
  }

  if (
    parsed.data.role === "DOCTOR" &&
    (!parsed.data.specialization || !parsed.data.str_number)
  ) {
    return {
      error: "Untuk peran Dokter, Spesialisasi/Poli dan Nomor STR wajib diisi.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Sesi tidak valid." };

  const { data: callerProfile } = await supabase
    .from("profiles")
    .select("role, is_active")
    .eq("id", user.id)
    .single();

  if (callerProfile?.role !== "CLINIC_ADMIN" || !callerProfile.is_active) {
    return { error: "Hanya Clinic Admin yang dapat membuat akun staf." };
  }

  let createdUserId: string | null = null;
  try {
    const adminSb = createAdminClient();
    const { data: created, error: authErr } =
      await adminSb.auth.admin.createUser({
        email: parsed.data.email.trim(),
        password: parsed.data.password,
        email_confirm: true,
      });

    if (authErr || !created.user) {
      return { error: authErr?.message ?? "Gagal membuat akun Auth." };
    }
    createdUserId = created.user.id;

    const { error: profErr } = await adminSb.from("profiles").insert({
      id: createdUserId,
      full_name: parsed.data.full_name.trim(),
      role: parsed.data.role,
      is_active: true,
    });

    if (profErr) {
      await adminSb.auth.admin.deleteUser(createdUserId);
      return { error: profErr.message };
    }

    if (parsed.data.role === "DOCTOR") {
      const { error: docErr } = await adminSb.from("doctors").insert({
        user_id: createdUserId,
        full_name: parsed.data.full_name.trim(),
        specialization: parsed.data.specialization!,
        str_number: parsed.data.str_number!,
        consultation_fee: parsed.data.consultation_fee ?? 100000,
        is_active: true,
      });

      if (docErr) {
        // Rollback auth user (otomatis cascade hapus profiles) agar tidak jadi orphan user
        await adminSb.auth.admin.deleteUser(createdUserId);
        return {
          error: docErr.message.includes("duplicate")
            ? "Nomor STR sudah terdaftar pada dokter lain."
            : docErr.message,
        };
      }
    }

    await logAuditEvent({
      action: "STAFF_CREATED",
      entityType: "profiles",
      entityId: createdUserId,
      metadata: { role: parsed.data.role, email: parsed.data.email.trim() },
    });

    revalidatePath("/admin");
    revalidatePath("/appointments");
    return {
      error: null,
      success: `Akun ${parsed.data.full_name} (${parsed.data.email}) berhasil dibuat.`,
    };
  } catch (err) {
    if (createdUserId) {
      try {
        const adminSb = createAdminClient();
        await adminSb.auth.admin.deleteUser(createdUserId);
      } catch {
        // Abaikan jika rollback gagal
      }
    }
    return {
      error: err instanceof Error ? err.message : "Gagal membuat akun staf.",
    };
  }
}
