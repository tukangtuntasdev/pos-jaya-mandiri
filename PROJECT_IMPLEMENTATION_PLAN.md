# Project Implementation Plan – POS Jaya Mandiri

## 1. Project Bootstrapping (Week 1)
- **Create Expo project** with TypeScript: `npx create-expo-app pos-jaya-mandiri --template expo-template-blank-typescript`
- **Configure SDK** to version **54** (verify with `expo --version` and `expo sdk version`).
- **Initialize Git repository** and commit initial scaffold.
- **Add required dependencies** (single `expo install` call where possible):
  ```bash
  expo install react-native-quick-sqlite @react-native-async-storage/async-storage
  npm i zustand nativewind @supabase/supabase-js lucide-react-native react-native-svg-transformer
  ```
- **Configure NativeWind**:
  - Create `tailwind.config.cjs` with `content: ['./src/**/*.{js,jsx,ts,tsx}']`.
  - Add `import "nativewind/tailwind.css"` to `App.tsx`.
  - Verify Tailwind works on a sample component.

## 2. Folder Structure & Boilerplate (Week 1‑2)
Create the folders defined in **AI_MASTER_GUIDELINE.md** and add index files:
```
/src
  /api
  /components
  /database
  /hooks
  /screens
  /store
  /types
  /utils
```
- Add placeholder `README.md` in each folder describing its purpose.
- Add a shared `ThemeProvider.tsx` that wraps the app with NativeWind and status‑bar handling.

## 3. TypeScript Types (Week 2)
Create `/src/types` interfaces mirroring the SQLite & Supabase schema:
- `Employee`, `Product`, `ProductUnit`, `Customer`, `Transaction`, `TransactionItem`, `Debt`, `DebtPayment`, `CashFlow`, `SyncQueue`.
- Export a central `index.ts`.
- Enable `noImplicitAny` and `strict` in `tsconfig.json`.

## 4. SQLite Initialization (Week 2‑3)
- Implement `src/database/index.ts`:
  - Open connection with `react-native-quick-sqlite`.
  - Enable **SQLCipher** (if Expo SDK 54 supports it) with a static passphrase stored securely via `expo-secure-store`.
  - Run the **schema script** copied from the guideline (tables 1‑10).
- Create a migration helper `runMigrations()` that checks a `pragmas` table for version.
- Seed dummy employees (1 Owner, 2 Kasir) with hashed PINs (use `argon2` library compatible with React Native).

## 5. Supabase Client (Week 3)
- In `/src/api/supabase.ts`:
  - Initialise `createClient` with project URL & anon key (store in `.env` using `expo-constants`).
  - Export helper functions: `upsertTable`, `fetchTable`, `authSignIn`, `authSignOut`.
- Ensure **RLS policies** in Supabase match role‑based access (reference `supabase` skill for exact policy syntax).

## 6. Zustand Global Store (Week 3‑4)
Create `/src/store/useAppStore.ts` with slices for:
- **Auth** (current employee, PIN verification).
- **Cart** (selected products, unit, quantity, subtotal).
- **SyncQueue** (FIFO queue state, processing flag).
- **UI flags** (camera on/off, loading spinners).
Use middleware `persist` to keep cart offline.

## 7. Core UI Screens (Weeks 4‑6)
### 7.1 Cashier & Continuous Scanner
- `screens/CashierScreen.tsx`:
  - Integrate `react-native-vision-camera` for barcode scanning.
  - Implement fuzzy product search, unit selector, quantity input.
  - Dispatch cart actions to Zustand store.
  - “Bayar” button opens `PaymentModal`.
### 7.2 Payment & Debt Modal
- `components/PaymentModal.tsx`:
  - Show cart summary, payment method toggle (Tunai, QRIS, Utang).
  - If Utang, enable customer selector and quick‑add modal.
  - On confirm, call `saveTransaction()` (see DB section).
### 7.3 Dashboard
- `screens/DashboardScreen.tsx`:
  - Pull aggregated data from SQLite (`SUM`, `COUNT`) for today/month/year.
  - Use `react-native-svg` for line/bar charts (sales growth, profit).
### 7.4 Cash Flow Management
- `screens/CashFlowScreen.tsx` with CRUD for manual entries (Prive, Gaji, Sewa, Restok).
  - Guard with role check (`OWNER`/`KEUANGAN`).
### 7.5 Stock Management
- `screens/StockScreen.tsx`:
  - List products showing multi‑unit breakdown (e.g., 1 Dus = 36 Renceng).
  - Form to add/edit product & unit multipliers.
### 7.6 Debt Management
- `screens/DebtScreen.tsx`:
  - List customers with `remaining_debt > 0`.
  - “Bayar/Cicil” checks `can_process_debt_repayment`; if false, prompt Owner PIN.
### 7.7 Settings & Backup
- `screens/SettingsScreen.tsx`:
  - Toggle employee permissions, view sync status, manual backup trigger.

## 8. Database Write Logic (Weeks 5‑7)
Implement helper `src/database/transactions.ts`:
- `createTransaction()` → inserts into `transactions` then `transaction_items`.
- If payment mode = Utang, also insert into `debts`.
- Push corresponding records to `sync_queue` (INSERT actions).
- All operations wrapped in `try/catch` with user‑friendly Bahasa Indonesia alerts.
- Use **client_timestamp** from `Date.now()`; validate via NTP (see utils).

## 9. Sync Engine (Weeks 7‑8)
- `src/utils/syncEngine.ts` runs when network becomes online (listen to `NetInfo`).
- Steps:
  1. Fetch unsynced rows ordered by `client_timestamp`.
  2. Batch upsert to Supabase (using `upsertTable`).
  3. On success, mark `is_synced = 1`.
  4. Implement exponential back‑off on failures.
- Register the engine to start on app launch and after each successful transaction.

## 10. Time Validation & Security (Week 8)
- **NTP Validation** (`utils/ntp.ts`): call a public NTP endpoint, compare device epoch, reject if drift > 5 minutes.
- **PIN Encryption**: Use `argon2` to hash PINs before storing in `employees.pin`.
- **Owner PIN Prompt** (`utils/pinPrompt.ts`): modal that temporarily stores entered PIN in memory; verify against hashed Owner PIN.

## 11. Auto‑Purge & Cloud Backup (Weeks 9‑10)
- **Auto‑Purge** (`utils/autoPurge.ts`): run on first app start each day, delete `transactions` older than 90 days that are synced.
- **Google Drive Backup** (`utils/googleDriveBackup.ts`):
  - Export SQLite DB file, encrypt with same passphrase.
  - Upload via Drive API using OAuth stored securely.
  - Schedule daily at 00:00 using `react-native-background-timer` (fallback to manual button).

## 12. Testing & Quality Assurance (Weeks 10‑11)
- **Unit tests** with Jest for utils, store slices, and DB helpers.
- **Integration tests** using Expo’s `@testing-library/react-native` for screen navigation and sync flow.
- **End‑to‑end** on Android emulator (low‑end config) to ensure performance.
- Linting: `eslint` with `@typescript-eslint` and Prettier – enforce no `any`.

## 13. CI / CD (Week 12)
- Add **GitHub Actions** workflow:
  - `npm ci`, `npm run lint`, `npm test`.
  - Build Expo with `eas build --platform all` (if using EAS).
- Deploy Supabase schema migrations using `supabase db push`.

## 14. Documentation (Continuous)
- Update `README.md` with setup, run, and deployment instructions.
- Generate API docs from TypeScript types (`typedoc`).
- Create a short **user guide** PDF for store owners (Indonesian).

---
### Deliverables Checklist
- [ ] Expo project scaffold (SDK 54) ✅
- [ ] All folder structure & placeholder files ✅
- [ ] TypeScript interfaces for every table ✅
- [ ] SQLite initialization with encrypted DB ✅
- [ ] Supabase client & RLS policies ✅
- [ ] Zustand store slices ✅
- [ ] Implemented screens (Cashier, Payment, Dashboard, Stock, Debt, Cash Flow, Settings) ✅
- [ ] Transaction & sync logic with FIFO queue ✅
- [ ] NTP validation and PIN security ✅
- [ ] Auto‑purge & Google Drive backup ✅
- [ ] Test suite and CI pipeline ✅
- [ ] Full documentation ✅

*Next step*: Run `npm install` in the newly created project directory, then execute the initial Expo build to verify the native modules compile correctly.
