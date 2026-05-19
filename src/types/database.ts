// /src/types/database.ts

export type PeranKaryawan = 'OWNER' | 'KASIR' | 'KEUANGAN';
export type MetodePembayaran = 'TUNAI' | 'UTANG' | 'QRIS';
export type StatusUtang = 'BELUM_LUNAS' | 'LUNAS';
export type TipeArusKas = 'MASUK' | 'KELUAR';
export type KategoriArusKas = 'PENJUALAN' | 'PELUNASAN_UTANG' | 'PRIVE' | 'RESTOK' | 'SEWA' | 'GAJI';
export type AksiSinkronisasi = 'INSERT' | 'UPDATE';

// 1. TABEL KARYAWAN & HAK AKSES
export interface Karyawan {
  id: string; // UUID
  name: string;
  pin: string; // 6 Digit PIN dienkripsi/hash lokal
  role: PeranKaryawan;
  can_process_debt_repayment: number; // 0 = False, 1 = True (SQLite tidak mendukung boolean native)
  created_at?: string;
}

// 2. TABEL PRODUK
export interface Produk {
  id: string; // UUID
  barcode: string | null;
  name: string;
  stock_in_lowest_unit: number; // Dihitung dalam satuan terkecil (e.g., 'Renceng')
  created_at?: string;
}

// 3. TABEL UNIT PRODUK
export interface UnitProduk {
  id: string; // UUID
  product_id: string; // Foreign Key -> Produk
  unit_name: string; // Contoh: 'Dus', 'Pack', 'Renceng'
  multiplier: number; // Contoh: Dus = 36, Pack = 6, Renceng = 1
  price: number; // Harga sesuai tingkatan satuan
}

// 4. TABEL PELANGGAN
export interface Pelangan {
  id: string; // UUID
  name: string;
  phone: string | null;
  created_at?: string;
}

// 5. TABEL TRANSAKSI UTAMA
export interface Transaksi {
  id: string; // UUID
  employee_id: string; // Foreign Key -> Karyawan
  total_amount: number;
  payment_method: MetodePembayaran;
  client_timestamp: number; // Epoch Unix Timestamp waktu lokal HP saat klik
}

// 6. TABEL DETAIL TRANSAKSI
export interface DetailTransaksi {
  id: string; // UUID
  transaction_id: string; // Foreign Key -> Transaksi
  product_id: string; // Foreign Key -> Produk
  unit_name: string; // Unit yang dipilih saat dibeli (e.g., 'Pack')
  quantity: number;
  price_per_unit: number;
  subtotal: number;
}

// 7. TABEL LOG UTANG PELANGGAN
export interface Utang {
  id: string; // UUID
  transaction_id: string; // Foreign Key -> Transaksi
  customer_id: string; // Foreign Key -> Pelangan
  total_debt: number;
  remaining_debt: number;
  status: StatusUtang;
  client_timestamp: number;
}

// 8. TABEL LOG CICILAN/PELUNASAN UTANG
export interface PembayaranUtang {
  id: string; // UUID
  debt_id: string; // Foreign Key -> Utang
  amount_paid: number;
  client_timestamp: number;
}

// 9. TABEL ARUS KAS
export interface ArusKas {
  id: string; // UUID
  amount: number;
  type: TipeArusKas;
  category: KategoriArusKas;
  notes: string | null;
  client_timestamp: number;
}

// 10. ANTRIAN SINKRONISASI
export interface AntrianSinkronisasi {
  id?: number; // Autoincrement Lokal SQLite
  table_name: string;
  record_id: string; // UUID dari baris data yang berubah
  action: AksiSinkronisasi;
  client_timestamp: number;
  is_synced: number; // 0 = False, 1 = True
}