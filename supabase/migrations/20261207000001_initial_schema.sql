-- ============================================================================
-- MediCore EMR & Clinic Management System - Initial Schema
-- ============================================================================

-- Enable required extensions
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. Staff Profiles (RBAC Role Mapping for auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name VARCHAR NOT NULL,
  role VARCHAR(30) NOT NULL CHECK (
    role IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST')
  ),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 2. Master Pasien (Patients)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mrn VARCHAR(20) UNIQUE NOT NULL, -- Format: RM-YYYY-XXXX
  nik VARCHAR(16) UNIQUE,
  full_name VARCHAR NOT NULL,
  date_of_birth DATE NOT NULL,
  gender VARCHAR(10) NOT NULL CHECK (gender IN ('MALE', 'FEMALE')),
  phone VARCHAR(30),
  address TEXT,
  emergency_contact_name VARCHAR,
  emergency_contact_phone VARCHAR(30),
  allergies TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_patients_mrn ON public.patients(mrn);
CREATE INDEX IF NOT EXISTS idx_patients_full_name ON public.patients(full_name);

-- ----------------------------------------------------------------------------
-- 3. Profil Dokter & Poli (Doctors)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) UNIQUE NOT NULL,
  full_name VARCHAR NOT NULL,
  specialization VARCHAR NOT NULL, -- Contoh: 'Poli Umum', 'Poli Gigi'
  str_number VARCHAR UNIQUE NOT NULL,
  consultation_fee NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (consultation_fee >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 4. Jadwal Praktik Dokter (Doctor Schedules)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.doctor_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID NOT NULL REFERENCES public.doctors(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week BETWEEN 0 AND 6), -- 0 = Minggu, 6 = Sabtu
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  slot_duration_minutes INTEGER NOT NULL DEFAULT 15 CHECK (slot_duration_minutes > 0),
  max_patients INTEGER NOT NULL DEFAULT 20 CHECK (max_patients > 0),
  CHECK (end_time > start_time)
);

-- ----------------------------------------------------------------------------
-- 5. Kunjungan & Antrean (Appointments)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID NOT NULL REFERENCES public.patients(id),
  doctor_id UUID NOT NULL REFERENCES public.doctors(id),
  appointment_date DATE NOT NULL,
  slot_time TIME NOT NULL,
  queue_number VARCHAR(15) NOT NULL, -- Contoh: A-001
  status VARCHAR(25) NOT NULL DEFAULT 'WAITING' CHECK (
    status IN (
      'SCHEDULED',
      'WAITING',
      'IN_CONSULTATION',
      'PHARMACY',
      'PAYMENT',
      'COMPLETED',
      'CANCELLED'
    )
  ),
  notes TEXT,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Partial unique index: Mencegah double-booking kecuali slot yang sudah dibatalkan
CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_unique_active_slot
  ON public.appointments (doctor_id, appointment_date, slot_time)
  WHERE status != 'CANCELLED';

CREATE INDEX IF NOT EXISTS idx_appointments_date_status
  ON public.appointments (appointment_date, status);

-- ----------------------------------------------------------------------------
-- 6. Rekam Medis Elektronik (Medical Records / SOAP)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medical_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID UNIQUE NOT NULL REFERENCES public.appointments(id),
  patient_id UUID NOT NULL REFERENCES public.patients(id),
  doctor_id UUID NOT NULL REFERENCES public.doctors(id),
  vital_signs JSONB, -- { bp: "120/80", hr: 80, temp: 36.5, weight: 65, height: 170 }
  subjective TEXT NOT NULL,
  objective TEXT,
  assessment TEXT NOT NULL,
  icd10_code VARCHAR(15),
  plan TEXT,
  is_locked BOOLEAN NOT NULL DEFAULT false,
  locked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 7. Catatan Susulan Rekam Medis (Addendums for Locked EMR)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medical_record_addendums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medical_record_id UUID NOT NULL REFERENCES public.medical_records(id) ON DELETE RESTRICT,
  doctor_id UUID NOT NULL REFERENCES public.doctors(id),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 8. Master Obat & Stok Farmasi (Medicines)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.medicines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR NOT NULL,
  unit VARCHAR(30) NOT NULL, -- 'Tablet', 'Botol', 'Kapsul', 'Salep'
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  min_stock_alert INTEGER NOT NULL DEFAULT 20 CHECK (min_stock_alert >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 9. Master Layanan & Tindakan Medis (Services)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.services (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'TINDAKAN', -- 'TINDAKAN', 'LAB', 'ADMINISTRASI'
  price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- 10. E-Resep & Detail Item Obat (Prescriptions)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medical_record_id UUID UNIQUE NOT NULL REFERENCES public.medical_records(id),
  status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'DISPENSED')),
  dispensed_by UUID REFERENCES auth.users(id),
  dispensed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.prescription_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id UUID NOT NULL REFERENCES public.prescriptions(id) ON DELETE CASCADE,
  medicine_id UUID NOT NULL REFERENCES public.medicines(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  dosage_instruction VARCHAR NOT NULL, -- Contoh: '3x1 Sesudah Makan'
  notes TEXT
);

-- ----------------------------------------------------------------------------
-- 11. Tagihan & Pembayaran (Invoices & Invoice Items)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no VARCHAR(30) UNIQUE NOT NULL,
  appointment_id UUID UNIQUE NOT NULL REFERENCES public.appointments(id),
  consultation_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  medicine_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  treatment_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  payment_method VARCHAR(20) CHECK (payment_method IN ('CASH', 'QRIS', 'DEBIT')),
  payment_status VARCHAR(20) NOT NULL DEFAULT 'UNPAID' CHECK (payment_status IN ('UNPAID', 'PAID')),
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  service_id UUID REFERENCES public.services(id),
  item_name VARCHAR NOT NULL,
  item_type VARCHAR(20) NOT NULL CHECK (item_type IN ('CONSULTATION', 'MEDICINE', 'TREATMENT')),
  quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price NUMERIC(12,2) NOT NULL CHECK (unit_price >= 0),
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0)
);

-- ----------------------------------------------------------------------------
-- 12. View Publik Aman untuk Papan Antrean (/queue-display)
-- Hanya memaparkan nomor antrean, poli/dokter, dan status tanpa PII pasien.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.public_queue_display AS
SELECT
  a.id,
  a.queue_number,
  a.appointment_date,
  a.slot_time,
  a.status,
  d.full_name AS doctor_name,
  d.specialization
FROM public.appointments a
JOIN public.doctors d ON d.id = a.doctor_id
WHERE a.status IN ('WAITING', 'IN_CONSULTATION', 'PHARMACY', 'PAYMENT');

GRANT SELECT ON public.public_queue_display TO anon, authenticated;

-- Enable Supabase Realtime untuk tabel appointments
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.appointments;
  END IF;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
