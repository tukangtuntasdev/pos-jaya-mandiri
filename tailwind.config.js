/** @type {import('tailwindcss').Config} */
module.exports = {
  // Konten yang dipindai harus mencakup seluruh berkas tsx
  content: ["./App.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        pos: {
          primary: "#0284c7",    // Sky 600 (Aksi Utama)
          secondary: "#0f172a",  // Slate 900 (Teks Utama)
          success: "#16a34a",    // Green 600 (Kas Masuk / Lunas)
          danger: "#dc2626",     // Red 600 (Kas Keluar / Utang / Prive)
          warning: "#ca8a04",    // Yellow 600 (Belum Lunas)
          surface: "#f8fafc"     // Slate 50 (Background Aplikasi)
        }
      }
    },
  },
  plugins: [],
}