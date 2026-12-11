import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { getTodayWibDateString } from "@/lib/format";
import {
  AppointmentManager,
  type AppointmentRow,
} from "@/components/appointments/AppointmentManager";
import type { DoctorSchedule, StaffRole } from "@/types/database";

async function AppointmentsContent() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const todayStr = getTodayWibDateString();

  const [
    { data: profile },
    { data: appointments },
    { data: patients },
    { data: doctors },
    { data: schedules },
  ] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user!.id).single(),
    supabase
      .from("appointments")
      .select(
        "id, patient_id, doctor_id, appointment_date, slot_time, queue_number, status, notes, patient:patients(full_name, mrn, allergies), doctor:doctors(full_name, specialization)"
      )
      .order("appointment_date", { ascending: false })
      .order("slot_time", { ascending: true })
      .limit(200),
    supabase.from("patients").select("id, mrn, full_name").order("full_name"),
    supabase
      .from("doctors")
      .select("id, full_name, specialization")
      .eq("is_active", true)
      .order("full_name"),
    supabase.from("doctor_schedules").select("*"),
  ]);

  return (
    <AppointmentManager
      appointments={(appointments ?? []) as unknown as AppointmentRow[]}
      patients={patients ?? []}
      doctors={doctors ?? []}
      schedules={(schedules ?? []) as DoctorSchedule[]}
      role={(profile?.role ?? "RECEPTIONIST") as StaffRole}
      todayStr={todayStr}
    />
  );
}

export default function AppointmentsPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 text-sm text-ink-secondary">
          Memuat antrean poli...
        </div>
      }
    >
      <AppointmentsContent />
    </Suspense>
  );
}
