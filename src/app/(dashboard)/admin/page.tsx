import { Suspense } from "react";
import { createClient } from "@/lib/supabase/server";
import { AdminManager } from "@/components/admin/AdminManager";
import type {
  AuditLog,
  Doctor,
  DoctorSchedule,
  Invoice,
  Medicine,
  Profile,
  Service,
} from "@/types/database";

async function AdminContent() {
  const supabase = await createClient();

  const [
    { data: medicines },
    { data: services },
    { data: doctors },
    { data: schedules },
    { data: profiles },
    { data: paidInvoices },
    { data: auditLogs },
  ] = await Promise.all([
    supabase.from("medicines").select("*").order("name"),
    supabase.from("services").select("*").order("name"),
    supabase.from("doctors").select("*").order("full_name"),
    supabase.from("doctor_schedules").select("*"),
    supabase.from("profiles").select("*").order("full_name"),
    supabase
      .from("invoices")
      .select("*")
      .eq("payment_status", "PAID")
      .order("paid_at", { ascending: false })
      .limit(50),
    supabase
      .from("audit_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  return (
    <AdminManager
      medicines={(medicines ?? []) as Medicine[]}
      services={(services ?? []) as Service[]}
      doctors={(doctors ?? []) as Doctor[]}
      schedules={(schedules ?? []) as DoctorSchedule[]}
      profiles={(profiles ?? []) as Profile[]}
      paidInvoices={(paidInvoices ?? []) as Invoice[]}
      auditLogs={(auditLogs ?? []) as AuditLog[]}
    />
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 text-sm text-ink-secondary">
          Memuat master data klinik...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
