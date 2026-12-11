import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import {
  PharmacyManager,
  type PrescriptionRow,
} from "@/components/pharmacy/PharmacyManager";
import type { Medicine, StaffRole } from "@/types/database";

async function PharmacyContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, { data: prescriptions }, { data: medicines }] =
    await Promise.all([
      supabase.from("profiles").select("role").eq("id", user!.id).single(),
      supabase
        .from("prescriptions")
        .select(
          `
          id, status, created_at, dispensed_at,
          medical_record:medical_records(
            appointment:appointments(
              queue_number,
              patient:patients(full_name, mrn, allergies),
              doctor:doctors(full_name)
            )
          ),
          items:prescription_items(
            id, quantity, dosage_instruction,
            medicine:medicines(name, unit, stock_quantity, price)
          )
        `
        )
        .order("created_at", { ascending: false })
        .limit(30),
      supabase.from("medicines").select("*").order("name"),
    ]);

  return (
    <PharmacyManager
      prescriptions={(prescriptions ?? []) as unknown as PrescriptionRow[]}
      medicines={(medicines ?? []) as Medicine[]}
      role={(profile?.role ?? "PHARMACIST") as StaffRole}
    />
  );
}

export default function PharmacyPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 text-sm text-ink-secondary">
          Memuat antrean E-Resep...
        </div>
      }
    >
      <PharmacyContent />
    </Suspense>
  );
}
