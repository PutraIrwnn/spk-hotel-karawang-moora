import type { MooraAuditOutput } from '../../../shared/types.ts';

export type CsvDelimiter = 'comma' | 'semicolon';
export type CsvSection = 'all' | 'ranking' | 'matrix_x' | 'matrix_norm' | 'matrix_weighted';

const DANGEROUS_PREFIX_RE = /^[=+\-@\t\r]/;

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value) : '';
  }
  const str = String(value);
  if (DANGEROUS_PREFIX_RE.test(str)) {
    return `'${str}`;
  }
  return str;
}

function formatCsvRow(cells: ReadonlyArray<string | number | null | undefined>, sep: string): string {
  return cells
    .map((cell) => {
      const safe = sanitizeCsvCell(cell);
      if (safe.includes('"') || safe.includes(sep) || safe.includes('\n') || safe.includes('\r')) {
        return `"${safe.replace(/"/g, '""')}"`;
      }
      return safe;
    })
    .join(sep);
}

function roundNum(val: number, digits = 4): number {
  const factor = 10 ** digits;
  const rounded = Math.round(val * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function buildMooraCsv(
  audit: MooraAuditOutput,
  opts: {
    delimiter: CsvDelimiter;
    section: CsvSection;
    source: string;
    checksum: string;
  },
): string {
  const sep = opts.delimiter === 'semicolon' ? ';' : ',';
  const lines: string[] = [];

  lines.push(formatCsvRow(['SPK Rekomendasi Pemilihan Hotel Kabupaten Karawang - Metode MOORA'], sep));
  lines.push(formatCsvRow(['Sumber Bobot', opts.source, 'Checksum', opts.checksum, 'Waktu Hitung', audit.computedAt], sep));
  lines.push(
    formatCsvRow(
      [
        'Bobot Kriteria (%)',
        ...audit.criteria.map((c) => `${c.code} (${c.attrType}): ${c.weightPct}%`),
      ],
      sep,
    ),
  );
  lines.push(formatCsvRow(['Catatan Presisi', audit.precisionNote], sep));
  lines.push('');

  const byCodeOrder = [...audit.results].sort((a, b) =>
    a.hotel.code.localeCompare(b.hotel.code, 'en', { numeric: true }),
  );

  const include = (target: Exclude<CsvSection, 'all'>): boolean =>
    opts.section === 'all' || opts.section === target;

  if (include('matrix_x')) {
    lines.push(formatCsvRow(['TABEL 1: MATRIKS KEPUTUSAN (X) & PEMBAGI VEKTOR (Dj)'], sep));
    lines.push(
      formatCsvRow(
        ['Kode', 'Nama Hotel', 'Tarif (Rp)', 'Jarak Tol (km)', 'Gerbang Tol', 'Rating', 'Indeks C4', 'Bintang', 'C1', 'C2', 'C3', 'C4', 'C5'],
        sep,
      ),
    );
    for (const r of byCodeOrder) {
      lines.push(
        formatCsvRow(
          [
            r.hotel.code,
            r.hotel.name,
            r.hotel.roomRateIdr,
            r.hotel.tollDistanceKm,
            r.hotel.nearestTollGate,
            r.hotel.reviewRating,
            r.facilityIndex,
            r.hotel.starClass,
            ...r.matrixX,
          ],
          sep,
        ),
      );
    }
    lines.push(
      formatCsvRow(
        ['Pembagi Dj', 'sqrt(sum(x^2))', '', '', '', '', '', '', ...audit.divisors.map((d) => roundNum(d, 6))],
        sep,
      ),
    );
    lines.push('');
  }

  if (include('matrix_norm')) {
    lines.push(formatCsvRow(['TABEL 2: MATRIKS NORMALISASI VEKTOR (X*)'], sep));
    lines.push(formatCsvRow(['Kode', 'Nama Hotel', 'x* C1', 'x* C2', 'x* C3', 'x* C4', 'x* C5'], sep));
    for (const r of byCodeOrder) {
      lines.push(
        formatCsvRow(
          [r.hotel.code, r.hotel.name, ...r.normalizedX.map((v) => roundNum(v, 4))],
          sep,
        ),
      );
    }
    lines.push('');
  }

  if (include('matrix_weighted')) {
    lines.push(formatCsvRow(['TABEL 3: MATRIKS NORMALISASI TERBOBOT (Vij)'], sep));
    lines.push(formatCsvRow(['Kode', 'Nama Hotel', 'v C1', 'v C2', 'v C3', 'v C4', 'v C5'], sep));
    for (const r of byCodeOrder) {
      lines.push(
        formatCsvRow(
          [r.hotel.code, r.hotel.name, ...r.weightedV.map((v) => roundNum(v, 4))],
          sep,
        ),
      );
    }
    lines.push('');
  }

  if (include('ranking')) {
    lines.push(formatCsvRow(['TABEL 4: NILAI OPTIMASI PREFERENSI (Yi) & PERINGKAT'], sep));
    lines.push(
      formatCsvRow(
        ['Peringkat', 'Kode', 'Nama Hotel', 'Alias Artikel', 'S+ (Benefit)', 'S- (Cost)', 'Yi (S+ - S-)', 'Status Seri'],
        sep,
      ),
    );
    for (const r of audit.results) {
      lines.push(
        formatCsvRow(
          [
            r.rank,
            r.hotel.code,
            r.hotel.name,
            r.hotel.paperAlias ?? '-',
            roundNum(r.benefitSum, 4),
            roundNum(r.costSum, 4),
            roundNum(r.yi, 4),
            r.isTie ? 'Seri' : '-',
          ],
          sep,
        ),
      );
    }
  }

  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
