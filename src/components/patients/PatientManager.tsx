"use client";

import { useActionState, useState } from "react";
import { AlertTriangle, Pencil, Plus, Search, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { calculateAge } from "@/lib/format";
import type { Patient, StaffRole } from "@/types/database";
import {
  createPatientAction,
  updatePatientAction,
  type ActionResult,
} from "@/app/(dashboard)/patients/actions";

const initialResult: ActionResult = { error: null, success: null };

interface PatientManagerProps {
  patients: Patient[];
  role: StaffRole;
  initialQuery: string;
}

export function PatientManager({
  patients,
  role,
  initialQuery,
}: PatientManagerProps) {
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
  const [filter, setFilter] = useState(initialQuery);
  const [createState, createFormAction, isCreating] = useActionState(
    createPatientAction,
    initialResult
  );
  const [editState, editFormAction, isEditing] = useActionState(
    updatePatientAction,
    initialResult
  );

  const canWrite = role === "CLINIC_ADMIN" || role === "RECEPTIONIST";
  const activeError = editState.error ?? createState.error;
  const activeSuccess = editState.success ?? createState.success;

  const filteredPatients = patients.filter((p) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      p.full_name.toLowerCase().includes(q) ||
      p.mrn.toLowerCase().includes(q) ||
      (p.nik ?? "").includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-ink-primary">
            Master Data Pasien
          </h1>
          <p className="text-sm text-ink-secondary">
            Pendaftaran pasien baru, pembaruan profil &amp; alergi, dengan No. RM otomatis.
          </p>
        </div>

        {canWrite && (
          <Button
            type="button"
            onClick={() => {
              setEditingPatient(null);
              setShowCreateForm((v) => !v);
            }}
            className="rounded-xl bg-brand-mint text-white hover:bg-brand-mint/90"
          >
            {showCreateForm ? (
              <>
                <X className="mr-1.5 h-4 w-4" /> Tutup Form
              </>
            ) : (
              <>
                <UserPlus className="mr-1.5 h-4 w-4" /> Daftarkan Pasien
              </>
            )}
          </Button>
        )}
      </div>

      {activeError && (
        <div className="rounded-2xl border border-alert-allergy/20 bg-alert-allergy-bg p-4 text-sm text-alert-allergy">
          {activeError}
        </div>
      )}

      {activeSuccess && (
        <div className="rounded-2xl border border-brand-mint/30 bg-surface-mint-subtle p-4 text-sm font-medium text-brand-forest">
          {activeSuccess}
        </div>
      )}

      {/* Create Form */}
      {showCreateForm && canWrite && (
        <form
          action={createFormAction}
          className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4"
        >
          <div className="flex items-center gap-2 text-base font-semibold text-ink-primary">
            <Plus className="h-4 w-4 text-brand-mint" />
            Registrasi Pasien Baru
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Nama Lengkap *
              </label>
              <input
                name="full_name"
                required
                placeholder="Budi Santoso"
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                NIK (16 Digit)
              </label>
              <input
                name="nik"
                maxLength={16}
                placeholder="317401..."
                className="w-full rounded-xl border border-border-hairline px-3 py-2 font-mono text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Tanggal Lahir *
              </label>
              <input
                name="date_of_birth"
                type="date"
                required
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Jenis Kelamin *
              </label>
              <select
                name="gender"
                required
                className="w-full rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-mint"
              >
                <option value="MALE">Laki-laki</option>
                <option value="FEMALE">Perempuan</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                No. Telepon
              </label>
              <input
                name="phone"
                placeholder="0812..."
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Alergi Obat/Makanan (pisahkan koma)
              </label>
              <input
                name="allergies_raw"
                placeholder="Penisilin, Udang"
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-ink-secondary">
                Alamat Lengkap
              </label>
              <input
                name="address"
                placeholder="Jl. Kemang Raya No. 18..."
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Kontak Darurat (Nama &amp; HP)
              </label>
              <div className="flex gap-2">
                <input
                  name="emergency_contact_name"
                  placeholder="Nama"
                  className="w-1/2 rounded-xl border border-border-hairline px-2.5 py-2 text-sm outline-none focus:border-brand-mint"
                />
                <input
                  name="emergency_contact_phone"
                  placeholder="0812..."
                  className="w-1/2 rounded-xl border border-border-hairline px-2.5 py-2 text-sm outline-none focus:border-brand-mint"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="submit"
              disabled={isCreating}
              className="rounded-xl bg-brand-mint text-white hover:bg-brand-mint/90"
            >
              {isCreating ? "Menyimpan..." : "Simpan Pasien & Generate No. RM"}
            </Button>
          </div>
        </form>
      )}

      {/* Edit Form */}
      {editingPatient && canWrite && (
        <form
          key={editingPatient.id}
          action={editFormAction}
          className="rounded-2xl border border-brand-mint/40 bg-surface-card p-6 space-y-4"
        >
          <input type="hidden" name="id" value={editingPatient.id} />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-base font-semibold text-ink-primary">
              <Pencil className="h-4 w-4 text-brand-mint" />
              Edit Profil Pasien ({editingPatient.mrn})
            </div>
            <button
              type="button"
              onClick={() => setEditingPatient(null)}
              className="rounded-lg p-1 text-ink-secondary hover:bg-surface-mint-subtle"
              aria-label="Tutup edit"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Nama Lengkap *
              </label>
              <input
                name="full_name"
                required
                defaultValue={editingPatient.full_name}
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                NIK (16 Digit)
              </label>
              <input
                name="nik"
                maxLength={16}
                defaultValue={editingPatient.nik ?? ""}
                className="w-full rounded-xl border border-border-hairline px-3 py-2 font-mono text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Tanggal Lahir *
              </label>
              <input
                name="date_of_birth"
                type="date"
                required
                defaultValue={editingPatient.date_of_birth}
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Jenis Kelamin *
              </label>
              <select
                name="gender"
                required
                defaultValue={editingPatient.gender}
                className="w-full rounded-xl border border-border-hairline bg-surface-card px-3 py-2 text-sm outline-none focus:border-brand-mint"
              >
                <option value="MALE">Laki-laki</option>
                <option value="FEMALE">Perempuan</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                No. Telepon
              </label>
              <input
                name="phone"
                defaultValue={editingPatient.phone ?? ""}
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Alergi Obat/Makanan (pisahkan koma)
              </label>
              <input
                name="allergies_raw"
                defaultValue={editingPatient.allergies.join(", ")}
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-medium text-ink-secondary">
                Alamat Lengkap
              </label>
              <input
                name="address"
                defaultValue={editingPatient.address ?? ""}
                className="w-full rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Kontak Darurat (Nama &amp; HP)
              </label>
              <div className="flex gap-2">
                <input
                  name="emergency_contact_name"
                  defaultValue={editingPatient.emergency_contact_name ?? ""}
                  placeholder="Nama"
                  className="w-1/2 rounded-xl border border-border-hairline px-2.5 py-2 text-sm outline-none focus:border-brand-mint"
                />
                <input
                  name="emergency_contact_phone"
                  defaultValue={editingPatient.emergency_contact_phone ?? ""}
                  placeholder="0812..."
                  className="w-1/2 rounded-xl border border-border-hairline px-2.5 py-2 text-sm outline-none focus:border-brand-mint"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingPatient(null)}
              className="rounded-xl"
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isEditing}
              className="rounded-xl bg-brand-mint text-white hover:bg-brand-mint/90"
            >
              {isEditing ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        </form>
      )}

      {/* Search & Table */}
      <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4">
        <div className="relative max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-secondary" />
          <input
            type="search"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter No. RM, nama, atau NIK..."
            className="w-full rounded-xl border border-border-hairline bg-canvas py-2 pl-9 pr-3 text-sm outline-none focus:border-brand-mint focus:bg-surface-card"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border-hairline text-xs font-semibold text-ink-secondary">
                <th className="py-3 pr-4">No. RM</th>
                <th className="py-3 pr-4">Nama Pasien</th>
                <th className="py-3 pr-4">Usia / Gender</th>
                <th className="py-3 pr-4">Telepon</th>
                <th className="py-3 pr-4">Alergi</th>
                {canWrite && <th className="py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border-hairline">
              {filteredPatients.length === 0 ? (
                <tr>
                  <td
                    colSpan={canWrite ? 6 : 5}
                    className="py-8 text-center text-ink-secondary"
                  >
                    Belum ada data pasien yang cocok.
                  </td>
                </tr>
              ) : (
                filteredPatients.map((patient) => (
                  <tr key={patient.id} className="hover:bg-surface-mint-subtle/30">
                    <td className="py-3.5 pr-4 font-mono text-xs font-semibold text-brand-forest">
                      {patient.mrn}
                    </td>
                    <td className="py-3.5 pr-4">
                      <p className="font-medium text-ink-primary">
                        {patient.full_name}
                      </p>
                      {patient.nik && (
                        <p className="font-mono text-[11px] text-ink-secondary">
                          NIK: {patient.nik}
                        </p>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 text-ink-secondary">
                      {calculateAge(patient.date_of_birth)} th &bull;{" "}
                      {patient.gender === "MALE" ? "L" : "P"}
                    </td>
                    <td className="py-3.5 pr-4 text-ink-secondary">
                      {patient.phone ?? "-"}
                    </td>
                    <td className="py-3.5 pr-4">
                      {patient.allergies.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {patient.allergies.map((a) => (
                            <span
                              key={a}
                              className="inline-flex items-center gap-1 rounded-full bg-alert-allergy-bg px-2.5 py-0.5 text-xs font-medium text-alert-allergy"
                            >
                              <AlertTriangle className="h-3 w-3" />
                              {a}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="text-xs text-ink-secondary">Tidak ada</span>
                      )}
                    </td>
                    {canWrite && (
                      <td className="py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setShowCreateForm(false);
                            setEditingPatient(patient);
                          }}
                          className="inline-flex items-center gap-1 rounded-xl border border-border-hairline px-2.5 py-1.5 text-xs font-medium text-ink-primary transition hover:bg-surface-mint-subtle"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
