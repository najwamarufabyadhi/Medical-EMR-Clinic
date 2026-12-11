import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getTodayWibDateString } from "@/lib/format";
import {
  ClinicalShell,
  type ShellContextSummary,
  type ShellNotification,
} from "@/components/layout/ClinicalShell";
import type { Profile } from "@/types/database";

async function AuthenticatedShell({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single();

  if (!profile || !profile.is_active) {
    redirect("/login?error=inactive_profile");
  }

  const typedProfile = profile as Profile;
  const todayStr = getTodayWibDateString();

  const [{ count: waitingToday }, { count: inConsultationToday }] =
    await Promise.all([
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("appointment_date", todayStr)
        .eq("status", "WAITING"),
      supabase
        .from("appointments")
        .select("id", { count: "exact", head: true })
        .eq("appointment_date", todayStr)
        .eq("status", "IN_CONSULTATION"),
    ]);

  let pendingRx: number | null = null;
  if (typedProfile.role === "DOCTOR" || typedProfile.role === "PHARMACIST") {
    const { count } = await supabase
      .from("prescriptions")
      .select("id", { count: "exact", head: true })
      .eq("status", "PENDING");
    pendingRx = count ?? 0;
  }

  let unpaidInvoices: number | null = null;
  if (
    typedProfile.role === "CLINIC_ADMIN" ||
    typedProfile.role === "RECEPTIONIST"
  ) {
    const { count } = await supabase
      .from("invoices")
      .select("id", { count: "exact", head: true })
      .eq("payment_status", "UNPAID");
    unpaidInvoices = count ?? 0;
  }

  let lowStockMedicines: number | null = null;
  if (
    typedProfile.role === "CLINIC_ADMIN" ||
    typedProfile.role === "PHARMACIST"
  ) {
    const { data: meds } = await supabase
      .from("medicines")
      .select("stock_quantity, min_stock_alert");
    lowStockMedicines = (meds ?? []).filter(
      (m) => m.stock_quantity <= m.min_stock_alert
    ).length;
  }

  const contextSummary: ShellContextSummary = {
    waitingToday: waitingToday ?? 0,
    inConsultationToday: inConsultationToday ?? 0,
    pendingRx,
    unpaidInvoices,
    lowStockMedicines,
  };

  const notifications: ShellNotification[] = [];
  if (lowStockMedicines && lowStockMedicines > 0) {
    notifications.push({
      id: "low-stock",
      title: `${lowStockMedicines} Obat Stok Menipis`,
      description: "Segera lakukan restock di Master Obat.",
      href: typedProfile.role === "CLINIC_ADMIN" ? "/admin" : "/pharmacy",
      tone: "alert",
    });
  }
  if (pendingRx && pendingRx > 0) {
    notifications.push({
      id: "pending-rx",
      title: `${pendingRx} E-Resep Menunggu`,
      description: "Resep siap diverifikasi & diserahkan di Farmasi.",
      href: "/pharmacy",
      tone: "mint",
    });
  }
  if (unpaidInvoices && unpaidInvoices > 0) {
    notifications.push({
      id: "unpaid-inv",
      title: `${unpaidInvoices} Tagihan Belum Lunas`,
      description: "Menunggu proses pembayaran di Kasir.",
      href: "/billing",
      tone: "mint",
    });
  }
  if ((waitingToday ?? 0) > 0 && (typedProfile.role === "DOCTOR" || typedProfile.role === "RECEPTIONIST")) {
    notifications.push({
      id: "waiting-today",
      title: `${waitingToday} Pasien Menunggu Poli`,
      description: "Antrean poli aktif hari ini.",
      href: typedProfile.role === "DOCTOR" ? "/emr" : "/appointments",
      tone: "mint",
    });
  }

  return (
    <ClinicalShell
      profile={typedProfile}
      contextSummary={contextSummary}
      notifications={notifications}
    >
      {children}
    </ClinicalShell>
  );
}

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-canvas text-sm text-ink-secondary">
          Memuat ruang kerja MediCore...
        </div>
      }
    >
      <AuthenticatedShell>{children}</AuthenticatedShell>
    </Suspense>
  );
}
