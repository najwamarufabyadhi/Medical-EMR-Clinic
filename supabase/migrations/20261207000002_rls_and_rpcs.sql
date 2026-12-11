-- ============================================================================
-- MediCore EMR - Granular RLS, Immutability Triggers & Atomic RPC Functions
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Helper Function: Ambil Role User Saat Ini
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_role()
RETURNS VARCHAR
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid() AND is_active = true;
$$;

-- ----------------------------------------------------------------------------
-- 2. Triggers: Immutability EMR & Timestamp Obat
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_locked_emr_modification()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.is_locked = true THEN
    RAISE EXCEPTION 'Rekam medis sudah dikunci (immutable) dan tidak dapat diubah atau dihapus. Gunakan fitur Addendum.';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_prevent_locked_emr_update ON public.medical_records;
CREATE TRIGGER trg_prevent_locked_emr_update
  BEFORE UPDATE OR DELETE ON public.medical_records
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_locked_emr_modification();

CREATE OR REPLACE FUNCTION public.touch_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_medicines_updated_at ON public.medicines;
CREATE TRIGGER trg_medicines_updated_at
  BEFORE UPDATE ON public.medicines
  FOR EACH ROW
  EXECUTE FUNCTION public.touch_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Aktifkan RLS di Seluruh Tabel
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.patients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.doctor_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.appointments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medical_record_addendums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.medicines ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescription_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 4. Kebijakan RLS per Tabel & Peran (Granular RBAC)
-- ----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;

-- PROFILES
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.get_my_role() = 'CLINIC_ADMIN');

DROP POLICY IF EXISTS "profiles_admin_manage" ON public.profiles;
CREATE POLICY "profiles_admin_manage" ON public.profiles
  FOR ALL TO authenticated
  USING (public.get_my_role() = 'CLINIC_ADMIN')
  WITH CHECK (public.get_my_role() = 'CLINIC_ADMIN');

-- PATIENTS (Semua staf aktif boleh baca; Receptionist & Admin boleh tulis)
DROP POLICY IF EXISTS "patients_select_staff" ON public.patients;
CREATE POLICY "patients_select_staff" ON public.patients
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "patients_write_frontoffice" ON public.patients;
CREATE POLICY "patients_write_frontoffice" ON public.patients
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST'));

DROP POLICY IF EXISTS "patients_update_frontoffice" ON public.patients;
CREATE POLICY "patients_update_frontoffice" ON public.patients
  FOR UPDATE TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST'))
  WITH CHECK (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST'));

-- DOCTORS & DOCTOR_SCHEDULES
DROP POLICY IF EXISTS "doctors_select_staff" ON public.doctors;
CREATE POLICY "doctors_select_staff" ON public.doctors
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "doctors_admin_manage" ON public.doctors;
CREATE POLICY "doctors_admin_manage" ON public.doctors
  FOR ALL TO authenticated
  USING (public.get_my_role() = 'CLINIC_ADMIN')
  WITH CHECK (public.get_my_role() = 'CLINIC_ADMIN');

DROP POLICY IF EXISTS "schedules_select_staff" ON public.doctor_schedules;
CREATE POLICY "schedules_select_staff" ON public.doctor_schedules
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "schedules_admin_manage" ON public.doctor_schedules;
CREATE POLICY "schedules_admin_manage" ON public.doctor_schedules
  FOR ALL TO authenticated
  USING (public.get_my_role() = 'CLINIC_ADMIN')
  WITH CHECK (public.get_my_role() = 'CLINIC_ADMIN');

-- APPOINTMENTS
DROP POLICY IF EXISTS "appointments_select_staff" ON public.appointments;
CREATE POLICY "appointments_select_staff" ON public.appointments
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "appointments_insert_frontoffice" ON public.appointments;
CREATE POLICY "appointments_insert_frontoffice" ON public.appointments
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST'));

DROP POLICY IF EXISTS "appointments_update_workflow" ON public.appointments;
CREATE POLICY "appointments_update_workflow" ON public.appointments
  FOR UPDATE TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST'))
  WITH CHECK (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST'));

-- MEDICAL_RECORDS (Ketat: Hanya DOCTOR yang boleh baca/tulis; Receptionist & Admin dilarang mengubah)
DROP POLICY IF EXISTS "emr_select_doctor_only" ON public.medical_records;
CREATE POLICY "emr_select_doctor_only" ON public.medical_records
  FOR SELECT TO authenticated
  USING (public.get_my_role() = 'DOCTOR');

DROP POLICY IF EXISTS "emr_insert_doctor_only" ON public.medical_records;
CREATE POLICY "emr_insert_doctor_only" ON public.medical_records
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_my_role() = 'DOCTOR'
    AND EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "emr_update_doctor_unlocked_only" ON public.medical_records;
CREATE POLICY "emr_update_doctor_unlocked_only" ON public.medical_records
  FOR UPDATE TO authenticated
  USING (
    public.get_my_role() = 'DOCTOR'
    AND is_locked = false
    AND EXISTS (
      SELECT 1 FROM public.doctors d
      WHERE d.id = doctor_id AND d.user_id = auth.uid()
    )
  )
  WITH CHECK (public.get_my_role() = 'DOCTOR');

-- MEDICAL_RECORD_ADDENDUMS (Hanya DOCTOR pada EMR yang sudah locked)
DROP POLICY IF EXISTS "addendums_select_doctor" ON public.medical_record_addendums;
CREATE POLICY "addendums_select_doctor" ON public.medical_record_addendums
  FOR SELECT TO authenticated
  USING (public.get_my_role() = 'DOCTOR');

DROP POLICY IF EXISTS "addendums_insert_doctor" ON public.medical_record_addendums;
CREATE POLICY "addendums_insert_doctor" ON public.medical_record_addendums
  FOR INSERT TO authenticated
  WITH CHECK (
    public.get_my_role() = 'DOCTOR'
    AND EXISTS (
      SELECT 1 FROM public.medical_records mr
      WHERE mr.id = medical_record_id AND mr.is_locked = true
    )
  );

-- MEDICINES & SERVICES
DROP POLICY IF EXISTS "medicines_select_staff" ON public.medicines;
CREATE POLICY "medicines_select_staff" ON public.medicines
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "medicines_manage_admin_pharmacist" ON public.medicines;
CREATE POLICY "medicines_manage_admin_pharmacist" ON public.medicines
  FOR ALL TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'PHARMACIST'))
  WITH CHECK (public.get_my_role() IN ('CLINIC_ADMIN', 'PHARMACIST'));

DROP POLICY IF EXISTS "services_select_staff" ON public.services;
CREATE POLICY "services_select_staff" ON public.services
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "services_admin_manage" ON public.services;
CREATE POLICY "services_admin_manage" ON public.services
  FOR ALL TO authenticated
  USING (public.get_my_role() = 'CLINIC_ADMIN')
  WITH CHECK (public.get_my_role() = 'CLINIC_ADMIN');

-- PRESCRIPTIONS & PRESCRIPTION_ITEMS (Receptionist diblokir!)
DROP POLICY IF EXISTS "prescriptions_select_doctor_pharmacist" ON public.prescriptions;
CREATE POLICY "prescriptions_select_doctor_pharmacist" ON public.prescriptions
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "prescriptions_insert_doctor" ON public.prescriptions;
CREATE POLICY "prescriptions_insert_doctor" ON public.prescriptions
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() = 'DOCTOR');

DROP POLICY IF EXISTS "prescriptions_update_pharmacist" ON public.prescriptions;
CREATE POLICY "prescriptions_update_pharmacist" ON public.prescriptions
  FOR UPDATE TO authenticated
  USING (public.get_my_role() = 'PHARMACIST')
  WITH CHECK (public.get_my_role() = 'PHARMACIST');

DROP POLICY IF EXISTS "prescription_items_select_doctor_pharmacist" ON public.prescription_items;
CREATE POLICY "prescription_items_select_doctor_pharmacist" ON public.prescription_items
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "prescription_items_insert_doctor" ON public.prescription_items;
CREATE POLICY "prescription_items_insert_doctor" ON public.prescription_items
  FOR INSERT TO authenticated
  WITH CHECK (public.get_my_role() = 'DOCTOR');

-- INVOICES & INVOICE_ITEMS
DROP POLICY IF EXISTS "invoices_select_staff" ON public.invoices;
CREATE POLICY "invoices_select_staff" ON public.invoices
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "invoices_manage_billing" ON public.invoices;
CREATE POLICY "invoices_manage_billing" ON public.invoices
  FOR ALL TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST'))
  WITH CHECK (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST'));

DROP POLICY IF EXISTS "invoice_items_select_staff" ON public.invoice_items;
CREATE POLICY "invoice_items_select_staff" ON public.invoice_items
  FOR SELECT TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST', 'DOCTOR', 'PHARMACIST'));

DROP POLICY IF EXISTS "invoice_items_manage_billing" ON public.invoice_items;
CREATE POLICY "invoice_items_manage_billing" ON public.invoice_items
  FOR ALL TO authenticated
  USING (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST'))
  WITH CHECK (public.get_my_role() IN ('CLINIC_ADMIN', 'RECEPTIONIST'));

-- ----------------------------------------------------------------------------
-- 5. Atomic PostgreSQL RPC Functions
-- ----------------------------------------------------------------------------

-- 5.1 Generator Nomor Rekam Medis Otomatis (RM-YYYY-XXXX)
CREATE OR REPLACE FUNCTION public.generate_next_mrn()
RETURNS VARCHAR
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_year TEXT := to_char(CURRENT_DATE, 'YYYY');
  v_prefix TEXT := 'RM-' || v_year || '-';
  v_last_seq INTEGER;
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('generate_next_mrn_' || v_year));

  SELECT COALESCE(MAX(CAST(substring(mrn FROM 9 FOR 4) AS INTEGER)), 0)
  INTO v_last_seq
  FROM public.patients
  WHERE mrn LIKE v_prefix || '%';

  RETURN v_prefix || lpad((v_last_seq + 1)::TEXT, 4, '0');
END;
$$;

-- 5.2 Booking Kunjungan Anti Double-Booking + Nomor Antrean Otomatis
CREATE OR REPLACE FUNCTION public.book_appointment(
  p_patient_id UUID,
  p_doctor_id UUID,
  p_appointment_date DATE,
  p_slot_time TIME,
  p_notes TEXT DEFAULT NULL
)
RETURNS public.appointments
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role VARCHAR := public.get_my_role();
  v_day_of_week INTEGER := EXTRACT(DOW FROM p_appointment_date)::INTEGER;
  v_schedule_exists BOOLEAN;
  v_queue_count INTEGER;
  v_queue_number VARCHAR;
  v_appointment public.appointments;
BEGIN
  IF v_role NOT IN ('CLINIC_ADMIN', 'RECEPTIONIST') THEN
    RAISE EXCEPTION 'Hanya Resepsionis atau Admin Klinik yang dapat membuat antrean.';
  END IF;

  -- Validasi jadwal dokter aktif pada hari tersebut
  SELECT EXISTS (
    SELECT 1 FROM public.doctor_schedules ds
    JOIN public.doctors d ON d.id = ds.doctor_id
    WHERE ds.doctor_id = p_doctor_id
      AND d.is_active = true
      AND ds.day_of_week = v_day_of_week
      AND p_slot_time >= ds.start_time
      AND p_slot_time < ds.end_time
  ) INTO v_schedule_exists;

  IF NOT v_schedule_exists THEN
    RAISE EXCEPTION 'Slot waktu berada di luar jadwal praktik dokter yang aktif.';
  END IF;

  -- Lock harian per dokter untuk nomor antrean atomik
  PERFORM pg_advisory_xact_lock(hashtext('queue_' || p_doctor_id::TEXT || '_' || p_appointment_date::TEXT));

  SELECT COUNT(*) + 1 INTO v_queue_count
  FROM public.appointments
  WHERE doctor_id = p_doctor_id AND appointment_date = p_appointment_date;

  v_queue_number := 'A-' || lpad(v_queue_count::TEXT, 3, '0');

  INSERT INTO public.appointments (
    patient_id, doctor_id, appointment_date, slot_time, queue_number, status, notes, created_by
  ) VALUES (
    p_patient_id, p_doctor_id, p_appointment_date, p_slot_time, v_queue_number, 'WAITING', p_notes, auth.uid()
  )
  RETURNING * INTO v_appointment;

  RETURN v_appointment;
END;
$$;

-- 5.3 Kunci Rekam Medis & Transisi Status Kunjungan
CREATE OR REPLACE FUNCTION public.lock_medical_record(
  p_record_id UUID,
  p_has_prescription BOOLEAN DEFAULT false,
  p_service_ids UUID[] DEFAULT '{}'
)
RETURNS public.medical_records
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role VARCHAR := public.get_my_role();
  v_record public.medical_records;
  v_next_status VARCHAR;
  v_consult_fee NUMERIC(12,2);
  v_treatment_total NUMERIC(12,2) := 0;
  v_invoice_id UUID;
  v_invoice_no VARCHAR;
BEGIN
  IF v_role != 'DOCTOR' THEN
    RAISE EXCEPTION 'Hanya Dokter yang dapat mengunci rekam medis.';
  END IF;

  SELECT * INTO v_record FROM public.medical_records WHERE id = p_record_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Rekam medis tidak ditemukan.';
  END IF;

  IF v_record.is_locked THEN
    RAISE EXCEPTION 'Rekam medis sudah dikunci sebelumnya.';
  END IF;

  UPDATE public.medical_records
  SET is_locked = true, locked_at = now()
  WHERE id = p_record_id
  RETURNING * INTO v_record;

  v_next_status := CASE WHEN p_has_prescription THEN 'PHARMACY' ELSE 'PAYMENT' END;

  UPDATE public.appointments
  SET status = v_next_status
  WHERE id = v_record.appointment_id;

  -- Buat invoice awal (konsultasi + tindakan) jika belum ada
  SELECT consultation_fee INTO v_consult_fee FROM public.doctors WHERE id = v_record.doctor_id;

  v_invoice_no := 'INV-' || to_char(now(), 'YYYYMMDD') || '-' || substring(v_record.appointment_id::TEXT FROM 1 FOR 6);

  INSERT INTO public.invoices (
    invoice_no, appointment_id, consultation_amount, medicine_amount, treatment_amount, total_amount
  ) VALUES (
    upper(v_invoice_no), v_record.appointment_id, v_consult_fee, 0, 0, v_consult_fee
  )
  ON CONFLICT (appointment_id) DO NOTHING
  RETURNING id INTO v_invoice_id;

  IF v_invoice_id IS NOT NULL THEN
    INSERT INTO public.invoice_items (invoice_id, item_name, item_type, quantity, unit_price, subtotal)
    VALUES (v_invoice_id, 'Biaya Konsultasi Dokter', 'CONSULTATION', 1, v_consult_fee, v_consult_fee);

    IF array_length(p_service_ids, 1) > 0 THEN
      INSERT INTO public.invoice_items (invoice_id, service_id, item_name, item_type, quantity, unit_price, subtotal)
      SELECT v_invoice_id, s.id, s.name, 'TREATMENT', 1, s.price, s.price
      FROM public.services s
      WHERE s.id = ANY(p_service_ids) AND s.is_active = true;

      SELECT COALESCE(SUM(subtotal), 0) INTO v_treatment_total
      FROM public.invoice_items
      WHERE invoice_id = v_invoice_id AND item_type = 'TREATMENT';

      UPDATE public.invoices
      SET treatment_amount = v_treatment_total,
          total_amount = consultation_amount + medicine_amount + v_treatment_total
      WHERE id = v_invoice_id;
    END IF;
  END IF;

  RETURN v_record;
END;
$$;

-- 5.4 Dispensing E-Resep Farmasi (Potong Stok Atomik + Update Invoice)
CREATE OR REPLACE FUNCTION public.dispense_prescription(p_prescription_id UUID)
RETURNS public.prescriptions
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role VARCHAR := public.get_my_role();
  v_prescription public.prescriptions;
  v_appointment_id UUID;
  v_invoice_id UUID;
  v_medicine_total NUMERIC(12,2) := 0;
  v_item RECORD;
BEGIN
  IF v_role != 'PHARMACIST' THEN
    RAISE EXCEPTION 'Hanya Apoteker yang dapat menyerahkan obat (dispensing).';
  END IF;

  SELECT * INTO v_prescription FROM public.prescriptions WHERE id = p_prescription_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'E-Resep tidak ditemukan.';
  END IF;

  IF v_prescription.status = 'DISPENSED' THEN
    RAISE EXCEPTION 'E-Resep ini sudah diserahkan sebelumnya.';
  END IF;

  -- Validasi dan potong stok tiap item obat secara atomik
  FOR v_item IN
    SELECT pi.medicine_id, pi.quantity, m.name, m.price, m.stock_quantity
    FROM public.prescription_items pi
    JOIN public.medicines m ON m.id = pi.medicine_id
    WHERE pi.prescription_id = p_prescription_id
    FOR UPDATE OF m
  LOOP
    IF v_item.stock_quantity < v_item.quantity THEN
      RAISE EXCEPTION 'Stok obat "%" tidak mencukupi (tersedia: %, dibutuhkan: %).',
        v_item.name, v_item.stock_quantity, v_item.quantity;
    END IF;

    UPDATE public.medicines
    SET stock_quantity = stock_quantity - v_item.quantity
    WHERE id = v_item.medicine_id;

    v_medicine_total := v_medicine_total + (v_item.price * v_item.quantity);
  END LOOP;

  -- Update status resep
  UPDATE public.prescriptions
  SET status = 'DISPENSED', dispensed_by = auth.uid(), dispensed_at = now()
  WHERE id = p_prescription_id
  RETURNING * INTO v_prescription;

  -- Ambil appointment_id & update status ke PAYMENT
  SELECT mr.appointment_id INTO v_appointment_id
  FROM public.medical_records mr
  WHERE mr.id = v_prescription.medical_record_id;

  UPDATE public.appointments
  SET status = 'PAYMENT'
  WHERE id = v_appointment_id;

  -- Tambahkan rincian obat ke invoice & hitung ulang total
  SELECT id INTO v_invoice_id FROM public.invoices WHERE appointment_id = v_appointment_id FOR UPDATE;

  IF v_invoice_id IS NOT NULL THEN
    INSERT INTO public.invoice_items (invoice_id, item_name, item_type, quantity, unit_price, subtotal)
    SELECT v_invoice_id, m.name, 'MEDICINE', pi.quantity, m.price, (pi.quantity * m.price)
    FROM public.prescription_items pi
    JOIN public.medicines m ON m.id = pi.medicine_id
    WHERE pi.prescription_id = p_prescription_id;

    UPDATE public.invoices
    SET medicine_amount = v_medicine_total,
        total_amount = consultation_amount + treatment_amount + v_medicine_total
    WHERE id = v_invoice_id;
  END IF;

  RETURN v_prescription;
END;
$$;

-- 5.5 Proses Pembayaran Kasir
CREATE OR REPLACE FUNCTION public.process_invoice_payment(
  p_invoice_id UUID,
  p_payment_method VARCHAR
)
RETURNS public.invoices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role VARCHAR := public.get_my_role();
  v_invoice public.invoices;
BEGIN
  IF v_role NOT IN ('CLINIC_ADMIN', 'RECEPTIONIST') THEN
    RAISE EXCEPTION 'Hanya Kasir/Resepsionis atau Admin yang dapat memproses pembayaran.';
  END IF;

  IF p_payment_method NOT IN ('CASH', 'QRIS', 'DEBIT') THEN
    RAISE EXCEPTION 'Metode pembayaran tidak valid.';
  END IF;

  UPDATE public.invoices
  SET payment_method = p_payment_method,
      payment_status = 'PAID',
      paid_at = now()
  WHERE id = p_invoice_id AND payment_status = 'UNPAID'
  RETURNING * INTO v_invoice;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tagihan tidak ditemukan atau sudah lunas.';
  END IF;

  UPDATE public.appointments
  SET status = 'COMPLETED'
  WHERE id = v_invoice.appointment_id;

  RETURN v_invoice;
END;
$$;
