"use client";

import { useActionState, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { CalendarPlus, Clock, Stethoscope, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { APPOINTMENT_STATUS_META } from "@/lib/format";
import type {
  AppointmentStatus,
  Doctor,
  DoctorSchedule,
  Patient,
  StaffRole,
} from "@/types/database";
import {
  bookAppointmentAction,
  updateAppointmentStatusAction,
  type AppointmentActionResult,
} from "@/app/(dashboard)/appointments/actions";

export interface AppointmentRow {
  id: string;
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  slot_time: string;
  queue_number: string;
  status: AppointmentStatus;
  notes: string | null;
  patient: { full_name: string; mrn: string; allergies: string[] } | null;
  doctor: { full_name: string; specialization: string } | null;
}

interface AppointmentManagerProps {
  appointments: AppointmentRow[];
  patients: Pick<Patient, "id" | "mrn" | "full_name">[];
  doctors: Pick<Doctor, "id" | "full_name" | "specialization">[];
  schedules: DoctorSchedule[];
  role: StaffRole;
  todayStr: string;
}

const initialState: AppointmentActionResult = { error: null, success: null };
const PAGE_SIZE = 10;

function generateSlots(
  start: string,
  end: string,
  durationMin: number
): string[] {
  const [sh, sm] = start.split(":").map(Number);
  const [eh, em] = end.split(":").map(Number);
  let cur = sh * 60 + sm;
  const endMin = eh * 60 + em;
  const slots: string[] = [];
  while (cur < endMin) {
    const h = String(Math.floor(cur / 60)).padStart(2, "0");
    const m = String(cur % 60).padStart(2, "0");
    slots.push(`${h}:${m}`);
    cur += durationMin;
  }
  return slots;
}

export function AppointmentManager({
  appointments,
  patients,
  doctors,
  schedules,
  role,
  todayStr,
}: AppointmentManagerProps) {
  const [state, formAction, isPending] = useActionState(
    bookAppointmentAction,
    initialState
  );
  const [isUpdating, startTransition] = useTransition();
  const [selectedDoctor, setSelectedDoctor] = useState(doctors[0]?.id ?? "");
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [filterDate, setFilterDate] = useState("");
  const [filterStatus, setFilterStatus] = useState<"ALL" | AppointmentStatus>(
    "ALL"
  );
  const [page, setPage] = useState(1);

  const canBook = role === "CLINIC_ADMIN" || role === "RECEPTIONIST";

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      if (filterDate && a.appointment_date !== filterDate) return false;
      if (filterStatus !== "ALL" && a.status !== filterStatus) return false;
      return true;
    });
  }, [appointments, filterDate, filterStatus]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAppointments.length / PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const paginatedAppointments = filteredAppointments.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const availableSlots = useMemo(() => {
    if (!selectedDoctor || !selectedDate) return [];
    const dow = new Date(`${selectedDate}T00:00:00`).getDay();
    const docSchedules = schedules.filter(
      (s) => s.doctor_id === selectedDoctor && s.day_of_week === dow
    );
    const allSlots = docSchedules.flatMap((s) =>
      generateSlots(s.start_time, s.end_time, s.slot_duration_minutes)
    );
    const booked = new Set(
      appointments
        .filter(
          (a) =>
            a.doctor_id === selectedDoctor &&
            a.appointment_date === selectedDate &&
            a.status !== "CANCELLED"
        )
        .map((a) => a.slot_time.slice(0, 5))
    );
    return allSlots.map((slot) => ({
      slot,
      isBooked: booked.has(slot),
    }));
  }, [appointments, schedules, selectedDate, selectedDoctor]);

  function handleStatus(id: string, nextStatus: AppointmentStatus) {
    startTransition(async () => {
      await updateAppointmentStatusAction(id, nextStatus);
    });
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-ink-primary">
          Antrean Poli &amp; Penjadwalan
        </h1>
        <p className="text-sm text-ink-secondary">
          Penjadwalan slot dokter anti double-booking dengan pembaruan antrean real-time.
        </p>
      </div>

      {state.error && (
        <div className="rounded-2xl border border-alert-allergy/20 bg-alert-allergy-bg p-4 text-sm text-alert-allergy">
          {state.error}
        </div>
      )}

      {state.success && (
        <div className="rounded-2xl border border-brand-mint/30 bg-surface-mint-subtle p-4 text-sm font-medium text-brand-forest">
          {state.success}
        </div>
      )}

      {canBook && (
        <form
          action={formAction}
          className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-base font-semibold text-ink-primary">
            <CalendarPlus className="h-4 w-4 text-brand-mint" />
            Buat Antrean / Janji Temu Baru
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Pasien *
              </label>
              <select
                name="patient_id"
                required
                className="w-full rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-mint"
              >
                <option value="">Pilih pasien...</option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.mrn} — {p.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Dokter &amp; Poli *
              </label>
              <select
                name="doctor_id"
                required
                value={selectedDoctor}
                onChange={(e) => setSelectedDoctor(e.target.value)}
                className="w-full rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-mint"
              >
                <option value="">Pilih dokter...</option>
                {doctors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.full_name} ({d.specialization})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Tanggal Kunjungan *
              </label>
              <input
                name="appointment_date"
                type="date"
                required
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Slot Waktu Tersedia *
              </label>
              <select
                name="slot_time"
                required
                className="w-full rounded-xl border border-border-hairline bg-surface-card px-3 py-2 font-mono text-sm outline-none focus:border-brand-mint"
              >
                {availableSlots.length === 0 ? (
                  <option value="">Tidak ada jadwal praktik hari ini</option>
                ) : (
                  availableSlots.map(({ slot, isBooked }) => (
                    <option key={slot} value={slot} disabled={isBooked}>
                      {slot} {isBooked ? "(Terisi)" : ""}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <input
              name="notes"
              placeholder="Catatan keluhan singkat / keperluan (opsional)..."
              className="flex-1 rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
            />
            <Button
              type="submit"
              disabled={isPending || availableSlots.length === 0}
              className="rounded-xl bg-brand-mint text-white hover:bg-brand-mint/90"
            >
              {isPending ? "Memproses..." : "Terbitkan Nomor Antrean"}
            </Button>
          </div>
        </form>
      )}

      {/* Queue Table */}
      <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink-primary">
              Daftar Kunjungan &amp; Antrean
            </h2>
            <span className="text-xs text-ink-secondary">
              Menampilkan {filteredAppointments.length} dari {appointments.length} kunjungan
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={filterDate}
              onChange={(e) => {
                setFilterDate(e.target.value);
                setPage(1);
              }}
              aria-label="Filter tanggal kunjungan"
              className="rounded-xl border border-border-hairline bg-canvas px-3 py-1.5 text-xs outline-none focus:border-brand-mint"
            />
            {filterDate && (
              <button
                type="button"
                onClick={() => {
                  setFilterDate("");
                  setPage(1);
                }}
                className="text-xs text-brand-forest hover:underline"
              >
                Reset tanggal
              </button>
            )}
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value as "ALL" | AppointmentStatus);
                setPage(1);
              }}
              aria-label="Filter status antrean"
              className="rounded-xl border border-border-hairline bg-canvas px-3 py-1.5 text-xs outline-none focus:border-brand-mint"
            >
              <option value="ALL">Semua Status</option>
              <option value="WAITING">Menunggu</option>
              <option value="IN_CONSULTATION">Diperiksa</option>
              <option value="PHARMACY">Farmasi</option>
              <option value="PAYMENT">Kasir</option>
              <option value="COMPLETED">Selesai</option>
              <option value="CANCELLED">Dibatalkan</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border-hairline text-xs font-semibold text-ink-secondary">
                <th className="py-3 pr-4">Antrean</th>
                <th className="py-3 pr-4">Pasien</th>
                <th className="py-3 pr-4">Dokter / Poli</th>
                <th className="py-3 pr-4">Jadwal</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {paginatedAppointments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-ink-secondary">
                    Tidak ada antrean yang sesuai filter.
                  </td>
                </tr>
              ) : (
                paginatedAppointments.map((apt) => {
                  const meta = APPOINTMENT_STATUS_META[apt.status];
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
                      <td className="py-3.5 pr-4">
                        <p className="text-ink-primary">
                          {apt.doctor?.full_name ?? "-"}
                        </p>
                        <p className="text-xs text-ink-secondary">
                          {apt.doctor?.specialization}
                        </p>
                      </td>
                      <td className="py-3.5 pr-4 font-mono text-xs text-ink-secondary">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" />
                          {apt.appointment_date} &bull; {apt.slot_time.slice(0, 5)}
                        </span>
                      </td>
                      <td className="py-3.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="py-3.5 text-right space-x-2">
                        {role === "DOCTOR" &&
                          (apt.status === "WAITING" ||
                            apt.status === "IN_CONSULTATION") && (
                            <Link
                              href={`/emr/${apt.id}`}
                              className="inline-flex items-center gap-1 rounded-xl bg-brand-mint px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-mint/90"
                            >
                              <Stethoscope className="h-3.5 w-3.5" />
                              Periksa
                            </Link>
                          )}

                        {canBook && apt.status === "SCHEDULED" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={isUpdating}
                            onClick={() => handleStatus(apt.id, "WAITING")}
                            className="rounded-xl text-xs"
                          >
                            Check-In
                          </Button>
                        )}

                        {canBook &&
                          (apt.status === "SCHEDULED" ||
                            apt.status === "WAITING") && (
                            <button
                              type="button"
                              disabled={isUpdating}
                              onClick={() => handleStatus(apt.id, "CANCELLED")}
                              className="inline-flex items-center gap-1 rounded-xl border border-alert-allergy/20 px-2.5 py-1.5 text-xs font-medium text-alert-allergy hover:bg-alert-allergy-bg"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Batal
                            </button>
                          )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border-hairline pt-3 text-xs text-ink-secondary">
            <span>
              Halaman {currentPage} dari {totalPages}
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-xl text-xs"
              >
                Sebelumnya
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-xl text-xs"
              >
                Berikutnya
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
