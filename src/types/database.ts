export type StaffRole =
  | "CLINIC_ADMIN"
  | "RECEPTIONIST"
  | "DOCTOR"
  | "PHARMACIST";

export type Gender = "MALE" | "FEMALE";

export type AppointmentStatus =
  | "SCHEDULED"
  | "WAITING"
  | "IN_CONSULTATION"
  | "PHARMACY"
  | "PAYMENT"
  | "COMPLETED"
  | "CANCELLED";

export type PrescriptionStatus = "PENDING" | "DISPENSED";
export type PaymentMethod = "CASH" | "QRIS" | "DEBIT";
export type PaymentStatus = "UNPAID" | "PAID";

export interface VitalSigns {
  bp?: string; // e.g. "120/80"
  hr?: number; // bpm
  temp?: number; // Celsius
  weight?: number; // kg
  height?: number; // cm
}

export interface Profile {
  id: string;
  full_name: string;
  role: StaffRole;
  is_active: boolean;
  created_at: string;
}

export interface Patient {
  id: string;
  mrn: string;
  nik: string | null;
  full_name: string;
  date_of_birth: string;
  gender: Gender;
  phone: string | null;
  address: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  allergies: string[];
  created_at: string;
}

export interface Doctor {
  id: string;
  user_id: string;
  full_name: string;
  specialization: string;
  str_number: string;
  consultation_fee: number;
  is_active: boolean;
  created_at: string;
}

export interface DoctorSchedule {
  id: string;
  doctor_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_minutes: number;
  max_patients: number;
}

export interface Appointment {
  id: string;
  patient_id: string;
  doctor_id: string;
  appointment_date: string;
  slot_time: string;
  queue_number: string;
  status: AppointmentStatus;
  notes: string | null;
  created_by: string | null;
  created_at: string;
}

export interface MedicalRecord {
  id: string;
  appointment_id: string;
  patient_id: string;
  doctor_id: string;
  vital_signs: VitalSigns | null;
  subjective: string;
  objective: string | null;
  assessment: string;
  icd10_code: string | null;
  plan: string | null;
  is_locked: boolean;
  locked_at: string | null;
  created_at: string;
}

export interface MedicalRecordAddendum {
  id: string;
  medical_record_id: string;
  doctor_id: string;
  content: string;
  created_at: string;
}

export interface Medicine {
  id: string;
  code: string;
  name: string;
  unit: string;
  price: number;
  stock_quantity: number;
  min_stock_alert: number;
  updated_at: string;
}

export interface Service {
  id: string;
  code: string;
  name: string;
  category: string;
  price: number;
  is_active: boolean;
  created_at: string;
}

export interface Prescription {
  id: string;
  medical_record_id: string;
  status: PrescriptionStatus;
  dispensed_by: string | null;
  dispensed_at: string | null;
  created_at: string;
}

export interface PrescriptionItem {
  id: string;
  prescription_id: string;
  medicine_id: string;
  quantity: number;
  dosage_instruction: string;
  notes: string | null;
}

export interface Invoice {
  id: string;
  invoice_no: string;
  appointment_id: string;
  consultation_amount: number;
  medicine_amount: number;
  treatment_amount: number;
  total_amount: number;
  payment_method: PaymentMethod | null;
  payment_status: PaymentStatus;
  paid_at: string | null;
  created_at: string;
}

export interface InvoiceItem {
  id: string;
  invoice_id: string;
  service_id: string | null;
  item_name: string;
  item_type: "CONSULTATION" | "MEDICINE" | "TREATMENT";
  quantity: number;
  unit_price: number;
  subtotal: number;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  actor_role: StaffRole | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}
