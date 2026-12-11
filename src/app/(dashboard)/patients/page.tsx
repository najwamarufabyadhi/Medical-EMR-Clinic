import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { PatientManager } from "@/components/patients/PatientManager";
import type { Patient, StaffRole } from "@/types/database";

interface PatientsPageProps {
  searchParams: Promise<{ q?: string }>;
}

async function PatientsContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [{ data: profile }, { data: patients }] = await Promise.all([
    supabase.from("profiles").select("role").eq("id", user!.id).single(),
    supabase
      .from("patients")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);

  return (
    <PatientManager
      patients={(patients ?? []) as Patient[]}
      role={(profile?.role ?? "RECEPTIONIST") as StaffRole}
      initialQuery={params.q ?? ""}
    />
  );
}

export default function PatientsPage({ searchParams }: PatientsPageProps) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 text-sm text-ink-secondary">
          Memuat data pasien...
        </div>
      }
    >
      <PatientsContent searchParams={searchParams} />
    </Suspense>
  );
}
