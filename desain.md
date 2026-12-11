# UI/UX Design Specification (`desain.md`): MediCore EMR & Clinic Management System

**Versi:** 1.0  
**Referensi Visual:** Clean Clinical Management & Modular Multi-Pane Dashboard (Mint-Emerald & Soft Lime Accent System)  
**Framework CSS:** Tailwind CSS + Shadcn UI + Lucide Icons  

---

## 1. Filosofi & Arah Estetika Desain

Antarmuka **MediCore EMR** menerjemahkan estetika *modern SaaS workspace* menjadi sistem klinis yang bersih, terstruktur, dan menenangkan secara psikologis bagi tenaga medis maupun pasien:
* **Clinical Mint & Soft Lime Harmony:** Dominasi permukaan putih bersih (`#FFFFFF`) di atas latar belakang abu-abu sangat lembut (`#F7F9F8`), dipadukan dengan aksen utama **Clinical Mint/Emerald (`#26B99A`)** untuk status aktif serta **Soft Lime Tint (`#ECF6D9`)** untuk menyoroti kartu ringkasan dan kotak info penting.
* **Structured Multi-Column Density:** Mengadopsi tata letak multi-kolom terorganisir (Sidebar Navigasi Kiri + Area Kerja Utama Tengah + Panel Konteks/Kalender/Ringkasan Kanan) agar dokter, resepsionis, dan apoteker dapat melihat seluruh informasi krusial dalam satu layar tanpa berpindah-pindah halaman.
* **Soft Rounded Cards & Clear Dividers:** Kartu menggunakan sudut membulat moderat (`16px` / `rounded-2xl`) dengan garis batas tipis (`1px solid #E2E8F0`) untuk memisahkan blok data klinis secara rapi dan mudah dipindai.

---

## 2. Sistem Warna (*Color Palette*)

| Token Warna | Hex Code | Kegunaan dalam Aplikasi |
| :--- | :--- | :--- |
| **`bg-canvas`** | `#F7F9F8` | Latar belakang utama ruang kerja (*main workspace background*). |
| **`surface-card`** | `#FFFFFF` | Latar kartu modul, tabel antrean, panel profil pasien, dan sidebar navigasi. |
| **`surface-lime`** | `#ECF6D9` | Kartu sorotan KPI utama (*highlight metric card*), kotak panduan cepat, dan aksen blok jadwal terpilih. |
| **`surface-mint-subtle`** | `#E6F7F3` | Latar baris aktif, *hover state*, dan badge status normal/terverifikasi. |
| **`brand-mint`** | `#26B99A` | Tombol aksi utama (*Primary CTA*), item menu sidebar aktif, indikator *ring progress*, dan tanggal terpilih pada kalender. |
| **`brand-forest`** | `#134E4A` | Teks kontras tinggi di atas latar `surface-lime` dan warna sekunder pada grafik donat/batang. |
| **`ink-primary`** | `#1E293B` | Judul halaman, nama pasien, angka tanda vital, dan teks utama. |
| **`ink-secondary`** | `#64748B` | Label field, No. RM, spesialisasi dokter, dan metadata waktu. |
| **`border-hairline`** | `#E2E8F0` | Garis pembatas antarkartu, garis tabel horizontal, dan *input border*. |
| **`alert-allergy`** | `#DC2626` (Text) / `#FEF2F2` (Bg) | Khusus untuk **Peringatan Alergi Obat/Makanan** pasien dan status darurat/batal. |

---

## 3. Tipografi (*Typography*)

Menggunakan font **Plus Jakarta Sans** untuk antarmuka yang ramah dan modern, dipadukan dengan **JetBrains Mono** untuk kode medis agar mudah dibaca dengan cepat.

* **Page Title:** `20px` (`text-xl`), `font-semibold` (`600`), warna `ink-primary`.
* **Section / Card Header:** `15px`–`16px` (`text-base`), `font-semibold` (`600`).
* **KPI & Vital Signs Value:** `22px`–`26px` (`text-2xl`), `font-bold` (`700`), `tabular-nums`.
* **Medical Identifiers (No. RM, ICD-10, Kode Obat):** `12px`–`13px` (`text-xs` / `text-sm`), `font-mono`, `font-medium`.
* **Body, Table & Form Labels:** `13px`–`14px` (`text-sm`), `font-normal` (`400`) hingga `font-medium` (`500`).

---

## 4. Struktur Tata Letak (*Layout Architecture*)

Aplikasi menggunakan struktur **3-Pane Clinical Layout** pada layar desktop (`1280px+`) yang beradaptasi sesuai modul yang dibuka:

```text
+---------------------------------------------------------------------------------------------------+
| [SIDEBAR: 230px] |                  TOP BAR (Search Global, Notifikasi, Profil User)              |
|                  +-------------------------------------------------------+------------------------+
| [Logo MediCore]  |  CENTER WORKSPACE (FLEX-1)                            | RIGHT CONTEXT PANEL    |
|                  |                                                       | (WIDTH: 290px)         |
|  Dashboard       |  [ Kartu Profil Pasien / KPI Cards / Ring Progress ]  |                        |
|  Antrean Poli    |                                                       |  Mini Kalender Praktik |
|  Jadwal Dokter   |  [ Split-Screen EMR (SOAP & ICD-10) / Grafik Vital ]  |  (Tanggal Aktif Mint)  |
| > Rekam Medis    |                                                       |                        |
|  E-Resep Farmasi |  [ Daftar Riwayat Kunjungan / E-Resep / Tabel Obat ]  |  Ringkasan Tagihan /   |
|  Kasir & Tagihan |                                                       |  Antrean Berikutnya    |
|  Master Data     |                                                       |  (Itemized Summary)    |
|                  |                                                       |                        |
| [Card Info Mint] |                                                       |  [ Tombol Aksi Utama ] |
+---------------------------------------------------------------------------------------------------+