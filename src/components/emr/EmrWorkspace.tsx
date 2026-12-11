"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ChevronDown,
  ChevronUp,
  FilePlus2,
  History,
  Lock,
  Pill,
  Plus,
  Printer,
  Save,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import icd10List from "@/data/icd10.json";
import { calculateAge, formatCurrency } from "@/lib/format";
import type {
  MedicalRecord,
  MedicalRecordAddendum,
  Medicine,
  Patient,
  Service,
  VitalSigns,
} from "@/types/database";
import {
  addAddendumAction,
  saveAndLockEmrAction,
} from "@/app/(dashboard)/emr/actions";

export interface PastMedicalRecordItem {
  id: string;
  created_at: string;
  vital_signs: VitalSigns | null;
  subjective: string;
  assessment: string;
  icd10_code: string | null;
  plan: string | null;
  doctor: {
    full_name: string;
    specialization: string;
  } | null;
}

interface EmrWorkspaceProps {
  appointmentId: string;
  queueNumber: string;
  doctorId: string;
  doctorName: string;
  patient: Patient;
  record: MedicalRecord | null;
  addendums: MedicalRecordAddendum[];
  lockedPrescriptionItems?: {
    id: string;
    quantity: number;
    dosage_instruction: string;
    medicine: { name: string; unit: string } | null;
  }[];
  pastRecords?: PastMedicalRecordItem[];
  medicines: Medicine[];
  services: Service[];
}

interface DraftRxItem {
  medicineId: string;
  quantity: number;
  dosageInstruction: string;
  notes: string;
}

const DRUG_CLASS_ALIASES: Record<string, string[]> = {
  penisilin: ["amoxicillin", "ampicillin", "amoksisilin", "penicillin"],
  penicillin: ["amoxicillin", "ampicillin", "amoksisilin", "penisilin"],
  nsaid: ["asam mefenamat", "ibuprofen", "diklofenak", "meloxicam", "ketorolac"],
  sulfa: ["cotrimoxazole", "sulfamethoxazole"],
};

function findAllergyConflicts(
  rxItems: DraftRxItem[],
  medicines: Medicine[],
  allergies: string[]
): { medicineName: string; allergy: string }[] {
  if (allergies.length === 0 || rxItems.length === 0) return [];
  const conflicts: { medicineName: string; allergy: string }[] = [];

  for (const item of rxItems) {
    const med = medicines.find((m) => m.id === item.medicineId);
    if (!med) continue;
    const medNameLower = med.name.toLowerCase();

    for (const allergy of allergies) {
      const tokens = allergy
        .toLowerCase()
        .split(/[\s/,]+/)
        .filter((t) => t.length >= 3);

      const directMatch = tokens.some((t) => medNameLower.includes(t));
      const classMatch = tokens.some((t) =>
        (DRUG_CLASS_ALIASES[t] ?? []).some((alias) =>
          medNameLower.includes(alias)
        )
      );

      if (directMatch || classMatch) {
        conflicts.push({ medicineName: med.name, allergy });
      }
    }
  }
  return conflicts;
}

export function EmrWorkspace({
  appointmentId,
  queueNumber,
  doctorId,
  doctorName,
  patient,
  record,
  addendums,
  lockedPrescriptionItems = [],
  pastRecords = [],
  medicines,
  services,
}: EmrWorkspaceProps) {
  const isLocked = Boolean(record?.is_locked);
  const draftStorageKey = `medicore_draft_rx_${appointmentId}`;
  const [isPending, startTransition] = useTransition();
  const [showHistory, setShowHistory] = useState(pastRecords.length > 0);
  const [certMode, setCertMode] = useState<"SAKIT" | "SEHAT" | null>(null);
  const [restDays, setRestDays] = useState(2);
  const [feedback, setFeedback] = useState<{
    error: string | null;
    success: string | null;
  }>({ error: null, success: null });

  useEffect(() => {
    const onAfterPrint = () => setCertMode(null);
    window.addEventListener("afterprint", onAfterPrint);
    return () => window.removeEventListener("afterprint", onAfterPrint);
  }, []);

  function handlePrintCertificate(mode: "SAKIT" | "SEHAT") {
    setCertMode(mode);
    setTimeout(() => window.print(), 60);
  }

  // Vital Signs
  const [bp, setBp] = useState(record?.vital_signs?.bp ?? "");
  const [hr, setHr] = useState(record?.vital_signs?.hr?.toString() ?? "");
  const [temp, setTemp] = useState(record?.vital_signs?.temp?.toString() ?? "");
  const [weight, setWeight] = useState(
    record?.vital_signs?.weight?.toString() ?? ""
  );
  const [height, setHeight] = useState(
    record?.vital_signs?.height?.toString() ?? ""
  );

  // SOAP
  const [subjective, setSubjective] = useState(record?.subjective ?? "");
  const [objective, setObjective] = useState(record?.objective ?? "");
  const [assessment, setAssessment] = useState(record?.assessment ?? "");
  const [icd10Code, setIcd10Code] = useState(record?.icd10_code ?? "");
  const [icdSearch, setIcdSearch] = useState("");
  const [plan, setPlan] = useState(record?.plan ?? "");

  // Services & E-Resep
  const [selectedServices, setSelectedServices] = useState<string[]>([]);
  const [rxItems, setRxItems] = useState<DraftRxItem[]>(() => {
    if (isLocked || typeof window === "undefined") return [];
    try {
      const saved = window.localStorage.getItem(draftStorageKey);
      return saved ? (JSON.parse(saved) as DraftRxItem[]) : [];
    } catch {
      return [];
    }
  });

  // Addendum
  const [addendumText, setAddendumText] = useState("");

  // Persist draft Rx items locally while EMR is unlocked
  useEffect(() => {
    if (isLocked) return;
    try {
      if (rxItems.length > 0) {
        window.localStorage.setItem(draftStorageKey, JSON.stringify(rxItems));
      } else {
        window.localStorage.removeItem(draftStorageKey);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [draftStorageKey, isLocked, rxItems]);

  const allergyConflicts = useMemo(
    () => findAllergyConflicts(rxItems, medicines, patient.allergies),
    [rxItems, medicines, patient.allergies]
  );

  const filteredIcd = icd10List.filter((item) => {
    const q = icdSearch.trim().toLowerCase();
    if (!q) return false;
    return (
      item.code.toLowerCase().includes(q) ||
      item.name.toLowerCase().includes(q)
    );
  });

  function toggleService(id: string) {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }

  function addRxRow() {
    if (medicines.length === 0) return;
    setRxItems((prev) => [
      ...prev,
      {
        medicineId: medicines[0].id,
        quantity: 1,
        dosageInstruction: "3x1 Sesudah Makan",
        notes: "",
      },
    ]);
  }

  function handleSubmit(lockNow: boolean) {
    setFeedback({ error: null, success: null });
    startTransition(async () => {
      const res = await saveAndLockEmrAction({
        appointmentId,
        patientId: patient.id,
        doctorId,
        vitalSigns: {
          bp: bp || undefined,
          hr: hr ? Number(hr) : undefined,
          temp: temp ? Number(temp) : undefined,
          weight: weight ? Number(weight) : undefined,
          height: height ? Number(height) : undefined,
        },
        subjective,
        objective,
        assessment,
        icd10Code,
        plan,
        serviceIds: selectedServices,
        prescriptionItems: rxItems,
        lockNow,
      });

      if (!res.error && lockNow) {
        try {
          window.localStorage.removeItem(draftStorageKey);
        } catch {
          // ignore
        }
      }
      setFeedback(res);
    });
  }

  function handleAddendum() {
    if (!record) return;
    setFeedback({ error: null, success: null });
    startTransition(async () => {
      const res = await addAddendumAction(
        record.id,
        appointmentId,
        doctorId,
        addendumText
      );
      if (!res.error) setAddendumText("");
      setFeedback(res);
    });
  }

  return (
    <div className="space-y-6">
      {/* Printable Medical Certificate (Visible only when certMode is active) */}
      {certMode && (
        <div className="hidden rounded-2xl border border-border-hairline bg-white p-8 space-y-6 print:block">
          <div className="border-b border-border-hairline pb-4 text-center">
            <h2 className="text-xl font-bold text-ink-primary">
              KLINIK MEDICORE EMR
            </h2>
            <p className="text-xs text-ink-secondary">
              Surat Keterangan {certMode === "SAKIT" ? "Sakit" : "Sehat"}
            </p>
          </div>

          <div className="space-y-3 text-sm text-ink-primary">
            <p>Yang bertanda tangan di bawah ini, dokter pemeriksa pada Klinik MediCore, menerangkan bahwa:</p>
            <div className="grid grid-cols-2 gap-2 rounded-xl border border-border-hairline p-4 text-xs">
              <div>
                <span className="text-ink-secondary">Nama Pasien:</span>{" "}
                <strong>{patient.full_name}</strong>
              </div>
              <div>
                <span className="text-ink-secondary">No. RM:</span>{" "}
                <strong className="font-mono">{patient.mrn}</strong>
              </div>
              <div>
                <span className="text-ink-secondary">Usia / Gender:</span>{" "}
                {calculateAge(patient.date_of_birth)} th /{" "}
                {patient.gender === "MALE" ? "Laki-laki" : "Perempuan"}
              </div>
              <div>
                <span className="text-ink-secondary">Alamat:</span>{" "}
                {patient.address ?? "-"}
              </div>
            </div>

            {certMode === "SAKIT" ? (
              <p>
                Berdasarkan hasil pemeriksaan medis hari ini, pasien tersebut dalam kondisi sakit dan memerlukan istirahat selama{" "}
                <strong>{restDays} hari</strong> terhitung mulai{" "}
                <strong>{new Date().toLocaleDateString("id-ID")}</strong>.
              </p>
            ) : (
              <p>
                Berdasarkan hasil pemeriksaan fisik dan tanda vital hari ini, pasien tersebut dinyatakan dalam kondisi{" "}
                <strong>SEHAT</strong> secara klinis.
              </p>
            )}
          </div>

          <div className="pt-8 text-right text-xs text-ink-primary">
            <p>
              Jakarta,{" "}
              {new Date().toLocaleDateString("id-ID", {
                day: "2-digit",
                month: "long",
                year: "numeric",
              })}
            </p>
            <p className="mt-12 font-semibold underline">{doctorName}</p>
            <p className="text-ink-secondary">Dokter Pemeriksa</p>
          </div>
        </div>
      )}

      <div className={`space-y-6 ${certMode ? "print:hidden" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href="/emr"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-ink-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Kembali ke Daftar Pasien
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-border-hairline bg-surface-card px-2.5 py-1 text-xs">
            <span className="text-ink-secondary">Istirahat:</span>
            <input
              type="number"
              min={1}
              max={14}
              value={restDays}
              onChange={(e) => setRestDays(Math.max(1, Number(e.target.value)))}
              className="w-10 text-center font-mono font-semibold outline-none"
              aria-label="Lama hari istirahat"
            />
            <span className="text-ink-secondary">hr</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handlePrintCertificate("SAKIT")}
            className="rounded-xl text-xs"
          >
            <Printer className="mr-1 h-3.5 w-3.5" /> Surat Sakit
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => handlePrintCertificate("SEHAT")}
            className="rounded-xl text-xs"
          >
            <Printer className="mr-1 h-3.5 w-3.5" /> Surat Sehat
          </Button>
          {isLocked && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-mint-subtle px-3.5 py-1 text-xs font-semibold text-brand-forest">
              <Lock className="h-3.5 w-3.5 text-brand-mint" />
              Rekam Medis Terkunci
            </span>
          )}
        </div>
      </div>

      {/* Patient Header Card */}
      <section className="rounded-2xl border border-border-hairline bg-surface-card p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="rounded-lg bg-surface-mint-subtle px-2.5 py-1 font-mono text-xs font-bold text-brand-forest">
                {queueNumber}
              </span>
              <span className="font-mono text-xs font-medium text-ink-secondary">
                {patient.mrn}
              </span>
            </div>
            <h1 className="mt-1.5 text-xl font-semibold text-ink-primary">
              {patient.full_name}
            </h1>
            <p className="text-sm text-ink-secondary">
              {calculateAge(patient.date_of_birth)} tahun &bull;{" "}
              {patient.gender === "MALE" ? "Laki-laki" : "Perempuan"} &bull;
              Pemeriksa: {doctorName}
            </p>
          </div>
        </div>

        {patient.allergies.length > 0 && (
          <div className="mt-4 flex items-center gap-2.5 rounded-xl border border-alert-allergy/25 bg-alert-allergy-bg px-4 py-3 text-sm font-medium text-alert-allergy">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>PERINGATAN ALERGI: {patient.allergies.join(", ")}</span>
          </div>
        )}
      </section>

      {/* Riwayat Kunjungan Medis Sebelumnya */}
      <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3">
        <button
          type="button"
          onClick={() => setShowHistory((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="flex items-center gap-2 text-base font-semibold text-ink-primary">
            <History className="h-4 w-4 text-brand-mint" />
            Riwayat Kunjungan Medis Sebelumnya ({pastRecords.length})
          </span>
          {showHistory ? (
            <ChevronUp className="h-4 w-4 text-ink-secondary" />
          ) : (
            <ChevronDown className="h-4 w-4 text-ink-secondary" />
          )}
        </button>

        {showHistory && (
          <div className="space-y-3 pt-1">
            {pastRecords.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                Belum ada riwayat rekam medis terkunci sebelumnya untuk pasien ini.
              </p>
            ) : (
              pastRecords.map((past) => (
                <div
                  key={past.id}
                  className="rounded-xl border border-border-hairline bg-canvas p-4 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-ink-primary">
                      {past.doctor?.full_name ?? "Dokter"} (
                      {past.doctor?.specialization ?? "Poli"})
                    </span>
                    <span className="font-mono text-[11px] text-ink-secondary">
                      {new Date(past.created_at).toLocaleDateString("id-ID", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {past.icd10_code && (
                      <span className="rounded-md bg-surface-mint-subtle px-2 py-0.5 font-mono font-semibold text-brand-forest">
                        {past.icd10_code}
                      </span>
                    )}
                    <span className="font-medium text-ink-primary">
                      {past.assessment}
                    </span>
                  </div>
                  <p className="text-ink-secondary">
                    <strong>Keluhan:</strong> {past.subjective}
                  </p>
                  {past.plan && (
                    <p className="text-ink-secondary">
                      <strong>Terapi:</strong> {past.plan}
                    </p>
                  )}
                  {past.vital_signs && (
                    <p className="font-mono text-[11px] text-ink-secondary">
                      Vital: TD {past.vital_signs.bp ?? "-"} &bull; Nadi{" "}
                      {past.vital_signs.hr ?? "-"} &bull; Suhu{" "}
                      {past.vital_signs.temp ?? "-"}&deg;C
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {feedback.error && (
        <div className="rounded-2xl border border-alert-allergy/20 bg-alert-allergy-bg p-4 text-sm text-alert-allergy">
          {feedback.error}
        </div>
      )}
      {feedback.success && (
        <div className="rounded-2xl border border-brand-mint/30 bg-surface-mint-subtle p-4 text-sm font-medium text-brand-forest">
          {feedback.success}
        </div>
      )}

      {/* Triase / Tanda Vital Opsional */}
      <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-ink-primary">
          Tanda Vital (Triase Opsional)
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="space-y-1">
            <label className="text-xs text-ink-secondary">TD (mmHg)</label>
            <input
              disabled={isLocked}
              value={bp}
              onChange={(e) => setBp(e.target.value)}
              placeholder="120/80"
              className="w-full rounded-xl border border-border-hairline px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-brand-mint disabled:bg-canvas"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-ink-secondary">Nadi (bpm)</label>
            <input
              disabled={isLocked}
              type="number"
              value={hr}
              onChange={(e) => setHr(e.target.value)}
              placeholder="80"
              className="w-full rounded-xl border border-border-hairline px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-brand-mint disabled:bg-canvas"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-ink-secondary">Suhu (&deg;C)</label>
            <input
              disabled={isLocked}
              type="number"
              step="0.1"
              value={temp}
              onChange={(e) => setTemp(e.target.value)}
              placeholder="36.5"
              className="w-full rounded-xl border border-border-hairline px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-brand-mint disabled:bg-canvas"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-ink-secondary">BB (kg)</label>
            <input
              disabled={isLocked}
              type="number"
              step="0.1"
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="65"
              className="w-full rounded-xl border border-border-hairline px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-brand-mint disabled:bg-canvas"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-ink-secondary">TB (cm)</label>
            <input
              disabled={isLocked}
              type="number"
              value={height}
              onChange={(e) => setHeight(e.target.value)}
              placeholder="170"
              className="w-full rounded-xl border border-border-hairline px-3 py-2 font-mono text-sm tabular-nums outline-none focus:border-brand-mint disabled:bg-canvas"
            />
          </div>
        </div>
      </section>

      {/* SOAP & ICD-10 */}
      <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-ink-primary">
          Catatan Medis Standar SOAP &amp; ICD-10
        </h2>

        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-secondary">
              S — Subjective (Keluhan Utama) *
            </label>
            <textarea
              disabled={isLocked}
              rows={3}
              value={subjective}
              onChange={(e) => setSubjective(e.target.value)}
              placeholder="Demam sejak 2 hari, batuk kering..."
              className="w-full rounded-xl border border-border-hairline p-3 text-sm outline-none focus:border-brand-mint disabled:bg-canvas"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-secondary">
              O — Objective (Pemeriksaan Fisik)
            </label>
            <textarea
              disabled={isLocked}
              rows={3}
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              placeholder="Faring hiperemis, auskultasi paru vesikuler..."
              className="w-full rounded-xl border border-border-hairline p-3 text-sm outline-none focus:border-brand-mint disabled:bg-canvas"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-secondary">
              A — Assessment (Diagnosis Kerja) *
            </label>
            <textarea
              disabled={isLocked}
              rows={2}
              value={assessment}
              onChange={(e) => setAssessment(e.target.value)}
              placeholder="ISPA Akut..."
              className="w-full rounded-xl border border-border-hairline p-3 text-sm outline-none focus:border-brand-mint disabled:bg-canvas"
            />
            {!isLocked && (
              <div className="space-y-1.5 pt-1">
                <input
                  value={icdSearch}
                  onChange={(e) => setIcdSearch(e.target.value)}
                  placeholder="Cari kode / nama penyakit ICD-10 (mis. J06, Hipertensi)..."
                  className="w-full rounded-xl border border-border-hairline bg-canvas px-3 py-1.5 text-xs outline-none focus:border-brand-mint"
                />
                {filteredIcd.length > 0 && (
                  <div className="max-h-36 overflow-y-auto rounded-xl border border-border-hairline bg-surface-card divide-y divide-border-hairline">
                    {filteredIcd.slice(0, 8).map((item) => (
                      <button
                        key={item.code}
                        type="button"
                        onClick={() => {
                          setIcd10Code(item.code);
                          if (!assessment) setAssessment(item.name);
                          setIcdSearch("");
                        }}
                        className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-xs hover:bg-surface-mint-subtle"
                      >
                        <span className="font-mono font-semibold text-brand-forest">
                          {item.code}
                        </span>
                        <span className="text-ink-primary">{item.name}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center gap-2 text-xs">
              <span className="text-ink-secondary">Kode ICD-10 terpilih:</span>
              <input
                disabled={isLocked}
                value={icd10Code}
                onChange={(e) => setIcd10Code(e.target.value)}
                placeholder="J06.9"
                className="w-24 rounded-lg border border-border-hairline px-2 py-1 font-mono text-xs font-semibold text-brand-forest outline-none disabled:bg-canvas"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-ink-secondary">
              P — Plan (Rencana Terapi &amp; Edukasi)
            </label>
            <textarea
              disabled={isLocked}
              rows={4}
              value={plan}
              onChange={(e) => setPlan(e.target.value)}
              placeholder="Istirahat cukup, banyak minum air putih, kontrol ulang bila demam >3 hari..."
              className="w-full rounded-xl border border-border-hairline p-3 text-sm outline-none focus:border-brand-mint disabled:bg-canvas"
            />
          </div>
        </div>
      </section>

      {/* Tindakan & E-Resep (hanya saat belum dikunci) */}
      {!isLocked && (
        <>
          <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-ink-primary">
              Tindakan Medis Tambahan (Opsional)
            </h2>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((srv) => {
                const checked = selectedServices.includes(srv.id);
                return (
                  <label
                    key={srv.id}
                    className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 text-xs transition ${
                      checked
                        ? "border-brand-mint bg-surface-mint-subtle text-brand-forest"
                        : "border-border-hairline hover:bg-canvas"
                    }`}
                  >
                    <span className="flex items-center gap-2 font-medium">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleService(srv.id)}
                        className="accent-brand-mint"
                      />
                      {srv.name}
                    </span>
                    <span className="font-mono font-semibold">
                      {formatCurrency(srv.price)}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Pill className="h-4 w-4 text-brand-mint" />
                <h2 className="text-base font-semibold text-ink-primary">
                  E-Resep Terintegrasi Stok Farmasi
                </h2>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addRxRow}
                className="rounded-xl text-xs"
              >
                <Plus className="mr-1 h-3.5 w-3.5" /> Tambah Obat
              </Button>
            </div>

            {allergyConflicts.length > 0 && (
              <div className="flex items-start gap-2.5 rounded-xl border border-alert-allergy/40 bg-alert-allergy-bg p-3.5 text-xs font-medium text-alert-allergy">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-0.5">
                  <p className="font-semibold">
                    PERINGATAN KONFLIK ALERGI OBAT!
                  </p>
                  {allergyConflicts.map((c, i) => (
                    <p key={i}>
                      Obat <strong>{c.medicineName}</strong> berisiko memicu
                      alergi pasien (<strong>{c.allergy}</strong>).
                    </p>
                  ))}
                </div>
              </div>
            )}

            {rxItems.length === 0 ? (
              <p className="text-xs text-ink-secondary">
                Belum ada obat diresepkan. Jika pasien tidak memerlukan obat,
                tagihan akan langsung diteruskan ke Kasir.
              </p>
            ) : (
              <div className="space-y-3">
                {rxItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="grid gap-2 rounded-xl border border-border-hairline bg-canvas p-3 sm:grid-cols-12 sm:items-center"
                  >
                    <select
                      value={item.medicineId}
                      onChange={(e) => {
                        const copy = [...rxItems];
                        copy[idx].medicineId = e.target.value;
                        setRxItems(copy);
                      }}
                      className="sm:col-span-5 rounded-xl border border-border-hairline bg-surface-card px-2.5 py-2 text-xs outline-none"
                    >
                      {medicines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (Stok: {m.stock_quantity} {m.unit})
                        </option>
                      ))}
                    </select>

                    <input
                      type="number"
                      min={1}
                      value={item.quantity}
                      onChange={(e) => {
                        const copy = [...rxItems];
                        copy[idx].quantity = Math.max(1, Number(e.target.value));
                        setRxItems(copy);
                      }}
                      className="sm:col-span-2 rounded-xl border border-border-hairline bg-surface-card px-2.5 py-2 font-mono text-xs outline-none"
                      placeholder="Jml"
                    />

                    <input
                      value={item.dosageInstruction}
                      onChange={(e) => {
                        const copy = [...rxItems];
                        copy[idx].dosageInstruction = e.target.value;
                        setRxItems(copy);
                      }}
                      className="sm:col-span-4 rounded-xl border border-border-hairline bg-surface-card px-2.5 py-2 text-xs outline-none"
                      placeholder="3x1 Sesudah Makan"
                    />

                    <button
                      type="button"
                      onClick={() =>
                        setRxItems(rxItems.filter((_, i) => i !== idx))
                      }
                      className="sm:col-span-1 flex justify-center rounded-lg p-2 text-alert-allergy hover:bg-alert-allergy-bg"
                      aria-label="Hapus obat"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <div className="flex flex-wrap justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => handleSubmit(false)}
              className="rounded-xl"
            >
              <Save className="mr-1.5 h-4 w-4" />
              Simpan Draft
            </Button>
            <Button
              type="button"
              disabled={isPending}
              onClick={() => handleSubmit(true)}
              className="rounded-xl bg-brand-mint text-white hover:bg-brand-mint/90"
            >
              <Lock className="mr-1.5 h-4 w-4" />
              {isPending ? "Mengunci..." : "Selesaikan & Kunci Rekam Medis"}
            </Button>
          </div>
        </>
      )}

      {/* E-Resep & Addendum Section (hanya setelah EMR terkunci) */}
      {isLocked && (
        <>
          {lockedPrescriptionItems.length > 0 && (
            <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-3">
              <div className="flex items-center gap-2 text-base font-semibold text-ink-primary">
                <Pill className="h-4 w-4 text-brand-mint" />
                E-Resep yang Diterbitkan
              </div>
              <div className="divide-y divide-border-hairline rounded-xl border border-border-hairline bg-canvas px-4 text-xs">
                {lockedPrescriptionItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <span className="font-medium text-ink-primary">
                      {item.medicine?.name ?? "Obat"}
                    </span>
                    <span className="font-mono text-ink-secondary">
                      {item.quantity} {item.medicine?.unit} &bull;{" "}
                      {item.dosage_instruction}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="rounded-2xl border border-border-hairline bg-surface-card p-6 space-y-4">
            <div className="flex items-center gap-2 text-base font-semibold text-ink-primary">
              <FilePlus2 className="h-4 w-4 text-brand-mint" />
              Catatan Susulan (Addendum)
            </div>

            {addendums.length > 0 && (
              <div className="space-y-2.5">
                {addendums.map((add) => (
                  <div
                    key={add.id}
                    className="rounded-xl border border-border-hairline bg-canvas p-3.5 text-sm"
                  >
                    <p className="text-ink-primary">{add.content}</p>
                    <p className="mt-1 font-mono text-[11px] text-ink-secondary">
                      {new Date(add.created_at).toLocaleString("id-ID")}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-2 sm:flex-row">
              <input
                value={addendumText}
                onChange={(e) => setAddendumText(e.target.value)}
                placeholder="Tulis catatan koreksi atau susulan klinis..."
                className="flex-1 rounded-xl border border-border-hairline px-3 py-2 text-sm outline-none focus:border-brand-mint"
              />
              <Button
                type="button"
                disabled={isPending}
                onClick={handleAddendum}
                className="rounded-xl bg-brand-mint text-white hover:bg-brand-mint/90"
              >
                Tambah Addendum
              </Button>
            </div>
          </section>
        </>
      )}
      </div>
    </div>
  );
}
