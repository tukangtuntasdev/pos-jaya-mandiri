// src/database/init.ts
// Import the namespace from react-native-quick-sqlite (no default export)
import * as SQLite from 'react-native-quick-sqlite';

// NOTE: SQLCipher support requires native configuration; placeholder for now.
// This function returns a promise that resolves with the opened DB instance.
export const getDatabase = async () => {
  try {
    // Open (or create) the SQLite database
    const db = SQLite.open({ name: 'pos_jaya_mandiri.db' });
    // Enable foreign key support
    await db.executeAsync('PRAGMA foreign_keys = ON;');
    // TODO: If using SQLCipher, execute key pragma here, e.g.:
    // await db.executeAsync('PRAGMA key = "your-secure-key";');
    return db;
  } catch (error) {
    console.error('Failed to open SQLite database:', error);
    throw error;
  }
};
