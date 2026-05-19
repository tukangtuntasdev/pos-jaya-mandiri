// src/database/encryption.ts
import * as SecureStore from 'expo-secure-store';
import 'react-native-get-random-values';
import { v4 as uuidv4 } from 'uuid';

const DB_KEY_ALIAS = 'pos_jaya_mandiri_secure_db_key';

/**
 * Mengambil atau membuat kunci enkripsi 256-bit unik untuk SQLCipher.
 * Disimpan dengan aman di dalam hardware-backed SecureStore perangkat.
 * 
 * @returns {Promise<string>} Kunci enkripsi berupa string hex/passphrase
 */
export async function getOrCreateDatabaseKey(): Promise<string> {
  try {
    // 1. Coba ambil kunci yang sudah ada di SecureStore
    const existingKey = await SecureStore.getItemAsync(DB_KEY_ALIAS);
    if (existingKey) {
      return existingKey;
    }

    // 2. Jika belum ada, buat pass-key baru menggunakan UUID v4 yang dikombinasikan dengan entropi acak
    // Menghasilkan string unik berkekuatan tinggi untuk enkripsi lokal
    const rawKey = `${uuidv4()}-${uuidv4()}`.replace(/-/g, '');
    
    // 3. Simpan kunci baru secara permanen di SecureStore
    await SecureStore.setItemAsync(DB_KEY_ALIAS, rawKey, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });

    return rawKey;
  } catch (error) {
    // Error handling user-facing dalam Bahasa Indonesia sesuai mandat
    const message = error instanceof Error ? error.message : 'Kesalahan tidak diketahui';
    throw new Error(`Gagal mengonfigurasi kunci keamanan database: ${message}`);
  }
}