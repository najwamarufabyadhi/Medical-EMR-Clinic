# Product Requirements Document (PRD): MediCore EMR & Clinic Management System

**Versi:** 1.0 (MVP)  
**Status:** Siap Dikembangkan  
**Stack Teknologi:** TypeScript, Next.js (App Router), Zod, Supabase (PostgreSQL, Auth, Realtime), Tailwind CSS, Vercel  

---

## 1. Latar Belakang & Tujuan Produk

### 1.1 Masalah (*Problem Statement*)
Operasional klinik pratama maupun klinik utama sering terhambat oleh pencatatan rekam medis berbasis kertas yang lambat dicari, risiko bentrok jadwal praktik dokter (*double-booking*), miskomunikasi resep obat antara dokter dan apotek, serta ketidakteraturan antrean pasien di ruang tunggu.

### 1.2 Tujuan Utama (*Goals*)
1. Mendigitalisasi alur kunjungan pasien secara menyeluruh (*end-to-end paperless workflow*) mulai dari pendaftaran hingga pembayaran kasir.
2. Menjamin integritas dan privasi data rekam medis elektronik (EMR) melalui pembatasan hak akses berbasis peran (*Granular RBAC*) dan penguncian catatan medis (*immutable finalized records*).
3. Menyediakan sistem antrean *real-time* yang memperbarui status pasien secara otomatis di meja resepsionis, ruang dokter, apotek, dan layar monitor ruang tunggu.

---

## 2. Target Pengguna & Hak Akses (*Granular RBAC*)

Keamanan data medis diterapkan hingga ke level database (*PostgreSQL Row Level Security*):

| Peran (*Role*) | Deskripsi Tugas | Hak Akses & Batasan Data |
| :--- | :--- | :--- |
| **Clinic Admin** | Manajer atau pemilik klinik. | Mengelola profil dokter, jadwal praktik, master obat, harga layanan, laporan pendapatan, dan manajemen akun staf. **Tidak bisa** mengubah isi diagnosis medis. |
| **Receptionist / Cashier** | Staf pendaftaran depan dan kasir. | Mendaftarkan pasien baru, membuat janji temu/antrean, dan memproses pembayaran tagihan. **Dilarang** melihat riwayat diagnosis maupun catatan SOAP pasien. |
| **Doctor (Practitioner)** | Dokter poli yang memeriksa pasien. | Melihat riwayat medis lengkap & alergi pasien, mengisi tanda vital (triase), menulis catatan SOAP & ICD-10, mengunci rekam medis, serta menerbitkan E-Resep. |
| **Pharmacist** | Apoteker di unit farmasi klinik. | Melihat daftar E-Resep masuk, mengecek riwayat alergi obat pasien, menyerahkan obat (*dispensing*), dan mengelola stok master obat. |

---

## 3. Alur Kerja Utama & Fitur MVP

### 3.1 Manajemen Pasien & Penjadwalan (*Front Office*)
* **Registrasi & Master Pasien:** Pembuatan profil pasien dengan generasi otomatis **Nomor Rekam Medis (No. RM / MRN)** unik (format: `RM-YYYY-XXXX`), data demografis, kontak darurat, dan catatan **Alergi Obat/Makanan** yang menonjol.
* **Penjadwalan Anti *Double-Booking*:** Pemilihan dokter dan slot waktu praktik berdasarkan jadwal aktif dokter. Sistem memvalidasi ketersediaan slot secara atomik sebelum menerbitkan nomor antrean poli.
* **Manajemen Status Kunjungan (*State Machine*):**
  `SCHEDULED` $\rightarrow$ `WAITING` (Check-in) $\rightarrow$ `IN_CONSULTATION` $\rightarrow$ `PHARMACY` $\rightarrow$ `PAYMENT` $\rightarrow$ `COMPLETED` (atau `CANCELLED`).

### 3.2 Papan Antrean Publik *Real-Time* (`/queue-display`)
* Halaman layar penuh tanpa perlu *login* yang dirancang untuk ditampilkan di monitor ruang tunggu klinik.
* Menggunakan *Supabase Realtime* untuk menampilkan nomor antrean yang sedang dipanggil ke masing-masing poli secara instan saat dokter menekan tombol **"Panggil Pasien Berikutnya"**.

### 3.3 Pemeriksaan Klinis & Rekam Medis Elektronik (EMR)
* **Triase Opsional:** Input tanda-tanda vital (*Tekanan Darah, Nadi, Suhu Tubuh, Berat Badan, Tinggi Badan*) dapat diisi langsung oleh dokter maupun staf medis tanpa menghambat alur pemeriksaan.
* **Catatan Medis Standar SOAP:**
  * **S (*Subjective*):** Keluhan utama dan riwayat penyakit sekarang.
  * **O (*Objective*):** Hasil pemeriksaan fisik dan tanda vital.
  * **A (*Assessment*):** Diagnosis kerja dilengkapi pencarian kode penyakit standar **ICD-10**.
  * **P (*Plan*):** Rencana terapi, edukasi pasien, dan tindakan medis.
* **Immutability & Addendum:** Setelah dokter menekan tombol **"Selesaikan & Kunci Rekam Medis"**, data SOAP tidak dapat diedit atau dihapus. Jika diperlukan koreksi medis di kemudian hari, sistem menyediakan fitur **Addendum** yang tercatat sebagai catatan susulan dengan stempel waktu (*timestamp*).

### 3.4 E-Resep, Farmasi & Penagihan Otomatis (*Billing*)
* **E-Resep Terintegrasi Stok:** Dokter memilih obat dari tabel master `medicines`, menentukan jumlah, dosis (misal: `3x1 sesudah makan`), dan catatan khusus.
* **Peringatan Alergi Otomatis:** Sistem menampilkan peringatan visual (*alert banner*) jika pasien memiliki riwayat alergi yang tercatat pada profilnya.
* **Dispensing & Potong Stok Otomatis:** Saat apoteker mengonfirmasi penyerahan obat (`DISPENSED`), stok obat di tabel `medicines` otomatis berkurang secara atomik.
* **Kalkulasi Invoice Otomatis:** Sistem menggabungkan biaya konsultasi dokter + total harga obat yang ditebus + biaya tindakan menjadi satu dokumen tagihan (`invoices`) siap cetak (PDF/kuitansi).

---

## 4. Arsitektur Database (Skema PostgreSQL / Supabase)

```sql
-- 1. Master Pasien
patients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  mrn VARCHAR UNIQUE NOT NULL, -- Contoh: RM-2026-0001
  nik VARCHAR(16) UNIQUE,
  full_name VARCHAR NOT NULL,
  date_of_birth DATE NOT NULL,
  gender VARCHAR(10) NOT NULL, -- 'MALE', 'FEMALE'
  phone VARCHAR,
  address TEXT,
  allergies TEXT[], -- Array alergi untuk peringatan cepat
  created_at TIMESTAMPTZ DEFAULT now()
)

-- 2. Profil Dokter & Poli
doctors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) UNIQUE NOT NULL,
  full_name VARCHAR NOT NULL,
  specialization VARCHAR NOT NULL, -- Contoh: 'Poli Umum', 'Poli Gigi'
  str_number VARCHAR UNIQUE NOT NULL,
  consultation_fee NUMERIC(12,2) NOT NULL DEFAULT 0,
  is_active BOOLEAN DEFAULT true
)

-- 3. Jadwal Praktik Dokter
doctor_schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  doctor_id UUID REFERENCES doctors(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL, -- 0 (Minggu) - 6 (Sabtu)
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  slot_duration_minutes INTEGER DEFAULT 15,
  max_patients INTEGER DEFAULT 20
)

-- 4. Kunjungan & Antrean
appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id UUID REFERENCES patients(id) NOT NULL,
  doctor_id UUID REFERENCES doctors(id) NOT NULL,
  appointment_date DATE NOT NULL,
  slot_time TIME NOT NULL,
  queue_number VARCHAR NOT NULL, -- Contoh: A-001
  status VARCHAR NOT NULL DEFAULT 'WAITING',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(doctor_id, appointment_date, slot_time) -- Mencegah double-booking
)

-- 5. Rekam Medis Elektronik (EMR)
medical_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_id UUID REFERENCES appointments(id) UNIQUE NOT NULL,
  patient_id UUID REFERENCES patients(id) NOT NULL,
  doctor_id UUID REFERENCES doctors(id) NOT NULL,
  vital_signs JSONB, -- { bp: "120/80", hr: 80, temp: 36.5, weight: 65, height: 170 }
  subjective TEXT NOT NULL,
  objective TEXT,
  assessment TEXT NOT NULL,
  icd10_code VARCHAR,
  plan TEXT,
  is_locked BOOLEAN DEFAULT false,
  locked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
)

-- 6. Master Obat & Stok Farmasi
medicines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR UNIQUE NOT NULL,
  name VARCHAR NOT NULL,
  unit VARCHAR NOT NULL, -- 'Tablet', 'Botol', 'Kapsul'
  price NUMERIC(12,2) NOT NULL,
  stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  min_stock_alert INTEGER DEFAULT 20,
  updated_at TIMESTAMPTZ DEFAULT now()
)

-- 7. E-Resep & Detail Item Obat
prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medical_record_id UUID REFERENCES medical_records(id) UNIQUE NOT NULL,
  status VARCHAR NOT NULL DEFAULT 'PENDING', -- 'PENDING', 'DISPENSED'
  dispensed_by UUID REFERENCES auth.users(id),
  dispensed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
)

prescription_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prescription_id UUID REFERENCES prescriptions(id) ON DELETE CASCADE,
  medicine_id UUID REFERENCES medicines(id) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  dosage_instruction VARCHAR NOT NULL, -- Contoh: '3x1 Sesudah Makan'
  notes TEXT
)

-- 8. Tagihan & Pembayaran (Billing)
invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_no VARCHAR UNIQUE NOT NULL,
  appointment_id UUID REFERENCES appointments(id) UNIQUE NOT NULL,
  consultation_amount NUMERIC(12,2) NOT NULL,
  medicine_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12,2) NOT NULL,
  payment_method VARCHAR, -- 'CASH', 'QRIS', 'DEBIT'
  payment_status VARCHAR NOT NULL DEFAULT 'UNPAID', -- 'UNPAID', 'PAID'
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
)