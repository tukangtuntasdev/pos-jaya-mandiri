# Agent Guidelines: "POS Jaya Mandiri" Mobile App

> **Penting:** Proyek ini menggunakan Expo SDK 54. Selalu merujuk ke **dokumen resmi Expo v54** sebagai sumber kebenaran utama sebelum menulis kode.

## 1. Visi Proyek & Tech Stack
- **Tujuan Utama:** Membangun aplikasi *Point of Sale* (POS) hybrid untuk perangkat kelas menengah ke bawah di Indonesia.
- **Teknologi Inti:**
  - **Framework:** Expo (SDK 54).
  - **Frontend:** React Native + TypeScript.
  - **Database Lokal:** `react-native-quick-sqlite` (dengan dukungan SQLCipher jika memungkinkan).
  - **Cloud Backend:** Supabase (Auth, RLS, Mirroring).
  - **Styling:** NativeWind (Tailwind CSS).
  - **State Management:** Zustand.
- **Prioritas Utama:** Keamanan (PIN karyawan, enkripsi lokal) dan Keandalan Offline-First.

## 2. Panduan Folder Struktur
Ikuti struktur ini secara ketat:
```
/src
  /api            # Konfigurasi Supabase dan endpoint eksternal
  /components     # Komponen React reusable
  /database       # Inisialisasi SQLite, migrasi skema, dan konfigurasi
  /hooks          # Custom React Hooks (useProducts, useCart, dll)
  /screens        # Layar utama aplikasi (sesuai Wireflow)
  /store          # Zustand store definitions
  /types          # Definisi TypeScript dan tipe data database
  /utils          # Helper functions (formatCurrency, NTP validation, dll)
```

## 3. Arsitektur Database (SQLite & Supabase Mirroring)
- **ID Primary:** Gunakan **UUID** untuk semua tabel untuk mencegah konflik saat sinkronisasi.
- **Time Reference:** Gunakan `client_timestamp` (Unix Epoch) untuk integritas data offline.
- **Tabel Kunci:**
  - `employees`: Role-based access (OWNER, KASIR, KEUANGAN), PIN terenkripsi.
  - `products`: `stock_in_lowest_unit` untuk konsistensi.
  - `transaction_items`: Menyimpan unit_name saat pembelian (misal: 'Dus').
  - `debts`: Melacak `remaining_debt`.
  - `sync_queue`: Antrian untuk operasi INSERT/UPDATE yang akan disinkronkan.
  - `cash_flow`: Kategorisasi (PENJUALAN, PELUNASAN_UTANG, PRIVE, RESTOK, SEWA, GAJI).

```sql
-- Contoh Skema SQLite Minimal:
CREATE TABLE employees (
    id UUID PRIMARY KEY,
    name TEXT NOT NULL,
    pin TEXT NOT NULL, -- 6 Digit PIN (dienkripsi/hash lokal)
    role TEXT CHECK(role IN ('OWNER', 'KASIR', 'KEUANGAN')) NOT NULL,
    can_process_debt_repayment INTEGER DEFAULT 0, -- 0 = False, 1 = True
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE transactions (
    id UUID PRIMARY KEY,
    employee_id TEXT NOT NULL,
    total_amount INTEGER NOT NULL,
    payment_method TEXT CHECK(payment_method IN ('TUNAI', 'UTANG', 'QRIS')) NOT NULL,
    client_timestamp INTEGER NOT NULL, -- Epoch Unix Timestamp
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE debts (
    id UUID PRIMARY KEY,
    transaction_id TEXT NOT NULL,
    customer_id TEXT NOT NULL,
    total_debt INTEGER NOT NULL,
    remaining_debt INTEGER NOT NULL,
    status TEXT CHECK(status IN ('BELUM_LUNAS', 'LUNAS')) DEFAULT 'BELUM_LUNAS',
    client_timestamp INTEGER NOT NULL,
    FOREIGN KEY(transaction_id) REFERENCES transactions(id),
    FOREIGN KEY(customer_id) REFERENCES customers(id)
);

CREATE TABLE sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT CHECK(action IN ('INSERT', 'UPDATE')) NOT NULL,
    client_timestamp INTEGER NOT NULL,
    is_synced INTEGER DEFAULT 0 -- 0 = False, 1 = True
);
```

## 4. UI Flow & Algoritma Kritis

### A. Wireflow Halaman
1.  **Kasir Utama & Scanner Kontinyu:**
    - Input Barcode/Barcode Scanner.
    - Pencarian Produk (Fuzzy Search).
    - Unit Selector (Dus/Pack/Renceng) - *Dynamic multiplier.*
    - Mode Utang (Tampilkan sisa utang user).
    - Tombol Konfirmasi (Lanjutkan ke Pembayaran).

2.  **Halaman Pembayaran & Utang:**
    - Ringkasan Keranjang.
    - Metode Pembayaran: Tunai, QRIS, **Utang**.
    - Input Pelunasan (jika mode utang).
    - Konfirmasi (Simpan ke SQLite + Queue).

3.  **Dasbor:**
    - Ringkasan Penjualan ( Hari Ini, Bulan Ini, Tahun Ini).
    - Analitik Pertumbuhan Penjualan (Graph).
    - Laporan Laba Rugi (Berdasarkan Profit Margin).
    - Tombol: Reset Data (Factory Reset).

4.  **Arus Kas (Inflow/Outflow):**
    - Pencatatan manual: Ambil Pribadi, Gaji, Sewa, Restok.

5.  **Manajemen Stok & Unit:**
    - Tabel Stok.
    - CRUD Unit Produk (Dus -> Pack -> Renceng dengan multiplier).

6.  **Laporan Penjualan:**
    - Filter berdasarkan Tanggal & Metode Pembayaran.
    - Ekspor Data (CSV/PDF).

### B. Algoritma Kritis
1.  **Offline-First Transaction Handling:**
    - Setiap transaksi harus mencatat `client_timestamp` (Unix Epoch).
    - Simpan di tabel `transactions` terlebih dahulu.
    - Masukkan operasi ke `sync_queue`.
    - **Handling Sync:** Saat online, proses antrian secara FIFO. Gunakan `transaction_id` untuk menentukan apakah operasi selanjutnya adalah `UPDATE` (jika sudah ada) atau `INSERT`.

2.  **Multi-Unit Conversion:**
    - `Lowest Unit = Renceng`.
    - Jika pengguna membeli 1 Dus, stok yang dikurangi adalah `1 * multiplier`.
    - Harga jual harus dikalikan berdasarkan unit yang dipilih.

3.  **Debt Logic:**
    - Saat mode **Utang**: Total transaksi masuk ke `debts`.
    - Saat mode **Lunas**: Kurangi `remaining_debt`.
    - Otomatis update status `BELUM_LUNAS` -> `LUNAS` jika `remaining_debt == 0`.
    - Catat pembayaran parsial di `debt_payments`.

4.  **Security (PIN Encryption):**
    - PIN 6 digit disimpan dalam format hash yang kuat di SQLite.
    - Verifikasi dilakukan saat login atau reset data.

5.  **Profit Calculation:**
    - `Profit = Sum(Product Selling Price) - Sum(Product Buying Price)`. (Asumsi buy price disimpan di `products`).

## 5. Perintah Awal untuk Agen
1.  **Setup Project:**
    - Inisialisasi proyek Expo (TypeScript).
    - Instal dependensi: `expo install`, `react-native-quick-sqlite`, `zustand`, `@supabase/supabase-js`, `nativewind/css`, `lucide-react-native`, `react-native-svg-transformer`.
    - Konfigurasi NativeWind.

2.  **Database Initialization:**
    - Buat file skema di `/src/database`.
    - Konfigurasikan `react-native-quick-sqlite` dengan dukungan SQLCipher (jika tersedia di Expo 54).
    - Tambahkan tabel `employees` dengan data dummy (1 Admin, 2 Kasir) untuk pengujian.

3.  **Auth & Security:**
    - Buat hook `useAuth` di Zustand.
    - Implementasikan logika login sederhana menggunakan PIN.
    - **Penting:** Pastikan data sensitif tidak disimpan sebagai plain text di state lokal/Redux.
