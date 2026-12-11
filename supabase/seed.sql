-- ============================================================================
-- MediCore EMR - Seed Data Demo
-- Catatan: Jalankan setelah migrasi 000001 & 000002.
-- Untuk akun login (auth.users), buat user di Supabase Auth Dashboard:
--   1. admin@medicore.id        (CLINIC_ADMIN)
--   2. resepsionis@medicore.id  (RECEPTIONIST)
--   3. dokter@medicore.id       (DOCTOR)
--   4. apoteker@medicore.id     (PHARMACIST)
-- Lalu jalankan file ini di SQL Editor untuk menghubungkan profiles & doctors.
-- ============================================================================

-- 1. Master Obat & Stok Farmasi
INSERT INTO public.medicines (code, name, unit, price, stock_quantity, min_stock_alert)
VALUES
  ('OBT-001', 'Paracetamol 500 mg', 'Tablet', 1500, 250, 50),
  ('OBT-002', 'Amoxicillin 500 mg', 'Kapsul', 3500, 120, 30),
  ('OBT-003', 'Omeprazole 20 mg', 'Kapsul', 4500, 90, 20),
  ('OBT-004', 'Cetirizine 10 mg', 'Tablet', 2500, 150, 30),
  ('OBT-005', 'Amlodipine 5 mg', 'Tablet', 3000, 100, 25),
  ('OBT-006', 'Metformin 500 mg', 'Tablet', 2000, 180, 40),
  ('OBT-007', 'OBH Combi Batuk Sirup 100ml', 'Botol', 18500, 35, 10),
  ('OBT-008', 'Asam Mefenamat 500 mg', 'Tablet', 2500, 14, 20)
ON CONFLICT (code) DO NOTHING;

-- 2. Master Layanan & Tindakan Medis
INSERT INTO public.services (code, name, category, price, is_active)
VALUES
  ('SRV-001', 'Pemeriksaan Tekanan Darah & Triase', 'ADMINISTRASI', 15000, true),
  ('SRV-002', 'Nebulizer / Terapi Uap', 'TINDAKAN', 75000, true),
  ('SRV-003', 'Perawatan Luka Ringan', 'TINDAKAN', 65000, true),
  ('SRV-004', 'Cek Gula Darah Sewaktu (GDS)', 'LAB', 35000, true),
  ('SRV-005', 'Cek Asam Urat & Kolesterol', 'LAB', 60000, true),
  ('SRV-006', 'Scaling Gigi & Pembersihan Karang', 'TINDAKAN', 250000, true)
ON CONFLICT (code) DO NOTHING;

-- 3. Master Pasien Demo (termasuk catatan alergi untuk uji alert banner)
INSERT INTO public.patients (mrn, nik, full_name, date_of_birth, gender, phone, address, emergency_contact_name, emergency_contact_phone, allergies)
VALUES
  (
    'RM-2026-0001',
    '3174011205900001',
    'Budi Santoso',
    '1990-05-12',
    'MALE',
    '081234567890',
    'Jl. Kemang Raya No. 18, Jakarta Selatan',
    'Siti Aminah',
    '081298765432',
    ARRAY['Penisilin', 'Amoxicillin']
  ),
  (
    'RM-2026-0002',
    '3174022408950002',
    'Rina Wijaya',
    '1995-08-24',
    'FEMALE',
    '081345678901',
    'Jl. Tebet Barat Dalam No. 45, Jakarta Selatan',
    'Hendra Wijaya',
    '081311223344',
    ARRAY['Udang / Seafood']
  ),
  (
    'RM-2026-0003',
    '3174030511820003',
    'Ahmad Fauzi',
    '1982-11-05',
    'MALE',
    '081567890123',
    'Jl. Panglima Polim No. 9, Jakarta Selatan',
    'Dewi Lestari',
    '081599887766',
    '{}'
  )
ON CONFLICT (mrn) DO NOTHING;

-- 4. Auto-link Profiles & Doctor Demo berdasarkan email di auth.users
INSERT INTO public.profiles (id, full_name, role)
SELECT id, 'Dr. Hendra Kusuma (Admin)', 'CLINIC_ADMIN'
FROM auth.users WHERE email = 'admin@medicore.id'
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, full_name, role)
SELECT id, 'Nadia Putri (Resepsionis)', 'RECEPTIONIST'
FROM auth.users WHERE email = 'resepsionis@medicore.id'
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, full_name, role)
SELECT id, 'dr. Andi Pratama, Sp.PD', 'DOCTOR'
FROM auth.users WHERE email = 'dokter@medicore.id'
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.profiles (id, full_name, role)
SELECT id, 'apt. Maya Sari, S.Farm', 'PHARMACIST'
FROM auth.users WHERE email = 'apoteker@medicore.id'
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.doctors (user_id, full_name, specialization, str_number, consultation_fee, is_active)
SELECT id, 'dr. Andi Pratama, Sp.PD', 'Poli Umum', 'STR-3111-10029384', 120000, true
FROM auth.users WHERE email = 'dokter@medicore.id'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO public.doctor_schedules (doctor_id, day_of_week, start_time, end_time, slot_duration_minutes, max_patients)
SELECT d.id, days.dow, '08:00'::TIME, '16:00'::TIME, 15, 24
FROM public.doctors d
CROSS JOIN (VALUES (1), (2), (3), (4), (5)) AS days(dow)
WHERE d.str_number = 'STR-3111-10029384'
  AND NOT EXISTS (
    SELECT 1 FROM public.doctor_schedules ds
    WHERE ds.doctor_id = d.id AND ds.day_of_week = days.dow
  );
