# Come pubblicare G-Fit in Cloud e installarlo su iPhone (Gratuito)

L'app funziona già subito in locale con tutto il tuo protocollo importato dall'Excel. Per averla **sempre online in HTTPS** sul tuo iPhone (con **sync cloud** tra iPhone e PC), bastano 3 passaggi gratuiti:

---

## 1. Crea il database Cloud su Supabase (2 minuti)
1. Vai su [supabase.com](https://supabase.com) e crea un nuovo progetto gratuito.
2. Nel menu laterale apri **SQL Editor → New Query**.
3. Copia tutto il contenuto del file [`supabase/schema.sql`](./supabase/schema.sql), incollalo e premi **Run**.
4. Vai in **Project Settings → API** e copia:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **anon public key** (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
5. *(Opzionale per testare in locale)*: copia `.env.example` in `.env.local` e incolla quei due valori.

---

## 2. Pubblica su Vercel in HTTPS (2 minuti)
1. Carica la cartella `Gim` su un repository GitHub privato (oppure usa `npx vercel` da terminale dentro `Gim`).
2. Su [vercel.com](https://vercel.com) clicca **Add New → Project** e seleziona il repository.
3. Nella sezione **Environment Variables** aggiungi le due chiavi:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Premi **Deploy**. Otterrai un link HTTPS del tipo `https://g-fit-xxx.vercel.app`.

---

## 3. Installa come App nativa sul tuo iPhone
1. Apri il link Vercel su **Safari** sul tuo iPhone.
2. Tocca l'icona **Condividi** (il quadrato con la freccia verso l'alto).
3. Scorri e tocca **Aggiungi alla schermata Home**.
4. Apri l'app dalla nuova icona **G-Fit**, vai nella tab **Progressi → Cloud Sync & iPhone** e fai **Registrati / Accedi**: da quel momento ogni allenamento, modifica scheda, piano dello chef e lista della spesa saranno sincronizzati automaticamente nel cloud.

---

### Aggiornare i dati dall'Excel in futuro
Se modifichi il file Excel principale, ti basta eseguire dentro `Gim`:
```powershell
npm.cmd run import-excel
```
che rigenera `src/data/seed-protocol.json` con le nuove settimane/esercizi.
