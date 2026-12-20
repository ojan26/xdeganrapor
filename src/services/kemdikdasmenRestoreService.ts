import JSZip from 'jszip';
import { createEmptySnapshot, DEFAULT_MAPEL } from '../data/defaultData';
import { validateImportedSnapshot } from '../db/localDb';
import type {
  CatatanSiswa,
  EkskulItem,
  ERaporDatabaseSnapshot,
  FaseType,
  Kelas,
  MataPelajaran,
  NilaiRapor,
  SekolahInfo,
  SemesterPeriod,
  SemesterType,
  Siswa,
  TujuanPembelajaran,
} from '../types/erapor';

export type KemdikdasmenRestoreMode = 'merge' | 'replace';

export type BackupFormatKind =
  | 'erapor_sql'
  | 'erapor_json'
  | 'xdegan_json'
  | 'pg_custom_binary'
  | 'encrypted_or_proprietary'
  | 'rar_archive'
  | 'unknown';

export interface ParsedTableInfo {
  name: string;
  originalName: string;
  rowCount: number;
  category:
    | 'sekolah'
    | 'semester'
    | 'guru'
    | 'kelas'
    | 'anggota'
    | 'siswa'
    | 'mapel'
    | 'pembelajaran'
    | 'tp'
    | 'nilai'
    | 'deskripsi'
    | 'absensi'
    | 'ekskul'
    | 'catatan'
    | 'kenaikan'
    | 'kokurikuler'
    | 'lainnya';
}

export interface KemdikdasmenParseResult {
  ok: boolean;
  fileName: string;
  format: BackupFormatKind;
  formatLabel: string;
  sourceDetails?: string;
  needsConversion?: boolean;
  conversionTitle?: string;
  conversionMessage?: string;
  conversionCommand?: string;
  error?: string;
  tables: ParsedTableInfo[];
  detectedPeriods: SemesterPeriod[];
  summary: {
    sekolahFound: boolean;
    sekolahNama?: string;
    kelasCount: number;
    siswaCount: number;
    mapelCount: number;
    tpCount: number;
    nilaiCount: number;
    catatanCount: number;
    ekskulCount: number;
  };
  warnings: string[];
  rawSnapshotCandidate?: ERaporDatabaseSnapshot;
  parsedTables?: Map<string, { originalName: string; rows: Record<string, string | null>[] }>;
}

type SqlRow = Record<string, string | null>;
type TableMap = Map<string, { originalName: string; rows: SqlRow[] }>;

const stripSchema = (rawName: string): string => {
  const cleaned = rawName.replace(/["`\[\]]/g, '').trim();
  const parts = cleaned.split('.');
  return (parts[parts.length - 1] || cleaned).toLowerCase();
};

const normalizeText = (v: unknown): string => String(v ?? '').trim();

const normalizeKey = (v: unknown): string =>
  normalizeText(v)
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

const pickValue = (row: SqlRow, keys: string[]): string => {
  for (const key of keys) {
    const val = row[key];
    if (val !== undefined && val !== null && String(val).trim() !== '' && String(val).trim().toLowerCase() !== 'null') {
      return String(val).trim();
    }
  }
  // Fallback case-insensitive match
  const lowerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(row)) {
    if (v !== undefined && v !== null && String(v).trim() !== '' && String(v).trim().toLowerCase() !== 'null') {
      lowerMap.set(k.toLowerCase(), String(v).trim());
    }
  }
  for (const key of keys) {
    const val = lowerMap.get(key.toLowerCase());
    if (val) return val;
  }
  return '';
};

const parseNumberOrNull = (raw: string): number | null => {
  if (!raw) return null;
  const cleaned = raw.replace(',', '.').replace(/[^0-9.\-]/g, '');
  if (!cleaned) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
};

const parseIntSafe = (raw: string, fallback = 0): number => {
  const n = parseNumberOrNull(raw);
  return n === null ? fallback : Math.max(0, Math.round(n));
};

const decodeSemesterId = (raw: string): SemesterPeriod | null => {
  const s = raw.trim();
  if (!s) return null;
  // Standard Dapodik/e-Rapor format: 20251 (2025/2026 Ganjil), 20252 (2025/2026 Genap)
  const m = s.match(/^(\d{4})([12])$/);
  if (m) {
    const y = Number(m[1]);
    return {
      tahunAjaran: `${y}/${y + 1}`,
      semester: m[2] === '1' ? 'Ganjil' : 'Genap',
    };
  }
  const taMatch = s.match(/(\d{4})\s*\/\s*(\d{4})/);
  if (taMatch) {
    const lower = s.toLowerCase();
    const sem: SemesterType =
      lower.includes('genap') || lower.includes('smt 2') || lower.includes('semester 2')
        ? 'Genap'
        : 'Ganjil';
    return {
      tahunAjaran: `${taMatch[1]}/${taMatch[2]}`,
      semester: sem,
    };
  }
  return null;
};

const inferTingkat = (rawTingkat: string, namaKelas: string): number => {
  const num = parseNumberOrNull(rawTingkat);
  if (num !== null && num >= 1 && num <= 6) return Math.round(num);
  // Roman or digit inside kelas name (e.g. "Kelas IV-A", "4A", "VI B")
  const upper = namaKelas.toUpperCase();
  if (/\b(VI|6)[\s\-A-Z0-9]*$/.test(upper) || /KELAS\s*VI\b/.test(upper) || /\b6[A-Z]?\b/.test(upper)) return 6;
  if (/\b(V|5)[\s\-A-Z0-9]*$/.test(upper) || /KELAS\s*V\b/.test(upper) || /\b5[A-Z]?\b/.test(upper)) return 5;
  if (/\b(IV|4)[\s\-A-Z0-9]*$/.test(upper) || /KELAS\s*IV\b/.test(upper) || /\b4[A-Z]?\b/.test(upper)) return 4;
  if (/\b(III|3)[\s\-A-Z0-9]*$/.test(upper) || /KELAS\s*III\b/.test(upper) || /\b3[A-Z]?\b/.test(upper)) return 3;
  if (/\b(II|2)[\s\-A-Z0-9]*$/.test(upper) || /KELAS\s*II\b/.test(upper) || /\b2[A-Z]?\b/.test(upper)) return 2;
  if (/\b(I|1)[\s\-A-Z0-9]*$/.test(upper) || /KELAS\s*I\b/.test(upper) || /\b1[A-Z]?\b/.test(upper)) return 1;
  return 1;
};

const tingkatToFase = (tingkat: number): FaseType => {
  if (tingkat <= 2) return 'A';
  if (tingkat <= 4) return 'B';
  return 'C';
};

const categorizeTable = (tableName: string): ParsedTableInfo['category'] => {
  const n = tableName.toLowerCase();
  if (/(^|_)sekolah$/.test(n) || n.includes('identitas_sekolah') || n.includes('profil_sekolah')) return 'sekolah';
  if (n === 'semester' || n === 'ref_semester' || n.includes('tahun_ajaran')) return 'semester';
  if (n === 'ptk' || n === 'ref_ptk' || n === 'guru' || n === 'm_guru' || n === 'data_guru' || n === 'tabel_ptk' || n === 'users' || n === 'pengguna') return 'guru';
  if (n.includes('anggota_rombel') || n.includes('anggota_rombongan') || n === 'rombel_siswa' || n === 'siswa_kelas' || n === 'kelas_siswa' || n === 'registrasi_peserta_didik') return 'anggota';
  if (n.includes('rombongan_belajar') || n === 'rombel' || n === 'm_kelas' || n === 'kelas' || n === 't_kelas' || n === 'data_kelas') return 'kelas';
  if (n.includes('peserta_didik') || n === 'siswa' || n === 'm_siswa' || n === 't_siswa' || n === 'data_siswa' || n === 'tabel_pd') return 'siswa';
  if (n === 'pembelajaran' || n === 'rombel_mapel' || n === 'mapel_kelas' || n === 'guru_mapel') return 'pembelajaran';
  if (n.includes('tujuan_pembelajaran') || n === 'tp' || n === 'm_tp' || n === 'master_tp') return 'tp';
  if (n.includes('mata_pelajaran') || n === 'mapel' || n === 'm_mapel' || n === 't_mapel' || n === 'matpel') return 'mapel';
  if (n.includes('ekskul') || n.includes('ekstrakurikuler')) return 'ekskul';
  if (n.includes('kokurikuler') || n.includes('nilai_projek') || n.includes('nilai_p5')) return 'kokurikuler';
  if (n.includes('absen') || n.includes('kehadiran') || n.includes('ketidakhadiran')) return 'absensi';
  if (n.includes('kenaikan') || n.includes('keputusan_naik')) return 'kenaikan';
  if (n.includes('catatan_wali') || n.includes('catatan_walikelas') || n === 'catatan' || n === 't_catatan') return 'catatan';
  if (n.includes('deskripsi_mata_pelajaran') || n.includes('deskripsi_nilai') || n.includes('deskripsi_mapel')) return 'deskripsi';
  if (n.includes('nilai_akhir') || n.includes('nilai_rapor') || n.includes('nilai_sumatif') || n === 'nilai' || n === 't_nilai' || n.includes('nilai_semester') || n.includes('nilai_pengetahuan')) return 'nilai';
  return 'lainnya';
};

// ---------------- Binary / Archive Helpers ----------------

const startsWithBytes = (bytes: Uint8Array, sig: number[]): boolean =>
  bytes.length >= sig.length && sig.every((b, i) => bytes[i] === b);

const readAscii = (bytes: Uint8Array, start: number, len: number): string => {
  let out = '';
  for (let i = start; i < start + len && i < bytes.length; i++) {
    if (bytes[i] === 0) break;
    out += String.fromCharCode(bytes[i]);
  }
  return out;
};

const toHexPreview = (bytes: Uint8Array, count = 8): string =>
  Array.from(bytes.slice(0, count))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

const isTarArchive = (bytes: Uint8Array): boolean =>
  bytes.length > 512 && readAscii(bytes, 257, 5) === 'ustar';

const tryDecodeBase64Bytes = (bytes: Uint8Array): Uint8Array | null => {
  // Only test reasonably sized printable ASCII buffers
  if (bytes.length < 32) return null;
  const sampleLen = Math.min(bytes.length, 4096);
  for (let i = 0; i < sampleLen; i++) {
    const c = bytes[i];
    const isB64 =
      (c >= 65 && c <= 90) || // A-Z
      (c >= 97 && c <= 122) || // a-z
      (c >= 48 && c <= 57) || // 0-9
      c === 43 || // +
      c === 47 || // /
      c === 45 || // - (URL-safe)
      c === 95 || // _ (URL-safe)
      c === 61 || // =
      c === 10 || // \n
      c === 13 || // \r
      c === 32; // space
    if (!isB64) return null;
  }
  try {
    let text = new TextDecoder('ascii')
      .decode(bytes)
      .replace(/\s+/g, '')
      .replace(/-/g, '+')
      .replace(/_/g, '/');
    if (text.length < 32) return null;
    // If it already looks like SQL or JSON, don't base64-decode it
    if (/^(COPY|INSERT|CREATE|SET|REPLACE|--|\{|\[)/i.test(text)) return null;
    const pad = text.length % 4;
    if (pad === 1) return null;
    if (pad > 0) text += '='.repeat(4 - pad);
    const bin = atob(text);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      out[i] = bin.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
};

const isMostlyPrintableText = (bytes: Uint8Array): boolean => {
  const sampleLen = Math.min(bytes.length, 4096);
  if (sampleLen === 0) return false;
  let nonPrintable = 0;
  for (let i = 0; i < sampleLen; i++) {
    const c = bytes[i];
    if (c === 0 || (c < 9 && c !== 0) || (c > 13 && c < 32)) {
      nonPrintable++;
    }
  }
  return nonPrintable / sampleLen < 0.05;
};

const gunzipToBytes = async (bytes: Uint8Array): Promise<Uint8Array> => {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Browser ini tidak mendukung ekstraksi .gz otomatis. Ekstrak file .gz terlebih dahulu lalu unggah file .sql/.json di dalamnya.');
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buffer = await new Response(stream).arrayBuffer();
  return new Uint8Array(buffer);
};

const extractTarEntries = (bytes: Uint8Array): Array<{ name: string; data: Uint8Array }> => {
  const entries: Array<{ name: string; data: Uint8Array }> = [];
  let offset = 0;
  while (offset + 512 <= bytes.length) {
    const name = readAscii(bytes, offset, 100).trim();
    if (!name) break;
    const sizeRaw = readAscii(bytes, offset + 124, 12).trim().replace(/\0/g, '');
    const size = parseInt(sizeRaw || '0', 8);
    const typeFlag = String.fromCharCode(bytes[offset + 156] || 48);
    const prefix = readAscii(bytes, offset + 345, 155).trim();
    const fullName = prefix ? `${prefix}/${name}` : name;
    offset += 512;
    if (Number.isFinite(size) && size >= 0 && offset + size <= bytes.length) {
      if (typeFlag === '0' || typeFlag === '\0') {
        entries.push({ name: fullName, data: bytes.subarray(offset, offset + size) });
      }
      offset += Math.ceil(size / 512) * 512;
    } else {
      break;
    }
  }
  return entries;
};

// ---------------- SQL Parser (COPY + INSERT) ----------------

const unescapeCopyField = (raw: string): string | null => {
  if (raw === '\\N') return null;
  let out = '';
  for (let i = 0; i < raw.length; i++) {
    if (raw[i] === '\\' && i + 1 < raw.length) {
      const next = raw[i + 1];
      if (next === 'n') out += '\n';
      else if (next === 'r') out += '\r';
      else if (next === 't') out += '\t';
      else if (next === 'b') out += '\b';
      else if (next === 'f') out += '\f';
      else if (next === 'v') out += '\v';
      else if (next === '\\') out += '\\';
      else out += next;
      i++;
    } else {
      out += raw[i];
    }
  }
  return out;
};

const addRowToTable = (tables: TableMap, rawTableName: string, row: SqlRow) => {
  const key = stripSchema(rawTableName);
  if (!key) return;
  let entry = tables.get(key);
  if (!entry) {
    entry = { originalName: rawTableName.replace(/["`\[\]]/g, '').trim(), rows: [] };
    tables.set(key, entry);
  }
  entry.rows.push(row);
};

const parseTupleValues = (src: string, startIdx: number): { values: Array<string | null>; endIdx: number } | null => {
  if (src[startIdx] !== '(') return null;
  const values: Array<string | null> = [];
  let i = startIdx + 1;
  const len = src.length;

  while (i < len) {
    while (i < len && /\s/.test(src[i])) i++;
    if (src[i] === ')') {
      return { values, endIdx: i };
    }

    if (src[i] === "'") {
      // Single-quoted SQL string (handles '' and \')
      let str = '';
      i++;
      while (i < len) {
        const ch = src[i];
        if (ch === '\\' && i + 1 < len) {
          const next = src[i + 1];
          if (next === 'n') str += '\n';
          else if (next === 'r') str += '\r';
          else if (next === 't') str += '\t';
          else str += next;
          i += 2;
        } else if (ch === "'" && src[i + 1] === "'") {
          str += "'";
          i += 2;
        } else if (ch === "'") {
          i++;
          break;
        } else {
          str += ch;
          i++;
        }
      }
      // Skip optional PostgreSQL type cast like ::character varying
      while (i < len && /\s/.test(src[i])) i++;
      if (src[i] === ':' && src[i + 1] === ':') {
        i += 2;
        while (i < len && /[a-zA-Z0-9_.\[\]"]/.test(src[i])) i++;
      }
      values.push(str);
    } else if (src[i] === '$' && src[i + 1] === '$') {
      // PostgreSQL dollar-quoted string
      const closeIdx = src.indexOf('$$', i + 2);
      if (closeIdx === -1) break;
      values.push(src.slice(i + 2, closeIdx));
      i = closeIdx + 2;
    } else {
      // Unquoted literal (number, NULL, boolean, expression)
      const tokenStart = i;
      let depth = 0;
      while (i < len) {
        const ch = src[i];
        if (ch === '(') depth++;
        else if (ch === ')') {
          if (depth === 0) break;
          depth--;
        } else if (ch === ',' && depth === 0) {
          break;
        }
        i++;
      }
      let token = src.slice(tokenStart, i).trim();
      // Remove trailing PG cast
      token = token.replace(/::[a-zA-Z0-9_.\s\[\]"]+$/, '').trim();
      if (!token || token.toUpperCase() === 'NULL') {
        values.push(null);
      } else {
        values.push(token);
      }
    }

    while (i < len && /\s/.test(src[i])) i++;
    if (src[i] === ',') {
      i++;
    } else if (src[i] === ')') {
      return { values, endIdx: i };
    }
  }
  return null;
};

const parseSqlDumpIntoTables = (sqlText: string, tables: TableMap) => {
  // 0) Collect column order from CREATE TABLE statements as fallback for column-less INSERT/COPY
  const tableColumns = new Map<string, string[]>();
  const createRegex =
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?((?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z0-9_]+)(?:\.(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z0-9_]+))?)\s*\(([\s\S]*?)\)\s*;/gi;
  let createMatch: RegExpExecArray | null;
  while ((createMatch = createRegex.exec(sqlText)) !== null) {
    const cleanTbl = stripSchema(createMatch[1]);
    const body = createMatch[2];
    const cols: string[] = [];
    for (const rawLine of body.split(/\r?\n/)) {
      const line = rawLine.trim().replace(/,$/, '');
      if (
        !line ||
        line.startsWith('--') ||
        /^(CONSTRAINT|PRIMARY\s+KEY|FOREIGN\s+KEY|UNIQUE|CHECK|KEY|INDEX|EXCLUDE)\b/i.test(line)
      ) {
        continue;
      }
      const colMatch = line.match(/^("[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z_][a-zA-Z0-9_]*)\s+/);
      if (colMatch) {
        cols.push(colMatch[1].replace(/["`\[\]]/g, '').trim().toLowerCase());
      }
    }
    if (cols.length > 0) {
      tableColumns.set(cleanTbl, cols);
    }
  }

  // 1) Parse PostgreSQL COPY ... FROM stdin; ... \.
  const lines = sqlText.split(/\r?\n/);
  let copyTable = '';
  let copyCols: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (copyTable) {
      if (line === '\\.' || line.trim() === '\\.') {
        copyTable = '';
        copyCols = [];
        continue;
      }
      const rawFields = line.split('\t');
      const row: SqlRow = {};
      const colCount = copyCols.length > 0 ? copyCols.length : rawFields.length;
      for (let c = 0; c < colCount; c++) {
        const colName = copyCols[c] || `col_${c}`;
        row[colName] = c < rawFields.length ? unescapeCopyField(rawFields[c]) : null;
      }
      addRowToTable(tables, copyTable, row);
      continue;
    }

    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('--')) continue;
    const copyMatch = trimmed.match(
      /^COPY\s+((?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z0-9_]+)(?:\.(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z0-9_]+))?)(?:\s*\(([^)]+)\))?\s+FROM\s+stdin\s*;/i
    );
    if (copyMatch) {
      copyTable = copyMatch[1];
      copyCols = copyMatch[2]
        ? copyMatch[2]
            .split(',')
            .map((col) => col.replace(/["`\[\]]/g, '').trim().toLowerCase())
        : tableColumns.get(stripSchema(copyTable)) ?? [];
    }
  }

  // 2) Parse INSERT [IGNORE | OR REPLACE] INTO / REPLACE INTO ... VALUES (...), (...);
  const insertRegex =
    /(?:INSERT(?:\s+(?:IGNORE|OR\s+REPLACE|OR\s+IGNORE))?\s+INTO|REPLACE\s+INTO)\s+((?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z0-9_]+)(?:\.(?:"[^"]+"|`[^`]+`|\[[^\]]+\]|[a-zA-Z0-9_]+))?)\s*(?:\(([^)]+)\))?\s*VALUES\s*/gi;

  let match: RegExpExecArray | null;
  while ((match = insertRegex.exec(sqlText)) !== null) {
    const rawTable = match[1];
    const cols = match[2]
      ? match[2]
          .split(',')
          .map((c) => c.replace(/["`\[\]]/g, '').trim().toLowerCase())
      : tableColumns.get(stripSchema(rawTable)) ?? null;

    let pos = insertRegex.lastIndex;
    const totalLen = sqlText.length;
    while (pos < totalLen) {
      while (pos < totalLen && /\s/.test(sqlText[pos])) pos++;
      if (sqlText[pos] !== '(') break;
      const tuple = parseTupleValues(sqlText, pos);
      if (!tuple) break;
      const row: SqlRow = {};
      for (let c = 0; c < tuple.values.length; c++) {
        const colName = cols && cols[c] ? cols[c] : `col_${c}`;
        row[colName] = tuple.values[c];
      }
      addRowToTable(tables, rawTable, row);
      pos = tuple.endIdx + 1;
      while (pos < totalLen && /\s/.test(sqlText[pos])) pos++;
      if (sqlText[pos] === ',') {
        pos++;
      } else {
        break;
      }
    }
  }
};

// ---------------- JSON Parser ----------------

const jsonObjectToTables = (obj: Record<string, unknown>, tables: TableMap) => {
  const source =
    obj.tables && typeof obj.tables === 'object' && !Array.isArray(obj.tables)
      ? (obj.tables as Record<string, unknown>)
      : obj;

  for (const [key, value] of Object.entries(source)) {
    const pushRows = (arr: unknown[]) => {
      for (const item of arr) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue;
        const row: SqlRow = {};
        for (const [rk, rv] of Object.entries(item as Record<string, unknown>)) {
          if (rv === null || rv === undefined) row[rk.toLowerCase()] = null;
          else if (typeof rv === 'object') row[rk.toLowerCase()] = JSON.stringify(rv);
          else row[rk.toLowerCase()] = String(rv);
        }
        addRowToTable(tables, key, row);
      }
    };

    if (Array.isArray(value)) {
      pushRows(value);
    } else if (value && typeof value === 'object') {
      const inner = value as Record<string, unknown>;
      if (Array.isArray(inner.rows)) {
        pushRows(inner.rows);
      } else if (Array.isArray(inner.data)) {
        pushRows(inner.data);
      } else {
        // Single object row (e.g. sekolah)
        pushRows([inner]);
      }
    }
  }
};

// ---------------- Preview / Analysis ----------------

const analyzeTables = (
  fileName: string,
  format: BackupFormatKind,
  formatLabel: string,
  tables: TableMap,
  sourceDetails?: string
): KemdikdasmenParseResult => {
  const tableInfos: ParsedTableInfo[] = [];
  const detectedPeriodsMap = new Map<string, SemesterPeriod>();
  const warnings: string[] = [];

  let sekolahFound = false;
  let sekolahNama = '';
  let kelasCount = 0;
  let siswaCount = 0;
  let mapelCount = 0;
  let tpCount = 0;
  let nilaiCount = 0;
  let catatanCount = 0;
  let ekskulCount = 0;

  for (const [name, entry] of tables.entries()) {
    const category = categorizeTable(name);
    tableInfos.push({
      name,
      originalName: entry.originalName,
      rowCount: entry.rows.length,
      category,
    });

    if (category === 'sekolah' && entry.rows.length > 0) {
      sekolahFound = true;
      if (!sekolahNama) {
        sekolahNama = pickValue(entry.rows[0], ['nama', 'nama_sekolah', 'nm_sekolah', 'nm_lemb']);
      }
    }
    if (category === 'kelas') kelasCount += entry.rows.length;
    if (category === 'siswa') siswaCount += entry.rows.length;
    if (category === 'mapel') mapelCount += entry.rows.length;
    if (category === 'tp') tpCount += entry.rows.length;
    if (category === 'nilai') nilaiCount += entry.rows.length;
    if (category === 'catatan' || category === 'absensi' || category === 'kenaikan') catatanCount += entry.rows.length;
    if (category === 'ekskul') ekskulCount += entry.rows.length;

    // Detect semesters
    for (const row of entry.rows.slice(0, 50)) {
      const semRaw = pickValue(row, ['semester_id', 'kode_semester', 'id_semester', 'semester']);
      const taRaw = pickValue(row, ['tahun_ajaran', 'tahun_pelajaran', 'tapel', 'tahun_ajaran_id']);
      let period = decodeSemesterId(semRaw);
      if (!period && taRaw) {
        const cleanTa = taRaw.match(/^\d{4}$/) ? `${taRaw}/${Number(taRaw) + 1}` : taRaw;
        if (/^\d{4}\/\d{4}$/.test(cleanTa)) {
          const semVal: SemesterType = /genap|2/i.test(semRaw) ? 'Genap' : 'Ganjil';
          period = { tahunAjaran: cleanTa, semester: semVal };
        }
      }
      if (period) {
        detectedPeriodsMap.set(`${period.tahunAjaran}__${period.semester}`, period);
      }
    }
  }

  tableInfos.sort((a, b) => {
    const aUseful = a.category === 'lainnya' ? 1 : 0;
    const bUseful = b.category === 'lainnya' ? 1 : 0;
    if (aUseful !== bUseful) return aUseful - bUseful;
    return b.rowCount - a.rowCount;
  });

  if (tableInfos.length === 0) {
    return {
      ok: false,
      fileName,
      format,
      formatLabel,
      sourceDetails,
      error: 'Tidak ditemukan tabel data (COPY/INSERT SQL atau JSON) di dalam file backup ini.',
      tables: [],
      detectedPeriods: [],
      summary: {
        sekolahFound: false,
        kelasCount: 0,
        siswaCount: 0,
        mapelCount: 0,
        tpCount: 0,
        nilaiCount: 0,
        catatanCount: 0,
        ekskulCount: 0,
      },
      warnings,
    };
  }

  if (siswaCount === 0 && kelasCount === 0 && nilaiCount === 0) {
    warnings.push(
      'Tabel standar peserta_didik/rombongan_belajar/nilai tidak terdeteksi langsung. Periksa daftar tabel yang ditemukan sebelum melanjutkan.'
    );
  }
  if (mapelCount === 0) {
    warnings.push('Tabel mata pelajaran tidak ditemukan di backup; mata pelajaran aktif saat ini akan dipertahankan.');
  }

  return {
    ok: true,
    fileName,
    format,
    formatLabel,
    sourceDetails,
    tables: tableInfos,
    detectedPeriods: Array.from(detectedPeriodsMap.values()),
    summary: {
      sekolahFound,
      sekolahNama,
      kelasCount,
      siswaCount,
      mapelCount,
      tpCount,
      nilaiCount,
      catatanCount,
      ekskulCount,
    },
    warnings,
    parsedTables: tables,
  };
};

// ---------------- Main File Parser ----------------

const emptySummary = () => ({
  sekolahFound: false,
  kelasCount: 0,
  siswaCount: 0,
  mapelCount: 0,
  tpCount: 0,
  nilaiCount: 0,
  catatanCount: 0,
  ekskulCount: 0,
});

async function parseKemdikdasmenBytes(
  fileName: string,
  bytes: Uint8Array,
  depth = 0
): Promise<KemdikdasmenParseResult> {
  const lowerName = fileName.toLowerCase();
  const isCustomExt =
    lowerName.endsWith('.xsp') || lowerName.endsWith('.xps') || lowerName.endsWith('.wdp');
  const extTag = lowerName.endsWith('.xsp')
    ? '.xsp'
    : lowerName.endsWith('.xps')
    ? '.xps'
    : lowerName.endsWith('.wdp')
    ? '.wdp'
    : '';

  // 1) Detect PostgreSQL custom binary dump ("PGDMP")
  if (startsWithBytes(bytes, [0x50, 0x47, 0x44, 0x4d, 0x50])) {
    return {
      ok: false,
      fileName,
      format: 'pg_custom_binary',
      formatLabel: `PostgreSQL Custom Binary Dump (${extTag || '.backup'})`,
      needsConversion: true,
      conversionTitle: 'File Backup Berformat Biner PostgreSQL (PGDMP)',
      conversionMessage:
        `File "${fileName}" adalah cadangan biner PostgreSQL yang tidak bisa diekstrak langsung di browser offline. Ubah dulu menjadi file teks .sql dengan 1 perintah di Command Prompt / PowerShell pada PC server e-Rapor, lalu unggah file backup_erapor.sql hasilnya ke sini.`,
      conversionCommand: `pg_restore -f "backup_erapor.sql" "${fileName}"`,
      tables: [],
      detectedPeriods: [],
      summary: emptySummary(),
      warnings: [],
    };
  }

  // 2) Detect Microsoft XPS Document (ZIP with FixedDocumentSequence.fpage / _rels)
  // Note: .xsp is e-Rapor backup, .xps is sometimes typo for .xsp OR actual MS XPS print document
  if (startsWithBytes(bytes, [0x50, 0x4b, 0x03, 0x04]) || lowerName.endsWith('.zip')) {
    try {
      const zip = await JSZip.loadAsync(bytes);
      const allNames = Object.keys(zip.files).map((n) => n.toLowerCase());
      const looksLikeMsXps =
        allNames.some((n) => n.endsWith('fixeddocseq.fdseq') || n.includes('documents/1/pages/')) &&
        !allNames.some((n) => /\.(sql|json|dump|backup)$/.test(n));

      if (looksLikeMsXps) {
        return {
          ok: false,
          fileName,
          format: 'encrypted_or_proprietary',
          formatLabel: 'Dokumen Cetak Microsoft XPS (.xps)',
          needsConversion: true,
          conversionTitle: 'File Ini adalah Dokumen Cetak XPS, Bukan Backup Database',
          conversionMessage:
            'File .xps berisi halaman cetak virtual (seperti PDF), bukan database e-Rapor. Untuk backup e-Rapor Kemendikdasmen, gunakan file berekstensi .xsp (bukan .xps) atau .wdp dari menu Backup & Restore di aplikasi e-Rapor.',
          tables: [],
          detectedPeriods: [],
          summary: emptySummary(),
          warnings: [],
        };
      }

      const entries: Array<{ name: string; data: Uint8Array }> = [];
      for (const [entryName, zipObj] of Object.entries(zip.files)) {
        if (zipObj.dir) continue;
        if (/\.(sql|json|dump|backup|txt|xsp|wdp)$/i.test(entryName)) {
          const data = await zipObj.async('uint8array');
          entries.push({ name: entryName, data });
        }
      }
      if (entries.length === 0) {
        return {
          ok: false,
          fileName,
          format: 'unknown',
          formatLabel: extTag ? `Arsip ZIP dalam ${extTag}` : 'Arsip ZIP (.zip)',
          error: `Tidak ditemukan file .sql, .json, atau .backup di dalam arsip ${extTag || 'ZIP'} tersebut (isi: ${allNames.slice(0, 5).join(', ')}).`,
          tables: [],
          detectedPeriods: [],
          summary: emptySummary(),
          warnings: [],
        };
      }
      return await parseArchiveEntries(
        fileName,
        extTag ? `Arsip ZIP e-Rapor (${extTag})` : 'Arsip ZIP e-Rapor',
        entries
      );
    } catch (err) {
      if (!isCustomExt) {
        return {
          ok: false,
          fileName,
          format: 'unknown',
          formatLabel: 'Arsip ZIP (.zip)',
          error: err instanceof Error ? err.message : 'File ZIP rusak atau terkunci password.',
          tables: [],
          detectedPeriods: [],
          summary: emptySummary(),
          warnings: [],
        };
      }
      // If .xsp/.wdp happened to fail zip parse, continue sniffing other formats
    }
  }

  // 3) Detect RAR archive
  if (startsWithBytes(bytes, [0x52, 0x61, 0x72, 0x21]) || lowerName.endsWith('.rar')) {
    return {
      ok: false,
      fileName,
      format: 'rar_archive',
      formatLabel: 'Arsip RAR (.rar)',
      needsConversion: true,
      conversionTitle: 'File Masih Berbentuk Arsip .rar',
      conversionMessage:
        'Ekstrak terlebih dahulu file .rar menggunakan WinRAR atau 7-Zip di komputer Anda, kemudian unggah file .sql, .json, atau .zip yang ada di dalamnya.',
      tables: [],
      detectedPeriods: [],
      summary: emptySummary(),
      warnings: [],
    };
  }

  // 4) GZIP (.gz / .sql.gz / .tar.gz / .tgz / or gzipped .xsp/.wdp)
  if (startsWithBytes(bytes, [0x1f, 0x8b]) || lowerName.endsWith('.gz') || lowerName.endsWith('.tgz')) {
    let innerBytes: Uint8Array;
    try {
      innerBytes = await gunzipToBytes(bytes);
    } catch (err) {
      return {
        ok: false,
        fileName,
        format: 'unknown',
        formatLabel: extTag ? `Arsip GZIP dalam ${extTag}` : 'Arsip GZIP (.gz)',
        error: err instanceof Error ? err.message : 'Gagal mengekstrak kompresi gzip di dalam file.',
        tables: [],
        detectedPeriods: [],
        summary: emptySummary(),
        warnings: [],
      };
    }
    return await parseKemdikdasmenBytes(
      fileName.replace(/\.(gz|gzip)$/i, ''),
      innerBytes,
      depth + 1
    );
  }

  // 5) Plain TAR archive (.tar or tar-wrapped .xsp/.wdp)
  if (isTarArchive(bytes) || lowerName.endsWith('.tar')) {
    const tarEntries = extractTarEntries(bytes);
    if (tarEntries.length > 0) {
      return await parseArchiveEntries(
        fileName,
        extTag ? `Arsip TAR e-Rapor (${extTag})` : 'Arsip TAR e-Rapor',
        tarEntries
      );
    }
  }

  // 6) Try Base64 decoding (some e-Rapor .xsp/.wdp backups encode SQL/ZIP/JSON as base64)
  if (depth < 2) {
    const decodedB64 = tryDecodeBase64Bytes(bytes);
    if (decodedB64 && decodedB64.length > 16) {
      const innerResult = await parseKemdikdasmenBytes(fileName, decodedB64, depth + 1);
      if (innerResult.ok || innerResult.needsConversion) {
        return {
          ...innerResult,
          sourceDetails: innerResult.sourceDetails
            ? `${innerResult.sourceDetails} (Base64)`
            : 'Dekode Base64 otomatis',
        };
      }
    }
  }

  // 6b) Detect SQLite 3 database header
  if (startsWithBytes(bytes, [0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6f, 0x72, 0x6d, 0x61, 0x74])) {
    return {
      ok: false,
      fileName,
      format: 'encrypted_or_proprietary',
      formatLabel: `Database Biner SQLite (${extTag || '.db'})`,
      needsConversion: true,
      conversionTitle: 'File Backup Berformat Database SQLite',
      conversionMessage:
        `File "${fileName}" adalah database biner SQLite yang belum dapat dibaca langsung. Ekspor dulu ke file teks .sql menggunakan perintah berikut (sqlite3), lalu unggah file backup_erapor.sql hasilnya ke sini.`,
      conversionCommand: `sqlite3 "${fileName}" .dump > backup_erapor.sql`,
      tables: [],
      detectedPeriods: [],
      summary: emptySummary(),
      warnings: [],
    };
  }

  // 6c) Detect OpenSSL salted encrypted header ("Salted__")
  if (startsWithBytes(bytes, [0x53, 0x61, 0x6c, 0x74, 0x65, 0x64, 0x5f, 0x5f])) {
    return {
      ok: false,
      fileName,
      format: 'encrypted_or_proprietary',
      formatLabel: `File Backup Terenkripsi OpenSSL (${extTag || '.enc'})`,
      needsConversion: true,
      conversionTitle: `File ${extTag || 'Backup'} Terenkripsi (OpenSSL Salted)`,
      conversionMessage:
        `File "${fileName}" dienkripsi oleh aplikasi asal (header OpenSSL Salted__) sehingga tidak bisa dibaca langsung tanpa kunci aplikasinya. Ekspor ulang database langsung dari PostgreSQL server e-Rapor ke format .sql menggunakan perintah berikut, lalu unggah file backup_erapor.sql hasilnya.`,
      conversionCommand: `pg_dump -U postgres -h localhost -p 5432 --no-owner --no-acl -f "backup_erapor.sql" nama_database_erapor`,
      tables: [],
      detectedPeriods: [],
      summary: emptySummary(),
      warnings: [],
    };
  }

  // 7) Binary / Encrypted proprietary .xsp / .xps / .wdp check
  if (isCustomExt && !isMostlyPrintableText(bytes)) {
    const hexHead = toHexPreview(bytes, 8);
    return {
      ok: false,
      fileName,
      format: 'encrypted_or_proprietary',
      formatLabel: `File Backup e-Rapor Terenkripsi / Biner (${extTag})`,
      needsConversion: true,
      conversionTitle: `File ${extTag} Berformat Biner / Terenkripsi Khusus`,
      conversionMessage:
        `File "${fileName}" terdeteksi bukan SQL/JSON/ZIP polos (signature hex: ${hexHead}). Aplikasi e-Rapor Kemendikdasmen mengunci/mengenkripsi file ${extTag} dengan kunci internal aplikasinya. Untuk memulihkan datanya ke X-Degan Rapor, ekspor dulu database dari PostgreSQL e-Rapor ke file .sql menggunakan perintah pg_dump di bawah (pada PC server e-Rapor), lalu unggah file backup_erapor.sql hasilnya ke sini.`,
      conversionCommand: `pg_dump -U postgres -h localhost -p 5432 --no-owner --no-acl -f "backup_erapor.sql" nama_database_erapor`,
      tables: [],
      detectedPeriods: [],
      summary: emptySummary(),
      warnings: [],
    };
  }

  // 8) Plain text (.sql / .json / .txt / .dump / text .xsp/.wdp)
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const parsedText = parseDecodedText(
    fileName,
    text,
    depth > 0 ? 'Diekstrak dari arsip terkompresi' : isCustomExt ? `Dibaca dari ${extTag}` : undefined
  );

  // If custom .xsp/.xps/.wdp contains printable encoded/encrypted text without SQL/JSON tables,
  // provide an actionable conversion guide instead of a generic empty-table error.
  if (!parsedText.ok && isCustomExt && !parsedText.needsConversion) {
    const sample = text.trim().slice(0, 64).replace(/[\r\n\t]+/g, ' ');
    const looksEncoded =
      /^[A-Za-z0-9+/=_\-\s]{40,}$/.test(text.trim().slice(0, 512)) ||
      /("iv"\s*:|"ciphertext"\s*:|"value"\s*:|"mac"\s*:)/i.test(text.slice(0, 1024));

    return {
      ...parsedText,
      format: 'encrypted_or_proprietary',
      formatLabel: looksEncoded
        ? `File ${extTag} Terenkripsi / Tersandi`
        : `Format ${extTag} Khusus (Bukan SQL/JSON Polos)`,
      needsConversion: true,
      conversionTitle: looksEncoded
        ? `File ${extTag} Berisi Data Tersandi / Terenkripsi`
        : `Struktur File ${extTag} Tidak Berisi SQL / JSON Terbuka`,
      conversionMessage: looksEncoded
        ? `File "${fileName}" berisi teks tersandi/terenkripsi (contoh awal: "${sample.slice(0, 32)}…") yang dikunci oleh aplikasi asal sehingga tidak dapat diekstrak langsung di browser. Silakan ekspor database langsung dari PostgreSQL server e-Rapor ke file .sql dengan perintah pg_dump di bawah, lalu unggah file backup_erapor.sql hasilnya.`
        : `Tidak ditemukan perintah SQL (COPY/INSERT INTO) maupun objek tabel JSON di dalam "${fileName}" (cuplikan awal: "${sample.slice(0, 40)}…"). Gunakan file dump teks .sql dari menu ekspor PostgreSQL/phpPgAdmin atau perintah pg_dump di PC server e-Rapor:`,
      conversionCommand: `pg_dump -U postgres -h localhost -p 5432 --no-owner --no-acl -f "backup_erapor.sql" nama_database_erapor`,
    };
  }

  return parsedText;
}

export async function parseKemdikdasmenBackupFile(file: File): Promise<KemdikdasmenParseResult> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  return parseKemdikdasmenBytes(file.name, bytes, 0);
}

const parseArchiveEntries = async (
  fileName: string,
  archiveLabel: string,
  entries: Array<{ name: string; data: Uint8Array }>
): Promise<KemdikdasmenParseResult> => {
  const tables: TableMap = new Map();
  let usedSql = false;
  let usedJson = false;
  const processedFiles: string[] = [];

  for (const entry of entries) {
    if (startsWithBytes(entry.data, [0x50, 0x47, 0x44, 0x4d, 0x50])) {
      return {
        ok: false,
        fileName,
        format: 'pg_custom_binary',
        formatLabel: `${archiveLabel} (berisi PostgreSQL binary dump)`,
        needsConversion: true,
        conversionTitle: `Arsip Berisi File Biner PostgreSQL (${entry.name})`,
        conversionMessage:
          'Ekstrak arsip ini terlebih dahulu, lalu konversi file cadangan biner PostgreSQL di dalamnya ke format teks .sql menggunakan perintah berikut di komputer server e-Rapor:',
        conversionCommand: `pg_restore -f "backup_erapor.sql" "${entry.name.split('/').pop() || entry.name}"`,
        tables: [],
        detectedPeriods: [],
        summary: {
          sekolahFound: false,
          kelasCount: 0,
          siswaCount: 0,
          mapelCount: 0,
          tpCount: 0,
          nilaiCount: 0,
          catatanCount: 0,
          ekskulCount: 0,
        },
        warnings: [],
      };
    }

    const txt = new TextDecoder('utf-8', { fatal: false }).decode(entry.data);
    const trimmed = txt.trim();
    if (!trimmed) continue;

    if (entry.name.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        // Native X-Degan Rapor JSON inside zip
        if (parsed && typeof parsed === 'object' && 'sekolah' in parsed && Array.isArray(parsed.kelas) && Array.isArray(parsed.siswa)) {
          const validated = validateImportedSnapshot(parsed);
          return {
            ok: true,
            fileName,
            format: 'xdegan_json',
            formatLabel: `${archiveLabel} · Backup X-Degan Rapor (.json)`,
            sourceDetails: entry.name,
            tables: [],
            detectedPeriods: [{ tahunAjaran: validated.sekolah.tahunAjaran, semester: validated.sekolah.semester }],
            summary: {
              sekolahFound: true,
              sekolahNama: validated.sekolah.namaSekolah,
              kelasCount: validated.kelas.length,
              siswaCount: validated.siswa.length,
              mapelCount: validated.mapel.length,
              tpCount: validated.mapel.reduce((acc, m) => acc + m.tpList.length, 0),
              nilaiCount: validated.nilai.length,
              catatanCount: validated.catatan.length,
              ekskulCount: validated.catatan.reduce((acc, c) => acc + c.ekskul.length, 0),
            },
            warnings: [],
            rawSnapshotCandidate: validated,
          };
        }
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          jsonObjectToTables(parsed as Record<string, unknown>, tables);
          usedJson = true;
          processedFiles.push(entry.name);
          continue;
        }
        if (Array.isArray(parsed)) {
          const tableKey = entry.name.split('/').pop()?.replace(/\.json$/i, '') || 'data';
          jsonObjectToTables({ [tableKey]: parsed }, tables);
          usedJson = true;
          processedFiles.push(entry.name);
          continue;
        }
      } catch {
        // Fall through to SQL parser
      }
    }

    if (/\b(COPY|INSERT\s+INTO)\b/i.test(trimmed)) {
      parseSqlDumpIntoTables(txt, tables);
      usedSql = true;
      processedFiles.push(entry.name);
    }
  }

  const format: BackupFormatKind = usedSql ? 'erapor_sql' : usedJson ? 'erapor_json' : 'unknown';
  const formatLabel = usedSql
    ? `${archiveLabel} (SQL Dump)`
    : usedJson
    ? `${archiveLabel} (JSON Tabel)`
    : archiveLabel;

  return analyzeTables(fileName, format, formatLabel, tables, processedFiles.join(', '));
};

const parseDecodedText = (
  fileName: string,
  rawText: string,
  sourceDetails?: string
): KemdikdasmenParseResult => {
  const trimmed = rawText.trim();
  const tables: TableMap = new Map();

  // Check JSON first
  if (fileName.toLowerCase().endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (
        parsed &&
        typeof parsed === 'object' &&
        !Array.isArray(parsed) &&
        'sekolah' in parsed &&
        Array.isArray((parsed as { kelas?: unknown }).kelas) &&
        Array.isArray((parsed as { siswa?: unknown }).siswa)
      ) {
        const validated = validateImportedSnapshot(parsed);
        return {
          ok: true,
          fileName,
          format: 'xdegan_json',
          formatLabel: 'Backup X-Degan Rapor (.json)',
          sourceDetails,
          tables: [],
          detectedPeriods: [{ tahunAjaran: validated.sekolah.tahunAjaran, semester: validated.sekolah.semester }],
          summary: {
            sekolahFound: true,
            sekolahNama: validated.sekolah.namaSekolah,
            kelasCount: validated.kelas.length,
            siswaCount: validated.siswa.length,
            mapelCount: validated.mapel.length,
            tpCount: validated.mapel.reduce((acc, m) => acc + m.tpList.length, 0),
            nilaiCount: validated.nilai.length,
            catatanCount: validated.catatan.length,
            ekskulCount: validated.catatan.reduce((acc, c) => acc + c.ekskul.length, 0),
          },
          warnings: [],
          rawSnapshotCandidate: validated,
        };
      }
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        jsonObjectToTables(parsed as Record<string, unknown>, tables);
        return analyzeTables(fileName, 'erapor_json', 'Export JSON e-Rapor / Dapodik', tables, sourceDetails);
      }
    } catch {
      // If JSON fails, fall through to SQL parsing
    }
  }

  // Parse SQL dump
  parseSqlDumpIntoTables(rawText, tables);
  return analyzeTables(fileName, 'erapor_sql', 'SQL Dump e-Rapor Kemendikdasmen (.sql)', tables, sourceDetails);
};

// ---------------- Snapshot Builder (Merge / Replace) ----------------

const getRowsByCategory = (tables: TableMap, category: ParsedTableInfo['category']): SqlRow[] => {
  const out: SqlRow[] = [];
  for (const [name, entry] of tables.entries()) {
    if (categorizeTable(name) === category) {
      out.push(...entry.rows);
    }
  }
  return out;
};

export function applyKemdikdasmenRestore(
  current: ERaporDatabaseSnapshot,
  parseResult: KemdikdasmenParseResult,
  mode: KemdikdasmenRestoreMode
): { snapshot: ERaporDatabaseSnapshot; stats: string } {
  // Fast path: native X-Degan Rapor backup JSON
  if (parseResult.format === 'xdegan_json' && parseResult.rawSnapshotCandidate) {
    const incoming = parseResult.rawSnapshotCandidate;
    if (mode === 'replace') {
      return {
        snapshot: {
          ...incoming,
          exportedAt: new Date().toISOString(),
        },
        stats: `${incoming.kelas.length} kelas, ${incoming.siswa.length} siswa, ${incoming.nilai.length} nilai`,
      };
    }

    // Merge mode for native snapshot
    const next = mergeSnapshots(current, incoming);
    return {
      snapshot: next,
      stats: `${incoming.kelas.length} kelas, ${incoming.siswa.length} siswa, ${incoming.nilai.length} nilai digabungkan`,
    };
  }

  const tables = parseResult.parsedTables;
  if (!tables || tables.size === 0) {
    throw new Error('Tidak ada data tabel yang dapat dipulihkan.');
  }

  const base = mode === 'replace' ? createEmptySnapshot() : structuredCloneSafe(current);
  const sekolah: SekolahInfo = { ...base.sekolah };
  if (mode === 'replace' && base.mapel.length === 0) {
    base.mapel = current.mapel.length > 0 ? structuredCloneSafe(current.mapel) : structuredCloneSafe(DEFAULT_MAPEL);
  }

  // 1) Sekolah
  const sekolahRows = getRowsByCategory(tables, 'sekolah');
  if (sekolahRows.length > 0) {
    const s = sekolahRows[0];
    sekolah.namaSekolah = pickValue(s, ['nama', 'nama_sekolah', 'nm_sekolah', 'nm_lemb']) || sekolah.namaSekolah;
    sekolah.npsn = pickValue(s, ['npsn']) || sekolah.npsn;
    sekolah.nss = pickValue(s, ['nss']) || sekolah.nss;
    sekolah.alamat = pickValue(s, ['alamat', 'alamat_jalan', 'alamat_sekolah']) || sekolah.alamat;
    sekolah.kelurahan = pickValue(s, ['desa_kelurahan', 'kelurahan', 'desa']) || sekolah.kelurahan;
    sekolah.kecamatan = pickValue(s, ['kecamatan']) || sekolah.kecamatan;
    sekolah.kabupatenKota = pickValue(s, ['kabupaten_kota', 'kabupaten', 'kota', 'kab_kota']) || sekolah.kabupatenKota;
    sekolah.provinsi = pickValue(s, ['provinsi']) || sekolah.provinsi;
    sekolah.kodePos = pickValue(s, ['kode_pos', 'kodepos']) || sekolah.kodePos;
    sekolah.email = pickValue(s, ['email', 'email_sekolah']) || sekolah.email;
    sekolah.website = pickValue(s, ['website', 'web']) || sekolah.website;
    sekolah.kepalaSekolah = pickValue(s, ['kepala_sekolah', 'nama_kepsek', 'nm_kepsek', 'ks_nama']) || sekolah.kepalaSekolah;
    sekolah.nipKepalaSekolah = pickValue(s, ['nip_kepala_sekolah', 'nip_kepsek', 'ks_nip']) || sekolah.nipKepalaSekolah;
    sekolah.tempatTerbit = pickValue(s, ['tempat_terbit', 'kabupaten_kota', 'kabupaten', 'kota']) || sekolah.tempatTerbit;
    sekolah.tanggalRapor = pickValue(s, ['tanggal_rapor', 'tgl_rapor']) || sekolah.tanggalRapor;
  }

  // 2) Guru / PTK Lookup
  const guruById = new Map<string, { nama: string; nip: string }>();
  for (const row of getRowsByCategory(tables, 'guru')) {
    const id = pickValue(row, ['ptk_id', 'guru_id', 'id_guru', 'id', 'user_id']);
    const nama = pickValue(row, ['nama', 'nama_lengkap', 'nm_ptk', 'nama_guru', 'nm_guru']);
    const nip = pickValue(row, ['nip', 'nuptk']);
    if (id && nama) {
      guruById.set(id, { nama, nip });
    }
  }

  // 3) Semester Periods
  const semesterMap = new Map<string, SemesterPeriod>();
  const registerPeriod = (p: SemesterPeriod) => {
    const ta = p.tahunAjaran.trim();
    if (!ta) return;
    semesterMap.set(`${ta}__${p.semester}`, {
      tahunAjaran: ta,
      semester: p.semester,
      tanggalRapor: p.tanggalRapor,
    });
  };
  for (const existing of base.sekolah.daftarSemester ?? []) registerPeriod(existing);
  for (const p of parseResult.detectedPeriods) registerPeriod(p);
  if (parseResult.detectedPeriods.length > 0 && mode === 'replace') {
    sekolah.tahunAjaran = parseResult.detectedPeriods[0].tahunAjaran;
    sekolah.semester = parseResult.detectedPeriods[0].semester;
  }

  // 4) Kelas / Rombongan Belajar
  const kelasList: Kelas[] = [...base.kelas];
  const kelasIdMap = new Map<string, string>(); // external rombel id -> internal Kelas.id

  const findExistingKelas = (extId: string, nama: string): Kelas | undefined => {
    if (extId) {
      const byExt = kelasList.find((k) => k.dapodikRombelId === extId || k.id === extId);
      if (byExt) return byExt;
    }
    const nKey = normalizeKey(nama);
    if (nKey) {
      return kelasList.find((k) => normalizeKey(k.nama) === nKey);
    }
    return undefined;
  };

  let importedKelasCount = 0;
  for (const row of getRowsByCategory(tables, 'kelas')) {
    const extId = pickValue(row, ['rombongan_belajar_id', 'rombel_id', 'kelas_id', 'id_kelas', 'id']);
    const nama = pickValue(row, ['nama', 'nama_rombel', 'nm_rombel', 'nama_kelas', 'nm_kelas']);
    if (!nama) continue;

    const rawTingkat = pickValue(row, ['tingkat_pendidikan_id', 'tingkat', 'tingkat_kelas']);
    const tingkat = inferTingkat(rawTingkat, nama);
    const ptkId = pickValue(row, ['ptk_id', 'wali_kelas_id', 'id_wali', 'guru_id']);
    const guru = ptkId ? guruById.get(ptkId) : undefined;
    const waliKelas = pickValue(row, ['wali_kelas', 'nama_wali_kelas', 'nm_wali']) || guru?.nama || '';
    const nipWaliKelas = pickValue(row, ['nip_wali_kelas', 'nip_wali']) || guru?.nip || '';

    const existing = findExistingKelas(extId, nama);
    if (existing) {
      if (waliKelas && !existing.waliKelas) existing.waliKelas = waliKelas;
      if (nipWaliKelas && !existing.nipWaliKelas) existing.nipWaliKelas = nipWaliKelas;
      if (extId && !existing.dapodikRombelId) existing.dapodikRombelId = extId;
      if (extId) kelasIdMap.set(extId, existing.id);
      kelasIdMap.set(normalizeKey(nama), existing.id);
    } else {
      const newId = extId ? `kls-er-${normalizeKey(extId).slice(0, 14) || importedKelasCount}` : `kls-er-${Date.now()}-${importedKelasCount}`;
      const finalId = kelasList.some((k) => k.id === newId) ? `${newId}-${importedKelasCount}` : newId;
      kelasList.push({
        id: finalId,
        nama,
        tingkat,
        fase: tingkatToFase(tingkat),
        waliKelas,
        nipWaliKelas,
        dapodikRombelId: extId || undefined,
      });
      if (extId) kelasIdMap.set(extId, finalId);
      kelasIdMap.set(normalizeKey(nama), finalId);
      importedKelasCount++;
    }
  }

  // 5) Anggota Rombel lookup (peserta_didik_id -> rombongan_belajar_id)
  const pdToRombelExtId = new Map<string, string>();
  for (const row of getRowsByCategory(tables, 'anggota')) {
    const pdId = pickValue(row, ['peserta_didik_id', 'siswa_id', 'id_siswa', 'pd_id']);
    const rombelId = pickValue(row, ['rombongan_belajar_id', 'rombel_id', 'kelas_id', 'id_kelas']);
    if (pdId && rombelId) {
      pdToRombelExtId.set(pdId, rombelId);
    }
  }

  // 6) Peserta Didik / Siswa
  const siswaList: Siswa[] = [...base.siswa];
  const siswaIdMap = new Map<string, string>(); // external pd_id / nisn / nis -> internal Siswa.id

  const findExistingSiswa = (extId: string, nisn: string, nis: string, nama: string): Siswa | undefined => {
    if (extId) {
      const byExt = siswaList.find((s) => s.dapodikPesertaDidikId === extId || s.id === extId);
      if (byExt) return byExt;
    }
    if (nisn && nisn.length >= 6) {
      const byNisn = siswaList.find((s) => s.nisn === nisn);
      if (byNisn) return byNisn;
    }
    if (nis) {
      const byNis = siswaList.find((s) => s.nis === nis);
      if (byNis) return byNis;
    }
    const nKey = normalizeKey(nama);
    if (nKey) {
      return siswaList.find((s) => normalizeKey(s.nama) === nKey);
    }
    return undefined;
  };

  let importedSiswaCount = 0;
  for (const row of getRowsByCategory(tables, 'siswa')) {
    const extId = pickValue(row, ['peserta_didik_id', 'siswa_id', 'id_siswa', 'id']);
    const nama = pickValue(row, ['nama', 'nm_pd', 'nama_siswa', 'nama_lengkap']);
    if (!nama) continue;

    const nisn = pickValue(row, ['nisn']);
    const nis = pickValue(row, ['nipd', 'nis', 'no_induk']);
    const jkRaw = pickValue(row, ['jenis_kelamin', 'jk', 'kelamin']).toUpperCase();
    const jenisKelamin: 'L' | 'P' = jkRaw.startsWith('P') || jkRaw === 'W' || jkRaw === 'F' ? 'P' : 'L';
    const extRombel =
      pickValue(row, ['rombongan_belajar_id', 'rombel_id', 'kelas_id', 'id_kelas']) ||
      (extId ? pdToRombelExtId.get(extId) || '' : '');
    const namaKelasRow = pickValue(row, ['nama_rombel', 'nama_kelas', 'kelas']);
    const resolvedKelasId =
      (extRombel && kelasIdMap.get(extRombel)) ||
      (namaKelasRow && kelasIdMap.get(normalizeKey(namaKelasRow))) ||
      kelasList[0]?.id ||
      '';

    const existing = findExistingSiswa(extId, nisn, nis, nama);
    const dataPatch: Partial<Siswa> = {
      kelasId: resolvedKelasId || existing?.kelasId || '',
      nis: nis || existing?.nis || '',
      nisn: nisn || existing?.nisn || '',
      nama,
      jenisKelamin,
      tempatLahir: pickValue(row, ['tempat_lahir', 'tmp_lahir']) || existing?.tempatLahir || '',
      tanggalLahir: pickValue(row, ['tanggal_lahir', 'tgl_lahir']) || existing?.tanggalLahir || '',
      agama: pickValue(row, ['agama', 'agama_id_str']) || existing?.agama || 'Islam',
      alamat: pickValue(row, ['alamat', 'alamat_jalan', 'alamat_siswa']) || existing?.alamat || '',
      namaAyah: pickValue(row, ['nama_ayah', 'nm_ayah', 'ayah']) || existing?.namaAyah || '',
      namaIbu: pickValue(row, ['nama_ibu', 'nama_ibu_kandung', 'nm_ibu', 'ibu']) || existing?.namaIbu || '',
      namaWali: pickValue(row, ['nama_wali', 'nm_wali', 'wali']) || existing?.namaWali,
      anakKe: pickValue(row, ['anak_ke', 'anak_keberapa']) || existing?.anakKe,
      nomorTelepon: pickValue(row, ['nomor_telepon', 'nomor_telepon_seluler', 'no_hp', 'telepon', 'hp']) || existing?.nomorTelepon,
      sekolahAsal: pickValue(row, ['sekolah_asal', 'asal_sekolah']) || existing?.sekolahAsal,
      pekerjaanAyah: pickValue(row, ['pekerjaan_ayah', 'pekerjaan_ayah_id_str']) || existing?.pekerjaanAyah,
      pekerjaanIbu: pickValue(row, ['pekerjaan_ibu', 'pekerjaan_ibu_id_str']) || existing?.pekerjaanIbu,
      pekerjaanWali: pickValue(row, ['pekerjaan_wali', 'pekerjaan_wali_id_str']) || existing?.pekerjaanWali,
      dapodikPesertaDidikId: extId || existing?.dapodikPesertaDidikId,
    };

    if (existing) {
      Object.assign(existing, dataPatch);
      if (extId) siswaIdMap.set(extId, existing.id);
      if (nisn) siswaIdMap.set(`nisn:${nisn}`, existing.id);
      if (nis) siswaIdMap.set(`nis:${nis}`, existing.id);
      siswaIdMap.set(`name:${normalizeKey(nama)}`, existing.id);
    } else {
      const newId = extId
        ? `sis-er-${normalizeKey(extId).slice(0, 14) || importedSiswaCount}`
        : `sis-er-${Date.now()}-${importedSiswaCount}`;
      const finalId = siswaList.some((s) => s.id === newId) ? `${newId}-${importedSiswaCount}` : newId;
      siswaList.push({
        id: finalId,
        kelasId: dataPatch.kelasId || '',
        nis: dataPatch.nis || '',
        nisn: dataPatch.nisn || '',
        nama,
        jenisKelamin,
        tempatLahir: dataPatch.tempatLahir || '',
        tanggalLahir: dataPatch.tanggalLahir || '',
        agama: dataPatch.agama || 'Islam',
        alamat: dataPatch.alamat || '',
        namaAyah: dataPatch.namaAyah || '',
        namaIbu: dataPatch.namaIbu || '',
        namaWali: dataPatch.namaWali,
        anakKe: dataPatch.anakKe,
        nomorTelepon: dataPatch.nomorTelepon,
        sekolahAsal: dataPatch.sekolahAsal,
        pekerjaanAyah: dataPatch.pekerjaanAyah,
        pekerjaanIbu: dataPatch.pekerjaanIbu,
        pekerjaanWali: dataPatch.pekerjaanWali,
        dapodikPesertaDidikId: dataPatch.dapodikPesertaDidikId,
      });
      if (extId) siswaIdMap.set(extId, finalId);
      if (nisn) siswaIdMap.set(`nisn:${nisn}`, finalId);
      if (nis) siswaIdMap.set(`nis:${nis}`, finalId);
      siswaIdMap.set(`name:${normalizeKey(nama)}`, finalId);
      importedSiswaCount++;
    }
  }

  // Ensure existing students are indexed too
  for (const s of siswaList) {
    siswaIdMap.set(s.id, s.id);
    if (s.dapodikPesertaDidikId) siswaIdMap.set(s.dapodikPesertaDidikId, s.id);
    if (s.nisn) siswaIdMap.set(`nisn:${s.nisn}`, s.id);
    if (s.nis) siswaIdMap.set(`nis:${s.nis}`, s.id);
    siswaIdMap.set(`name:${normalizeKey(s.nama)}`, s.id);
  }

  // 7) Mata Pelajaran
  const mapelList: MataPelajaran[] = [...base.mapel];
  const mapelIdMap = new Map<string, string>(); // external mapel_id / nama -> internal MataPelajaran.id

  const findExistingMapel = (extId: string, kode: string, nama: string): MataPelajaran | undefined => {
    if (extId) {
      const byId = mapelList.find((m) => m.id === extId);
      if (byId) return byId;
    }
    const nKode = normalizeKey(kode);
    if (nKode) {
      const byKode = mapelList.find((m) => normalizeKey(m.kode) === nKode);
      if (byKode) return byKode;
    }
    const nNama = normalizeKey(nama);
    if (nNama) {
      return mapelList.find(
        (m) =>
          normalizeKey(m.nama) === nNama ||
          normalizeKey(m.nama).includes(nNama) ||
          nNama.includes(normalizeKey(m.nama))
      );
    }
    return undefined;
  };

  let importedMapelCount = 0;
  for (const row of getRowsByCategory(tables, 'mapel')) {
    const extId = pickValue(row, ['mata_pelajaran_id', 'mapel_id', 'id_mapel', 'id']);
    const nama = pickValue(row, ['nama', 'nama_mata_pelajaran', 'nm_mapel', 'nama_mapel']);
    if (!nama) continue;
    const kode =
      pickValue(row, ['kode', 'kode_mapel', 'singkatan', 'alias']) ||
      nama
        .split(/\s+/)
        .map((w) => w[0] || '')
        .join('')
        .toUpperCase()
        .slice(0, 5);
    const kktp = parseIntSafe(pickValue(row, ['kktp', 'kkm', 'nilai_kktp']), 75);
    const kelompokRaw = pickValue(row, ['kelompok', 'kelompok_mapel', 'jenis']);
    const kelompok: 'Wajib' | 'Muatan Lokal' = /mulok|muatan\s*lokal|daerah/i.test(kelompokRaw)
      ? 'Muatan Lokal'
      : 'Wajib';

    const existing = findExistingMapel(extId, kode, nama);
    if (existing) {
      if (extId) mapelIdMap.set(extId, existing.id);
      mapelIdMap.set(`name:${normalizeKey(nama)}`, existing.id);
      mapelIdMap.set(`kode:${normalizeKey(kode)}`, existing.id);
    } else {
      const newId = `mpl-er-${normalizeKey(kode || extId || String(importedMapelCount)).slice(0, 12) || importedMapelCount}`;
      const finalId = mapelList.some((m) => m.id === newId) ? `${newId}-${importedMapelCount}` : newId;
      mapelList.push({
        id: finalId,
        kode,
        nama,
        kelompok,
        urutan: mapelList.length + 1,
        kktp: kktp >= 50 && kktp <= 100 ? kktp : 75,
        tpList: [],
      });
      if (extId) mapelIdMap.set(extId, finalId);
      mapelIdMap.set(`name:${normalizeKey(nama)}`, finalId);
      mapelIdMap.set(`kode:${normalizeKey(kode)}`, finalId);
      importedMapelCount++;
    }
  }

  for (const m of mapelList) {
    mapelIdMap.set(m.id, m.id);
    mapelIdMap.set(`name:${normalizeKey(m.nama)}`, m.id);
    mapelIdMap.set(`kode:${normalizeKey(m.kode)}`, m.id);
  }

  // Pembelajaran lookup (pembelajaran_id -> internal mapelId)
  const pembelajaranToMapelId = new Map<string, string>();
  for (const row of getRowsByCategory(tables, 'pembelajaran')) {
    const pembId = pickValue(row, ['pembelajaran_id', 'rombel_mapel_id', 'id']);
    const extMapelId = pickValue(row, ['mata_pelajaran_id', 'mapel_id', 'id_mapel']);
    const mapelName = pickValue(row, ['nama_mata_pelajaran', 'nama_mapel', 'nm_mapel', 'nama']);
    const resolvedMapel =
      (extMapelId && mapelIdMap.get(extMapelId)) ||
      (mapelName && mapelIdMap.get(`name:${normalizeKey(mapelName)}`)) ||
      mapelList.find((m) => mapelName && normalizeKey(m.nama).includes(normalizeKey(mapelName)))?.id ||
      '';
    if (pembId && resolvedMapel) {
      pembelajaranToMapelId.set(pembId, resolvedMapel);
    }
  }

  // 8) Tujuan Pembelajaran (TP)
  let importedTpCount = 0;
  for (const row of getRowsByCategory(tables, 'tp')) {
    const extMapelId = pickValue(row, ['mata_pelajaran_id', 'mapel_id', 'id_mapel']);
    const pembId = pickValue(row, ['pembelajaran_id', 'rombel_mapel_id']);
    const mapelName = pickValue(row, ['nama_mata_pelajaran', 'nama_mapel']);
    const resolvedMapelId =
      (extMapelId && mapelIdMap.get(extMapelId)) ||
      (pembId && pembelajaranToMapelId.get(pembId)) ||
      (mapelName && mapelIdMap.get(`name:${normalizeKey(mapelName)}`)) ||
      '';
    const deskripsi = pickValue(row, ['deskripsi', 'deskripsi_tp', 'tujuan_pembelajaran', 'isi_tp', 'kompetensi']);
    if (!resolvedMapelId || !deskripsi) continue;

    const targetMapel = mapelList.find((m) => m.id === resolvedMapelId);
    if (!targetMapel) continue;

    const kode = pickValue(row, ['kode', 'kode_tp']) || `TP.${targetMapel.tpList.length + 1}`;
    const tingkat = inferTingkat(pickValue(row, ['tingkat', 'tingkat_pendidikan_id']), kode);
    const exists = targetMapel.tpList.some(
      (tp) => normalizeKey(tp.deskripsi) === normalizeKey(deskripsi)
    );
    if (!exists) {
      const tp: TujuanPembelajaran = {
        id: pickValue(row, ['id', 'tujuan_pembelajaran_id', 'tp_id']) || `tp-er-${Date.now()}-${importedTpCount}`,
        tingkat,
        kode,
        deskripsi,
      };
      targetMapel.tpList.push(tp);
      importedTpCount++;
    }
  }

  // Helper to resolve period from any row
  const resolveRowPeriod = (row: SqlRow): SemesterPeriod => {
    const semRaw = pickValue(row, ['semester_id', 'kode_semester', 'id_semester', 'semester']);
    const taRaw = pickValue(row, ['tahun_ajaran', 'tahun_pelajaran', 'tapel', 'tahun_ajaran_id']);
    const fromSem = decodeSemesterId(semRaw);
    if (fromSem) {
      registerPeriod(fromSem);
      return fromSem;
    }
    if (taRaw) {
      const cleanTa = taRaw.match(/^\d{4}$/) ? `${taRaw}/${Number(taRaw) + 1}` : taRaw;
      if (/^\d{4}\/\d{4}$/.test(cleanTa)) {
        const sem: SemesterType = /genap|2/i.test(semRaw) ? 'Genap' : 'Ganjil';
        const period = { tahunAjaran: cleanTa, semester: sem };
        registerPeriod(period);
        return period;
      }
    }
    return {
      tahunAjaran: sekolah.tahunAjaran,
      semester: sekolah.semester,
    };
  };

  // Helper to resolve student from any row
  const resolveRowSiswaId = (row: SqlRow): string => {
    const extId = pickValue(row, ['peserta_didik_id', 'siswa_id', 'id_siswa', 'pd_id']);
    const nisn = pickValue(row, ['nisn']);
    const nis = pickValue(row, ['nis', 'nipd']);
    const nama = pickValue(row, ['nama_siswa', 'nama_pd', 'nm_pd']);
    return (
      (extId && siswaIdMap.get(extId)) ||
      (nisn && siswaIdMap.get(`nisn:${nisn}`)) ||
      (nis && siswaIdMap.get(`nis:${nis}`)) ||
      (nama && siswaIdMap.get(`name:${normalizeKey(nama)}`)) ||
      ''
    );
  };

  // Helper to resolve mapel from any row
  const resolveRowMapelId = (row: SqlRow): string => {
    const pembId = pickValue(row, ['pembelajaran_id', 'rombel_mapel_id']);
    const extMapelId = pickValue(row, ['mata_pelajaran_id', 'mapel_id', 'id_mapel']);
    const kode = pickValue(row, ['kode_mapel', 'kode']);
    const nama = pickValue(row, ['nama_mata_pelajaran', 'nama_mapel', 'nm_mapel', 'mapel']);
    return (
      (pembId && pembelajaranToMapelId.get(pembId)) ||
      (extMapelId && mapelIdMap.get(extMapelId)) ||
      (kode && mapelIdMap.get(`kode:${normalizeKey(kode)}`)) ||
      (nama && mapelIdMap.get(`name:${normalizeKey(nama)}`)) ||
      ''
    );
  };

  // 9) Deskripsi mapel lookup (optional separate table in e-Rapor)
  const deskripsiMap = new Map<string, { tercapai: string; perlu: string }>();
  for (const row of getRowsByCategory(tables, 'deskripsi')) {
    const siswaId = resolveRowSiswaId(row);
    const mapelId = resolveRowMapelId(row);
    if (!siswaId || !mapelId) continue;
    const p = resolveRowPeriod(row);
    const key = `${p.tahunAjaran}__${p.semester}__${siswaId}__${mapelId}`;
    const tercapai = pickValue(row, [
      'deskripsi_tercapai',
      'deskripsi_tinggi',
      'capaian_tinggi',
      'deskripsi_pengetahuan',
      'capaian_kompetensi',
      'deskripsi',
    ]);
    const perlu = pickValue(row, [
      'deskripsi_perlu_bimbingan',
      'deskripsi_rendah',
      'capaian_rendah',
      'deskripsi_keterampilan',
    ]);
    deskripsiMap.set(key, { tercapai, perlu });
  }

  // 10) Nilai Akhir / Rapor
  const nilaiMap = new Map<string, NilaiRapor>();
  for (const existing of base.nilai) {
    nilaiMap.set(
      `${existing.tahunAjaran}__${existing.semester}__${existing.siswaId}__${existing.mapelId}`,
      existing
    );
  }

  let importedNilaiCount = 0;
  for (const row of getRowsByCategory(tables, 'nilai')) {
    const siswaId = resolveRowSiswaId(row);
    const mapelId = resolveRowMapelId(row);
    if (!siswaId || !mapelId) continue;

    const p = resolveRowPeriod(row);
    const nilaiKey = `${p.tahunAjaran}__${p.semester}__${siswaId}__${mapelId}`;
    const existing = nilaiMap.get(nilaiKey);
    const deskExtra = deskripsiMap.get(nilaiKey);

    const rawAkhir = parseNumberOrNull(
      pickValue(row, ['nilai_akhir', 'nilai_rapor', 'nilai_angka', 'nilai_pengetahuan', 'nilai', 'na', 'skor'])
    );
    const s1 = parseNumberOrNull(pickValue(row, ['sumatif1', 'sumatif_1', 'uh1', 's1', 'nilai_sumatif_1']));
    const s2 = parseNumberOrNull(pickValue(row, ['sumatif2', 'sumatif_2', 'uh2', 's2', 'nilai_sumatif_2']));
    const s3 = parseNumberOrNull(pickValue(row, ['sumatif3', 'sumatif_3', 'uh3', 's3', 'nilai_sumatif_3']));
    const s4 = parseNumberOrNull(pickValue(row, ['sumatif4', 'sumatif_4', 'uh4', 's4', 'nilai_sumatif_4']));
    const sas = parseNumberOrNull(pickValue(row, ['sas', 'uas', 'pas', 'nilai_sas', 'nilai_uas', 'sumatif_akhir']));

    const parts = [s1, s2, s3, s4, sas].filter((v): v is number => v !== null);
    const nilaiAkhir =
      rawAkhir !== null
        ? Math.max(0, Math.min(100, Math.round(rawAkhir)))
        : parts.length > 0
        ? Math.round(parts.reduce((a, b) => a + b, 0) / parts.length)
        : existing?.nilaiAkhir ?? 0;

    const deskTercapai =
      pickValue(row, [
        'deskripsi_tercapai',
        'deskripsi_tinggi',
        'capaian_tinggi',
        'deskripsi_pengetahuan',
        'capaian_kompetensi',
        'deskripsi',
      ]) ||
      deskExtra?.tercapai ||
      existing?.deskripsiTercapai ||
      '';

    const deskPerlu =
      pickValue(row, [
        'deskripsi_perlu_bimbingan',
        'deskripsi_rendah',
        'capaian_rendah',
        'deskripsi_keterampilan',
      ]) ||
      deskExtra?.perlu ||
      existing?.deskripsiPerluBimbingan ||
      '';

    nilaiMap.set(nilaiKey, {
      id: existing?.id || `${p.tahunAjaran}__${p.semester}__${siswaId}__${mapelId}`,
      siswaId,
      mapelId,
      tahunAjaran: p.tahunAjaran,
      semester: p.semester,
      sumatif1: s1 ?? existing?.sumatif1 ?? null,
      sumatif2: s2 ?? existing?.sumatif2 ?? null,
      sumatif3: s3 ?? existing?.sumatif3 ?? null,
      sumatif4: s4 ?? existing?.sumatif4 ?? null,
      sas: sas ?? existing?.sas ?? null,
      nilaiAkhir,
      manualOverride: rawAkhir !== null && parts.length === 0 ? true : existing?.manualOverride,
      deskripsiTercapai: deskTercapai,
      deskripsiPerluBimbingan: deskPerlu,
      updatedAt: new Date().toISOString(),
    });
    importedNilaiCount++;
  }

  // 11) Catatan, Absensi, Ekskul, Kokurikuler & Kenaikan
  const catatanMap = new Map<string, CatatanSiswa>();
  for (const existing of base.catatan) {
    catatanMap.set(`${existing.tahunAjaran}__${existing.semester}__${existing.siswaId}`, existing);
  }

  const ensureCatatan = (siswaId: string, period: SemesterPeriod): CatatanSiswa => {
    const key = `${period.tahunAjaran}__${period.semester}__${siswaId}`;
    let c = catatanMap.get(key);
    if (!c) {
      c = {
        id: key,
        siswaId,
        tahunAjaran: period.tahunAjaran,
        semester: period.semester,
        sakit: 0,
        izin: 0,
        tanpaKeterangan: 0,
        ekskul: [],
        catatanWaliKelas: '',
        statusNaikKelas: 'Proses Semester',
        updatedAt: new Date().toISOString(),
      };
      catatanMap.set(key, c);
    }
    return c;
  };

  for (const row of getRowsByCategory(tables, 'absensi')) {
    const siswaId = resolveRowSiswaId(row);
    if (!siswaId) continue;
    const c = ensureCatatan(siswaId, resolveRowPeriod(row));
    c.sakit = parseIntSafe(pickValue(row, ['sakit', 'jml_sakit', 'jumlah_sakit']), c.sakit);
    c.izin = parseIntSafe(pickValue(row, ['izin', 'jml_izin', 'jumlah_izin']), c.izin);
    c.tanpaKeterangan = parseIntSafe(
      pickValue(row, ['tanpa_keterangan', 'alpa', 'alpha', 'jml_alpa', 'jumlah_alpa', 'tk']),
      c.tanpaKeterangan
    );
    c.updatedAt = new Date().toISOString();
  }

  let importedEkskulCount = 0;
  for (const row of getRowsByCategory(tables, 'ekskul')) {
    const siswaId = resolveRowSiswaId(row);
    if (!siswaId) continue;
    const nama = pickValue(row, ['nama_ekskul', 'nama_ekstrakurikuler', 'nama', 'kegiatan']);
    if (!nama) continue;
    const predikatRaw = pickValue(row, ['predikat', 'nilai_ekskul', 'nilai']).toLowerCase();
    const predikat: EkskulItem['predikat'] =
      predikatRaw.includes('sangat') || predikatRaw === 'a' || predikatRaw === 'sb'
        ? 'Sangat Baik'
        : predikatRaw.includes('cukup') || predikatRaw === 'c'
        ? 'Cukup'
        : 'Baik';
    const keterangan = pickValue(row, ['keterangan', 'deskripsi', 'catatan']);
    const c = ensureCatatan(siswaId, resolveRowPeriod(row));
    const dup = c.ekskul.find((e) => normalizeKey(e.nama) === normalizeKey(nama));
    if (dup) {
      dup.predikat = predikat;
      if (keterangan) dup.keterangan = keterangan;
    } else {
      c.ekskul.push({
        id: `eks-er-${Date.now()}-${importedEkskulCount}`,
        nama,
        predikat,
        keterangan,
      });
      importedEkskulCount++;
    }
    c.updatedAt = new Date().toISOString();
  }

  for (const row of getRowsByCategory(tables, 'kokurikuler')) {
    const siswaId = resolveRowSiswaId(row);
    if (!siswaId) continue;
    const text = pickValue(row, ['kokurikuler', 'deskripsi', 'catatan_proses', 'keterangan']);
    if (!text) continue;
    const c = ensureCatatan(siswaId, resolveRowPeriod(row));
    c.kokurikuler = text;
    c.updatedAt = new Date().toISOString();
  }

  for (const row of getRowsByCategory(tables, 'catatan')) {
    const siswaId = resolveRowSiswaId(row);
    if (!siswaId) continue;
    const text = pickValue(row, ['catatan_walikelas', 'catatan_wali_kelas', 'catatan_wali', 'catatan', 'isi_catatan', 'keterangan']);
    if (!text) continue;
    const c = ensureCatatan(siswaId, resolveRowPeriod(row));
    c.catatanWaliKelas = text;
    c.updatedAt = new Date().toISOString();
  }

  for (const row of getRowsByCategory(tables, 'kenaikan')) {
    const siswaId = resolveRowSiswaId(row);
    if (!siswaId) continue;
    const statusRaw = pickValue(row, ['status', 'keputusan', 'status_naik', 'keterangan']).toLowerCase();
    const c = ensureCatatan(siswaId, resolveRowPeriod(row));
    if (statusRaw.includes('lulus')) c.statusNaikKelas = 'Lulus';
    else if (statusRaw.includes('tinggal') || statusRaw.includes('tidak naik')) c.statusNaikKelas = 'Tinggal Kelas';
    else if (statusRaw.includes('naik')) c.statusNaikKelas = 'Naik Kelas';
    c.updatedAt = new Date().toISOString();
  }

  // Finalize sekolah.daftarSemester
  sekolah.daftarSemester = Array.from(semesterMap.values());

  const finalSnapshot: ERaporDatabaseSnapshot = {
    version: 1,
    exportedAt: new Date().toISOString(),
    sekolah,
    kelas: kelasList,
    siswa: siswaList,
    mapel: mapelList,
    nilai: Array.from(nilaiMap.values()),
    catatan: Array.from(catatanMap.values()),
    dapodikConfig: base.dapodikConfig,
    dapodikLogs: base.dapodikLogs,
  };

  return {
    snapshot: finalSnapshot,
    stats: `${importedKelasCount || kelasList.length} kelas, ${importedSiswaCount || siswaList.length} siswa, ${importedNilaiCount} nilai, ${importedEkskulCount} ekskul`,
  };
}

const structuredCloneSafe = <T,>(data: T): T => JSON.parse(JSON.stringify(data));

const mergeSnapshots = (
  current: ERaporDatabaseSnapshot,
  incoming: ERaporDatabaseSnapshot
): ERaporDatabaseSnapshot => {
  const next = structuredCloneSafe(current);
  next.sekolah = {
    ...next.sekolah,
    ...Object.fromEntries(
      Object.entries(incoming.sekolah).filter(([, v]) => v !== '' && v !== undefined && v !== null)
    ),
  } as SekolahInfo;

  // Merge semester list
  const semMap = new Map<string, SemesterPeriod>();
  for (const s of [...(current.sekolah.daftarSemester ?? []), ...(incoming.sekolah.daftarSemester ?? []), { tahunAjaran: current.sekolah.tahunAjaran, semester: current.sekolah.semester }, { tahunAjaran: incoming.sekolah.tahunAjaran, semester: incoming.sekolah.semester }]) {
    semMap.set(`${s.tahunAjaran}__${s.semester}`, s);
  }
  next.sekolah.daftarSemester = Array.from(semMap.values());

  // Merge kelas
  const kelasById = new Map(next.kelas.map((k) => [k.id, k]));
  for (const k of incoming.kelas) {
    kelasById.set(k.id, k);
  }
  next.kelas = Array.from(kelasById.values());

  // Merge siswa
  const siswaById = new Map(next.siswa.map((s) => [s.id, s]));
  for (const s of incoming.siswa) {
    siswaById.set(s.id, s);
  }
  next.siswa = Array.from(siswaById.values());

  // Merge mapel
  const mapelById = new Map(next.mapel.map((m) => [m.id, m]));
  for (const m of incoming.mapel) {
    mapelById.set(m.id, m);
  }
  next.mapel = Array.from(mapelById.values());

  // Merge nilai
  const nilaiByKey = new Map(
    next.nilai.map((n) => [`${n.tahunAjaran}__${n.semester}__${n.siswaId}__${n.mapelId}`, n])
  );
  for (const n of incoming.nilai) {
    nilaiByKey.set(`${n.tahunAjaran}__${n.semester}__${n.siswaId}__${n.mapelId}`, n);
  }
  next.nilai = Array.from(nilaiByKey.values());

  // Merge catatan
  const catByKey = new Map(
    next.catatan.map((c) => [`${c.tahunAjaran}__${c.semester}__${c.siswaId}`, c])
  );
  for (const c of incoming.catatan) {
    catByKey.set(`${c.tahunAjaran}__${c.semester}__${c.siswaId}`, c);
  }
  next.catatan = Array.from(catByKey.values());

  next.exportedAt = new Date().toISOString();
  return next;
};
