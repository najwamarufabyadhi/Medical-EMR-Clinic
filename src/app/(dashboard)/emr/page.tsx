import { Suspense } from "react";
import Link from "next/link";
import { Lock, Megaphone, Stethoscope } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { APPOINTMENT_STATUS_META, getTodayWibDateString } from "@/lib/format";
import { callNextPatientAction } from "@/app/(dashboard)/emr/actions";
import type { AppointmentStatus } from "@/types/database";

async function EmrQueueContent() {
  const supabase = await createClient();
  const todayStr = getTodayWibDateString();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: currentDoctor } = await supabase
    .from("doctors")
    .select("id, full_name, specialization")
    .eq("user_id", user!.id)
    .maybeSingle();

  let query = supabase
    .from("appointments")
    .select(
      "id, queue_number, appointment_date, slot_time, status, patient:patients(full_name, mrn, allergies), doctor:doctors(full_name, specialization)"
    )
    .order("appointment_date", { ascending: false })
    .order("slot_time", { ascending: true })
    .limit(40);

  if (currentDoctor?.id) {
    query = query.eq("doctor_id", currentDoctor.id);
  }

  const { data: appointments } = await query;

  const list = (appointments ?? []) as unknown as {
    id: string;
    queue_number: string;
    appointment_date: string;
    slot_time: string;
    status: AppointmentStatus;
    patient: { full_name: string; mrn: string; allergies: string[] } | null;
    doctor: { full_name: string; specialization: string } | null;
  }[];

  const nextWaiting = list.find(
    (a) => a.appointment_date === todayStr && a.status === "WAITING"
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink-primary">
            Ruang Pemeriksaan &amp; Rekam Medis (EMR)
          </h1>
          <p className="text-sm text-ink-secondary">
            {currentDoctor
              ? `${currentDoctor.full_name} • ${currentDoctor.specialization}`
              : "Pilih pasien dari antrean untuk mengisi Triase, catatan SOAP, ICD-10, dan E-Resep."}
          </p>
        </div>

        {nextWaiting && (
          <form action={callNextPatientAction.bind(null, nextWaiting.id)}>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-brand-mint px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-mint/90"
            >
              <Megaphone className="h-4 w-4" />
              Panggil Pasien Berikutnya ({nextWaiting.queue_number})
            </button>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-ink-primary">
          Daftar Pasien Poli
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border-hairline text-xs font-semibold text-ink-secondary">
                <th className="py-3 pr-4">Antrean</th>
                <th className="py-3 pr-4">Pasien</th>
                <th className="py-3 pr-4">Waktu</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {list.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-ink-secondary">
                    Belum ada antrean pasien.
                  </td>
                </tr>
              ) : (
                list.map((apt) => {
                  const meta = APPOINTMENT_STATUS_META[apt.status];
                  const isDone =
                    apt.status === "PHARMACY" ||
                    apt.status === "PAYMENT" ||
                    apt.status === "COMPLETED";

                  return (
                    <tr key={apt.id} className="hover:bg-surface-mint-subtle/30">
                      <td className="py-3.5 pr-4 font-mono text-sm font-bold text-brand-forest">
                        {apt.queue_number}
                      </td>
                      <td className="py-3.5 pr-4">
                        <p className="font-medium text-ink-primary">
                          {apt.patient?.full_name ?? "-"}
                        </p>
                        <p className="font-mono text-[11px] text-ink-secondary">
                          {apt.patient?.mrn}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 font-mono text-xs text-ink-secondary">
                        {apt.appointment_date} &bull; {apt.slot_time.slice(0, 5)}
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 text-right">
                        <Link
                          href={`/emr/${apt.id}`}
                          className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                            isDone
                              ? "border border-border-hairline bg-surface-card text-ink-primary hover:bg-surface-mint-subtle"
                              : "bg-brand-mint text-white hover:bg-brand-mint/90"
                          }`}
                        >
                          {isDone ? (
                            <>
                              <Lock className="h-3.5 w-3.5" />
                              Lihat / Addendum
                            </>
                          ) : (
                            <>
                              <Stethoscope className="h-3.5 w-3.5" />
                              Buka EMR
                            </>
                          )}
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default function EmrIndexPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 text-sm text-ink-secondary">
          Memuat daftar pemeriksaan...
        </div>
      }
    >
      <EmrQueueContent />
    </Suspense>
  );
}
