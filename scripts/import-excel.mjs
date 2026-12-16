import fs from "node:fs";
import path from "node:path";
import XLSX from "xlsx";

const WORKSPACE_ROOT = path.resolve(process.cwd(), "..");
const DEFAULT_XLSX = path.join(
  WORKSPACE_ROOT,
  "Protocollo di Allenamento e Macros - GIANMARIA CRESTANI.xlsx"
);
const xlsxPath = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_XLSX;
const outPath = path.resolve(process.cwd(), "src/data/seed-protocol.json");

if (!fs.existsSync(xlsxPath)) {
  console.error("File Excel non trovato:", xlsxPath);
  process.exit(1);
}

const wb = XLSX.readFile(xlsxPath, { cellFormula: false, cellHTML: false });

function cellVal(sheet, addr) {
  const c = sheet?.[addr];
  return c ? c.v : undefined;
}

function cellRC(sheet, r0, c0) {
  const addr = XLSX.utils.encode_cell({ r: r0, c: c0 });
  const c = sheet?.[addr];
  return c ? c.v : undefined;
}

function cleanStr(v) {
  if (v === undefined || v === null) return "";
  return String(v).replace(/\r\n/g, "\n").trim();
}

function normalizeName(name) {
  return cleanStr(name)
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[–—]/g, "-");
}

function isValidUrl(v) {
  const s = cleanStr(v);
  return s.startsWith("http://") || s.startsWith("https://");
}

// 1. Parse Parco Esercizi
const parcoSheet = wb.Sheets["Parco Esercizi"];
if (!parcoSheet) throw new Error("Foglio 'Parco Esercizi' mancante");

const exercises = [];
const exerciseByNorm = new Map();
const rangeParco = XLSX.utils.decode_range(parcoSheet["!ref"] || "A1:S250");

for (let r = 1; r <= rangeParco.e.r; r++) {
  const name = cleanStr(cellRC(parcoSheet, r, 0));
  if (!name) continue;
  const videoRaw = cleanStr(cellRC(parcoSheet, r, 1));
  const muscleGroup = cleanStr(cellRC(parcoSheet, r, 2)) || "Altro";
  const rmCategory = cleanStr(cellRC(parcoSheet, r, 3)) || undefined;
  const notes = cleanStr(cellRC(parcoSheet, r, 4)) || undefined;

  const id = `ex-${exercises.length + 1}`;
  const ex = {
    id,
    name,
    muscleGroup,
    ...(rmCategory ? { rmCategory } : {}),
    ...(isValidUrl(videoRaw) ? { videoUrl: videoRaw } : {}),
    ...(notes ? { notes } : {}),
  };
  exercises.push(ex);
  exerciseByNorm.set(normalizeName(name), ex);
}

// Parse RPE table in G1:S33 (c=6..18, r=0..32)
const rpeTable = {};
const repCols = [];
for (let c = 7; c <= 18; c++) {
  const repVal = Number(cellRC(parcoSheet, 0, c));
  if (Number.isFinite(repVal) && repVal >= 1 && repVal <= 12) {
    repCols.push({ c, reps: repVal });
  }
}
for (let r = 1; r <= 35; r++) {
  const rpeVal = Number(cellRC(parcoSheet, r, 6));
  if (!Number.isFinite(rpeVal) || rpeVal < 5 || rpeVal > 10) continue;
  const rpeKey = String(rpeVal);
  const mapForRpe = {};
  for (const { c, reps } of repCols) {
    const pct = Number(cellRC(parcoSheet, r, c));
    if (Number.isFinite(pct) && pct > 0 && pct <= 1.05) {
      mapForRpe[String(reps)] = Number(pct.toFixed(4));
    }
  }
  if (Object.keys(mapForRpe).length > 0) {
    rpeTable[rpeKey] = mapForRpe;
  }
}

// 2. Parse Dati Atleta
const atletaSheet = wb.Sheets["Dati Atleta"];
if (!atletaSheet) throw new Error("Foglio 'Dati Atleta' mancante");

const referenceLifts = [];
for (let row1 = 28; row1 <= 33; row1++) {
  const pattern = cleanStr(cellVal(atletaSheet, `C${row1}`));
  const exerciseName = cleanStr(cellVal(atletaSheet, `D${row1}`));
  const loadKg = Number(cellVal(atletaSheet, `E${row1}`));
  const reps = Number(cellVal(atletaSheet, `F${row1}`));
  const rpe = Number(cellVal(atletaSheet, `G${row1}`));
  const e1rm = Number(cellVal(atletaSheet, `H${row1}`));
  if (pattern && exerciseName) {
    referenceLifts.push({
      pattern,
      exerciseName,
      loadKg: Number.isFinite(loadKg) ? loadKg : null,
      reps: Number.isFinite(reps) ? reps : null,
      rpe: Number.isFinite(rpe) ? rpe : null,
      e1rm: Number.isFinite(e1rm) ? e1rm : null,
    });
  }
}

const athlete = {
  name: cleanStr(cellVal(atletaSheet, "D14")) || "Gianmaria Crestani",
  sex: cleanStr(cellVal(atletaSheet, "D16")) || "Maschio",
  heightCm: Number(cellVal(atletaSheet, "D17")) || 190,
  weightKg: Number(cellVal(atletaSheet, "D18")) || 80,
  experience: cleanStr(cellVal(atletaSheet, "D19")) || "Novizio (<4 Anni)",
  weeklySessions: Number(cellVal(atletaSheet, "G19")) || 4,
  goal: cleanStr(cellVal(atletaSheet, "G16")) || "Risultati sostenibili nel lungo periodo",
  equipment: cleanStr(cellVal(atletaSheet, "C40")) || "Sala Pesi Completa",
  referenceLifts,
};

// 3. Parse Alimentazione
const alimSheet = wb.Sheets["Alimentazione"];
if (!alimSheet) throw new Error("Foglio 'Alimentazione' mancante");

const weekdayP = Number(cellVal(alimSheet, "E25")) || 250;
const weekdayC = Number(cellVal(alimSheet, "G25")) || 120;
const weekdayF = Number(cellVal(alimSheet, "I25")) || 170;
const weekendP = Number(cellVal(alimSheet, "E30")) || 250;
const weekendC = Number(cellVal(alimSheet, "G30")) || 120;
const weekendF = Number(cellVal(alimSheet, "I30")) || 160;

const macroProfiles = {
  weekday: {
    id: "weekday",
    label: "Feriale (Lun-Gio)",
    daysPerWeek: Number(cellVal(alimSheet, "B24")) || 4,
    protein: weekdayP,
    carbs: weekdayC,
    fat: weekdayF,
    kcal: weekdayP * 4 + weekdayC * 4 + weekdayF * 9,
    note: cleanStr(cellVal(alimSheet, "K25")),
  },
  weekend: {
    id: "weekend",
    label: "Weekend (Ven-Dom)",
    daysPerWeek: Number(cellVal(alimSheet, "B29")) || 3,
    protein: weekendP,
    carbs: weekendC,
    fat: weekendF,
    kcal: weekendP * 4 + weekendC * 4 + weekendF * 9,
    note: cleanStr(cellVal(alimSheet, "K30")),
  },
};

const supplements = [];
for (let row1 = 6; row1 <= 11; row1++) {
  const active = Number(cellVal(alimSheet, `B${row1}`)) === 1;
  const name = cleanStr(cellVal(alimSheet, `C${row1}`));
  if (name) {
    supplements.push({ id: `sup-${row1}`, name, active });
  }
}

// 4. Parse Protocollo di Allenamento
const protoSheet = wb.Sheets["Protocollo di Allenamento"];
if (!protoSheet) throw new Error("Foglio 'Protocollo di Allenamento' mancante");

const ptRules = [
  cleanStr(cellVal(protoSheet, "G10")),
  cleanStr(cellVal(protoSheet, "G11")),
].filter(Boolean);

const weekLabels = ["1", "2", "3", "4", "5", "6", "7", "8/9"];
const sessionRowSlices = [
  { sessionNumber: 1, startRow1: 15, endRow1: 22 },
  { sessionNumber: 2, startRow1: 38, endRow1: 45 },
  { sessionNumber: 3, startRow1: 61, endRow1: 68 },
  { sessionNumber: 4, startRow1: 84, endRow1: 91 },
];

// Capture Week 1 notes & videos by normalized exercise name as clean fallback
const week1InfoByNorm = new Map();
for (const slice of sessionRowSlices) {
  for (let r1 = slice.startRow1; r1 <= slice.endRow1; r1++) {
    const r0 = r1 - 1;
    const exName = cleanStr(cellRC(protoSheet, r0, 4));
    if (!exName) continue;
    const videoRaw = cleanStr(cellRC(protoSheet, r0, 5));
    const notesRaw = cleanStr(cellRC(protoSheet, r0, 6));
    const key = normalizeName(exName);
    const existing = week1InfoByNorm.get(key) || {};
    week1InfoByNorm.set(key, {
      videoUrl: isValidUrl(videoRaw) ? videoRaw : existing.videoUrl,
      notes:
        notesRaw && !notesRaw.startsWith("Carico Utilizzato")
          ? notesRaw
          : existing.notes,
    });
  }
}

const microcycles = [];
const pairLetters = ["A", "B", "C", "D", "E", "F"];

for (let w = 0; w < 8; w++) {
  const baseCol = w * 44;
  const headerLabel = cleanStr(cellRC(protoSheet, 0, baseCol + 3)) || weekLabels[w];
  const sessions = [];

  for (const slice of sessionRowSlices) {
    const rawExercises = [];
    let pairIdx = -1;

    for (let r1 = slice.startRow1; r1 <= slice.endRow1; r1++) {
      const r0 = r1 - 1;
      const targetMuscle = cleanStr(cellRC(protoSheet, r0, baseCol + 0));
      const rmTag = cleanStr(cellRC(protoSheet, r0, baseCol + 1));
      const jumpOrderRaw = Number(cellRC(protoSheet, r0, baseCol + 3));
      const exerciseName = cleanStr(cellRC(protoSheet, r0, baseCol + 4));
      if (!exerciseName) continue;

      const videoCandidate = cleanStr(cellRC(protoSheet, r0, baseCol + 5));
      const notesCandidate = cleanStr(cellRC(protoSheet, r0, baseCol + 6));
      const setsRaw = Number(cellRC(protoSheet, r0, baseCol + 8));
      const repRange = cleanStr(cellRC(protoSheet, r0, baseCol + 10)) || "8-12";
      const rest = cleanStr(cellRC(protoSheet, r0, baseCol + 11)) || "1,5-3 minuti";
      const targetPctRaw = Number(cellRC(protoSheet, r0, baseCol + 12));
      const targetLoadRaw = Number(cellRC(protoSheet, r0, baseCol + 14));
      const targetRpeRaw = Number(cellRC(protoSheet, r0, baseCol + 15));

      const norm = normalizeName(exerciseName);
      let libEx = exerciseByNorm.get(norm);
      if (!libEx) {
        // Fallback: register exercise into library if slightly named differently
        libEx = {
          id: `ex-${exercises.length + 1}`,
          name: exerciseName,
          muscleGroup: targetMuscle || "Altro",
          ...(rmTag ? { rmCategory: rmTag } : {}),
        };
        exercises.push(libEx);
        exerciseByNorm.set(norm, libEx);
      }

      const w1Info = week1InfoByNorm.get(norm) || {};
      const videoUrl = isValidUrl(videoCandidate)
        ? videoCandidate
        : w1Info.videoUrl || libEx.videoUrl;
      const notes =
        w === 0 && notesCandidate && !notesCandidate.startsWith("Carico Utilizzato")
          ? notesCandidate
          : w1Info.notes || libEx.notes;

      const jumpOrder = jumpOrderRaw === 1 || jumpOrderRaw === 2 ? jumpOrderRaw : 1;
      if (jumpOrder === 1) pairIdx++;
      const jumpSetGroup = pairLetters[Math.max(0, pairIdx)] || "A";

      rawExercises.push({
        id: `w${w + 1}-s${slice.sessionNumber}-e${rawExercises.length + 1}`,
        exerciseId: libEx.id,
        exerciseName,
        targetMuscle: targetMuscle || libEx.muscleGroup,
        ...(rmTag ? { rmTag } : {}),
        jumpSetGroup,
        jumpSetOrder: jumpOrder,
        sets: Number.isFinite(setsRaw) && setsRaw > 0 ? setsRaw : 3,
        repRange,
        rest,
        ...(Number.isFinite(targetPctRaw) && targetPctRaw > 0 ? { targetPct: targetPctRaw } : {}),
        ...(Number.isFinite(targetLoadRaw) && targetLoadRaw > 0 ? { targetLoad: targetLoadRaw } : {}),
        ...(Number.isFinite(targetRpeRaw) && targetRpeRaw > 0 ? { targetRpe: targetRpeRaw } : {}),
        ...(videoUrl ? { videoUrl } : {}),
        ...(notes ? { notes } : {}),
      });
    }

    sessions.push({
      id: `w${w + 1}-s${slice.sessionNumber}`,
      sessionNumber: slice.sessionNumber,
      title: `Sessione ${slice.sessionNumber}`,
      exercises: rawExercises,
    });
  }

  microcycles.push({
    id: `week-${w + 1}`,
    weekNumber: w + 1,
    label: `Settimana ${headerLabel}`,
    shortLabel: `Sett. ${headerLabel}`,
    sessions,
  });
}

const seed = {
  importedAt: new Date().toISOString(),
  sourceFile: path.basename(xlsxPath),
  athlete,
  ptRules,
  macroProfiles,
  supplements,
  rpeTable,
  exercises,
  microcycles,
};

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(seed, null, 2), "utf8");

console.log("=== Excel Import Completato ===");
console.log("Atleta:", athlete.name);
console.log("Esercizi in libreria:", exercises.length);
console.log("Righe tabella RPE:", Object.keys(rpeTable).length);
console.log("Microcicli importati:", microcycles.length);
for (const m of microcycles) {
  const counts = m.sessions.map((s) => `${s.exercises.length}ex`).join(", ");
  console.log(`  ${m.label}: ${m.sessions.length} sessioni (${counts})`);
}
