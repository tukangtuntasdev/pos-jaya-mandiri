# 📑 AI AGENT MASTER GUIDELINE: LOCAL-FIRST MSME MOBILE POS (ENHANCED)

> **Instructions for AI Agent:** Act as a Senior Full-Stack Mobile Engineer. You are building a secure, performance-optimized, local-first Hybrid POS application for low-to-mid-end devices. You must strictly follow the database schema, UI flow, technical guardrails, and architectural patterns defined below. Do not refactor core security, sync logic, or folder structure without explicit authorization.

---

## 1. CORE TECH STACK & ARCHITECTURE

* **Frontend:** React Native (Expo) with TypeScript.
* **Local Storage:** `react-native-quick-sqlite` + **SQLCipher** (Encrypted).
* **Cloud Backend:** Supabase (Auth, RLS, Mirroring).
* **Styling:** **NativeWind (Tailwind CSS)** for consistent, lightweight UI.
* **State Management:**
* **Zustand:** For temporary global state (e.g., active cart, UI modals).
* **SQLite:** Single Source of Truth for all persistent data.


* **Nomenklatur:** Gunakan Bahasa Indonesia operasional (Kas Masuk, Kas Keluar, Sisa Utang, Ambil Pribadi, dll).

---

## 2. PROJECT ANATOMY (FOLDER STRUCTURE)

AI Agent must strictly place files in these directories:

* `/src/api`: Supabase client and external service calls.
* `/src/components`: Reusable UI components (Atomic design).
* `/src/database`: SQLite initialization, migrations, and SQLCipher config.
* `/src/hooks`: Custom hooks for data fetching (e.g., `useProducts`, `useCart`).
* `/src/screens`: Main page components as defined in Wireflow.
* `/src/store`: Zustand store definitions.
* `/src/types`: TypeScript interfaces and database row types.
* `/src/utils`: Helper functions (Currency formatting, NTP validation).

---

## 3. RELATIONAL DATABASE SCHEMA (SQLITE & SUPABASE)

All tables use **UUID** as Primary Key to prevent sync conflicts.

| Table | Key Features |
| --- | --- |
| `employees` | Role-based access (OWNER, KASIR, KEUANGAN), encrypted PIN. |
| `products` | Stock tracked in `stock_in_lowest_unit`. |
| `product_units` | Multi-level units (Dus, Pack, Renceng) with multipliers. |
| `transactions` | `client_timestamp` (Epoch Unix) for offline-first integrity. |
| `debts` | Tracks `remaining_debt` and customer links. |
| `cash_flow` | Categories: PENJUALAN, PELUNASAN_UTANG, PRIVE, RESTOK, SEWA, GAJI. |
| `sync_queue` | FIFO Pattern (INSERT/UPDATE), `is_synced` flag. |

```sql
-- 1. TABEL KARYAWAN & HAK AKSES
CREATE TABLE employees (
    id TEXT PRIMARY KEY, -- UUID
    name TEXT NOT NULL,
    pin TEXT NOT NULL, -- 6 Digit PIN dienkripsi/hash lokal
    role TEXT CHECK(role IN ('OWNER', 'KASIR', 'KEUANGAN')) NOT NULL,
    can_process_debt_repayment INTEGER DEFAULT 0, -- 0 = False, 1 = True (Dinamis)
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. TABEL PRODUK (Stok selalu disimpan dalam SATUAN TERKECIL)
CREATE TABLE products (
    id TEXT PRIMARY KEY, -- UUID
    barcode TEXT UNIQUE,
    name TEXT NOT NULL,
    stock_in_lowest_unit INTEGER NOT NULL DEFAULT 0, -- Contoh: dihitung dalam 'Renceng'
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 3. TABEL UNIT PRODUK (Konversi Stok & Harga Bertingkat)
CREATE TABLE product_units (
    id TEXT PRIMARY KEY, -- UUID
    product_id TEXT NOT NULL,
    unit_name TEXT NOT NULL, -- Contoh: 'Dus', 'Pack', 'Renceng'
    multiplier INTEGER NOT NULL, -- Contoh: Dus = 36, Pack = 6, Renceng = 1
    price INTEGER NOT NULL, -- Harga sesuai tingkatan satuan
    FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- 4. TABEL PELANGGAN
CREATE TABLE customers (
    id TEXT PRIMARY KEY, -- UUID
    name TEXT NOT NULL,
    phone TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. TABEL TRANSAKSI UTAMA
CREATE TABLE transactions (
    id TEXT PRIMARY KEY, -- UUID
    employee_id TEXT NOT NULL,
    total_amount INTEGER NOT NULL,
    payment_method TEXT CHECK(payment_method IN ('TUNAI', 'UTANG', 'QRIS')) NOT NULL,
    client_timestamp INTEGER NOT NULL, -- Epoch Unix Timestamp waktu lokal HP saat klik
    FOREIGN KEY(employee_id) REFERENCES employees(id)
);

-- 6. TABEL DETAIL TRANSAKSI
CREATE TABLE transaction_items (
    id TEXT PRIMARY KEY, -- UUID
    transaction_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    unit_name TEXT NOT NULL, -- Unit yang dipilih saat dibeli (misal: 'Pack')
    quantity INTEGER NOT NULL, -- Jumlah unit yang dibeli
    price_per_unit INTEGER NOT NULL,
    subtotal INTEGER NOT NULL,
    FOREIGN KEY(transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
    FOREIGN KEY(product_id) REFERENCES products(id)
);

-- 7. TABEL LOG UTANG PELANGGAN
CREATE TABLE debts (
    id TEXT PRIMARY KEY, -- UUID
    transaction_id TEXT NOT NULL,
    customer_id TEXT NOT NULL,
    total_debt INTEGER NOT NULL,
    remaining_debt INTEGER NOT NULL,
    status TEXT CHECK(status IN ('BELUM_LUNAS', 'LUNAS')) DEFAULT 'BELUM_LUNAS',
    client_timestamp INTEGER NOT NULL,
    FOREIGN KEY(transaction_id) REFERENCES transactions(id),
    FOREIGN KEY(customer_id) REFERENCES customers(id)
);

-- 8. TABEL LOG CICILAN/PELUNASAN UTANG
CREATE TABLE debt_payments (
    id TEXT PRIMARY KEY, -- UUID
    debt_id TEXT NOT NULL,
    amount_paid INTEGER NOT NULL,
    client_timestamp INTEGER NOT NULL,
    FOREIGN KEY(debt_id) REFERENCES debts(id)
);

-- 9. TABEL ARUS KAS (Pencatatan Finansial Rapi)
CREATE TABLE cash_flow (
    id TEXT PRIMARY KEY, -- UUID
    amount INTEGER NOT NULL,
    type TEXT CHECK(type IN ('MASUK', 'KELUAR')) NOT NULL,
    category TEXT CHECK(category IN ('PENJUALAN', 'PELUNASAN_UTANG', 'PRIVE', 'RESTOK', 'SEWA', 'GAJI')) NOT NULL,
    notes TEXT,
    client_timestamp INTEGER NOT NULL
);

-- 10. ANTRIAN SINKRONISASI (Queue & Flag Pattern)
CREATE TABLE sync_queue (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_name TEXT NOT NULL,
    record_id TEXT NOT NULL,
    action TEXT CHECK(action IN ('INSERT', 'UPDATE')) NOT NULL,
    client_timestamp INTEGER NOT NULL,
    is_synced INTEGER DEFAULT 0 -- 0 = False, 1 = True
);

```

---

## 4. UI FLOW & CRITICAL ALGORITHMS

### A. UI Wireflow

#### Halaman 1: Kasir Utama & Scanner Kontinyu

* **Fitur Atas:** Tombol Toggle Kamera (On/Off) menggunakan `react-native-vision-camera`. Jika "On", kamera aktif di panel kecil. Proses *scanning* barcode berjalan kontinyu tanpa menutup kamera saat item berhasil masuk keranjang.
* **Daftar Keranjang:** Menampilkan Item, Dropdown Pilihan Satuan (Dus/Pack/Renceng), Kuantitas, dan Subtotal.
* **Tombol Bayar:** Membuka Pop-Up Metode Pembayaran:
* **Pilihan [TUNAI] / [QRIS]:** Mengisi kas masuk, transaksi selesai.
* **Pilihan [UTANG]:** Mengaktifkan dropdown Pelanggan. Jika pelanggan baru, kasir bisa langsung klik tombol **[+ Tambah Pelanggan Cepat]** di dalam halaman kasir tersebut, mengisi Nama & No HP via modal kecil, lalu transaksi langsung disimpan ke tabel `debts`.



#### Halaman 2: Manajemen Stok & Harga Bertingkat

* **Daftar Produk:** Menampilkan nama barang dan konversi sisa stok secara visual untuk Pemilik (Contoh: *"Sisa: 1 Dus, 3 Pack, 2 Renceng"*), padahal di database tersimpan satu nilai integer terkecil.
* **Form Tambah/Edit Produk:** Input nama, barcode, lalu dinamis menambahkan baris satuan (Bisa diisi Dus, Pack, atau Renceng saja tergantung jenis barang) beserta faktor pengali dan harganya.

#### Halaman 3: Buku Utang & Pelunasan Dinamis

* Menampilkan daftar nama pelanggan yang memiliki sisa utang (`remaining_debt > 0`).
* **Pengecekan Izin:** Saat tombol "Bayar/Cicil" diklik oleh kasir:
* Sistem mengecek `employees.can_process_debt_repayment`.
* Jika bernilai `0` (False), aplikasi mengunci halaman dan memunculkan modal: **"Dibutuhkan PIN Pemilik untuk Memproses Pelunasan"**. Jika PIN Pemilik benar, transaksi diizinkan sekali itu saja.



#### Halaman 4: Manajemen Kas Kecil (Kas Keluar / Prive)

* **Proteksi:** Halaman ini terkunci total. Hanya akun dengan Role `OWNER` atau `KEUANGAN` yang bisa masuk via PIN.
* **Fitur:** Form input Kas Keluar. Pemilik wajib memilih Kategori (*Ambil Pribadi/Prive, Restok, Sewa, Gaji*) dan mengisi nominal serta catatan detailnya. Data ini langsung memotong saldo kas toko agar pembukuan tidak minus misterius.

#### Halaman 5: Pengaturan, Hak Akses, & Backup

* Halaman khusus Pemilik untuk mengubah izin karyawan (Toggle izin pelunasan utang kasir).
* Menu untuk melihat status sinkronisasi cloud dan tombol pemicu Backup manual.

### B. Logic Guardrails

#### a. Algoritma Perhitungan Stok Bertingkat Dinamis

Saat transaksi berhasil diselesaikan:

1. Ambil `multiplier` dari tabel `product_units` berdasarkan `unit_name` yang dibeli.
2. Hitung total unit terkecil: $Total = Quantity \times Multiplier$.
3. Kurangi nilai `stock_in_lowest_unit` di tabel `products` dengan hasil $Total$ tersebut.

#### b. Sinkronisasi Antrean FIFO (First-In, First-Out)

Mesin sinkronisasi di latar belakang wajib berjalan dengan urutan sebagai berikut:

1. Cek konektivitas menggunakan NetInfo. Jika *online*, jalankan fungsi sinkronisasi.
2. Gunakan **NTP (Network Time Protocol)** API sederhana untuk memvalidasi bahwa `client_timestamp` perangkat tidak dimanipulasi secara ekstrem oleh user di pengaturan HP.
3. Ambil data dari `sync_queue` yang memiliki `is_synced = 0`, urutkan berdasarkan `client_timestamp ASC` (paling tua diproses lebih dulu).
4. Lakukan *Bulk Upsert* ke Supabase Cloud. Jika sukses, ubah `is_synced = 1`.

#### c. Manajemen Memori & Skalabilitas (Auto-Purge & Backup)

* **Auto-Purge Loop:** Buat fungsi otomatis setiap aplikasi dibuka pertama kali di hari baru. Cari data di tabel `transactions` lokal yang memiliki umur > 90 hari AND sudah berstatus ter-sinkronisasi ke Supabase Cloud. Hapus baris data tersebut beserta detailnya dari SQLite lokal untuk menjaga performa database di HP *low-end*.
* **Google Drive Auto-Backup:** Setiap hari pada pukul 00:00 waktu lokal (atau saat tombol dipicu manual), sistem wajib mengonversi seluruh database SQLite menjadi file backup biner terenkripsi, kemudian mengunggahnya secara senyap ke direktori Google Drive pribadi milik akun Pemilik melalui Google Drive API.
---

## 5. AI AGENT OPERATIONAL RULES (THE "GUARDRAILS")

1. **TypeScript Strictness:** No `any` type allowed. Every database row must have a matching Interface in `/src/types`.
2. **Error Handling:** Every SQL query and Async call must be wrapped in `try-catch`. User-friendly error messages in Bahasa Indonesia.
3. **Atomic Prompting:** Do not refactor multiple files at once. Focus on one component or one hook per response.
4. **Context Awareness:** Always read `AI_MASTER_GUIDELINE.md` before suggesting changes to the schema or architecture.
5. **Git Discipline:** Assume the user will commit after every successful feature. Provide clean, modular code that doesn't break existing features.

---