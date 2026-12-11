import { Suspense } from "react";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent } from "@/lib/audit";
import {
  EmrWorkspace,
  type PastMedicalRecordItem,
} from "@/components/emr/EmrWorkspace";
import type {
  MedicalRecord,
  MedicalRecordAddendum,
  Medicine,
  Patient,
  Service,
} from "@/types/database";

async function EmrDetailContent({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  const supabase = await createClient();

  const { data: appointment } = await supabase
    .from("appointments")
    .select(
      "id, queue_number, doctor_id, patient_id, patient:patients(*), doctor:doctors(id, full_name)"
    )
    .eq("id", appointmentId)
    .single();

  if (!appointment) {
    notFound();
  }

  await logAuditEvent({
    action: "EMR_VIEWED",
    entityType: "appointments",
    entityId: appointment.id,
    metadata: { patient_id: appointment.patient_id },
  });

  const [
    { data: record },
    { data: medicines },
    { data: services },
    { data: pastRecords },
  ] = await Promise.all([
    supabase
      .from("medical_records")
      .select("*")
      .eq("appointment_id", appointmentId)
      .maybeSingle(),
    supabase.from("medicines").select("*").order("name"),
    supabase
      .from("services")
      .select("*")
      .eq("is_active", true)
      .order("name"),
    supabase
      .from("medical_records")
      .select(
        "id, created_at, vital_signs, subjective, assessment, icd10_code, plan, doctor:doctors(full_name, specialization)"
      )
      .eq("patient_id", appointment.patient_id)
      .eq("is_locked", true)
      .neq("appointment_id", appointmentId)
      .order("created_at", { ascending: false })
      .limit(10),
  ]);

  let addendums: MedicalRecordAddendum[] = [];
  let lockedPrescriptionItems: {
    id: string;
    quantity: number;
    dosage_instruction: string;
    medicine: { name: string; unit: string } | null;
  }[] = [];

  if (record) {
    const [{ data: addData }, { data: rxData }] = await Promise.all([
      supabase
        .from("medical_record_addendums")
        .select("*")
        .eq("medical_record_id", record.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("prescriptions")
        .select(
          "id, items:prescription_items(id, quantity, dosage_instruction, medicine:medicines(name, unit))"
        )
        .eq("medical_record_id", record.id)
        .maybeSingle(),
    ]);
    addendums = (addData ?? []) as MedicalRecordAddendum[];
    lockedPrescriptionItems = ((rxData?.items ?? []) as unknown) as typeof lockedPrescriptionItems;
  }

  const patient = appointment.patient as unknown as Patient;
  const doctor = appointment.doctor as unknown as {
    id: string;
    full_name: string;
  };

  return (
    <EmrWorkspace
      appointmentId={appointment.id}
      queueNumber={appointment.queue_number}
      doctorId={doctor.id}
      doctorName={doctor.full_name}
      patient={patient}
      record={(record as MedicalRecord | null) ?? null}
      addendums={addendums}
      lockedPrescriptionItems={lockedPrescriptionItems}
      pastRecords={(pastRecords ?? []) as unknown as PastMedicalRecordItem[]}
      medicines={(medicines ?? []) as Medicine[]}
      services={(services ?? []) as Service[]}
    />
  );
}

export default function EmrDetailPage({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="rounded-2xl border border-border-hairline bg-surface-card p-6 text-sm text-ink-secondary">
          Memuat ruang pemeriksaan EMR...
        </div>
      }
    >
      <EmrDetailContent params={params} />
    </Suspense>
  );
}
