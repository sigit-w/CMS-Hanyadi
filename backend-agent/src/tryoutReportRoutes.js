import crypto from 'node:crypto';
import { Router } from 'express';
import ExcelJS from 'exceljs';
import { query, withTransaction } from './db.js';
import { ApiError, asyncHandler } from './errors.js';
import { parseId } from './validate.js';
import { authorize, authorizeAny } from './authMiddleware.js';
import { generateTryoutSlug } from './auth.js';
import { formatJakartaDateTime } from './identity.js';
import { createRemedialForParticipant, recommendRemedialQuestions } from './remedial.js';

export const tryoutReportRouter = Router();

const nowMeta = () => ({ ts: new Date().toISOString() });

function escapeLike(value) {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

function optionalText(value, field) {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string') {
    throw new ApiError('VALIDATION_ERROR', `${field} harus berupa string`);
  }
  const text = value.trim();
  if (!text) return null;
  if (text.length > 128) {
    throw new ApiError('VALIDATION_ERROR', `${field} maksimal 128 karakter`);
  }
  return escapeLike(text);
}

function parseLimit(value) {
  if (value === undefined || value === null || value === '') return 100;
  if (typeof value !== 'string' || !/^\d+$/.test(value)) {
    throw new ApiError('VALIDATION_ERROR', 'limit harus bilangan bulat positif');
  }
  const limit = Number(value);
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 200) {
    throw new ApiError('VALIDATION_ERROR', 'limit maksimal 200');
  }
  return limit;
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function slugify(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const REPORT_DAYS = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'];
const REPORT_MONTHS = [
  'JANUARI', 'FEBRUARI', 'MARET', 'APRIL', 'MEI', 'JUNI',
  'JULI', 'AGUSTUS', 'SEPTEMBER', 'OKTOBER', 'NOVEMBER', 'DESEMBER'
];

function reportDate(value, withDay = true) {
  if (!value) return '-';
  const source = /^\d{4}-\d{2}-\d{2}$/.test(String(value))
    ? `${value}T00:00:00+07:00`
    : value;
  const date = value instanceof Date ? value : new Date(source);
  if (Number.isNaN(date.getTime())) return '-';
  const jakarta = new Date(date.getTime() + 7 * 60 * 60 * 1000);
  const text = `${jakarta.getUTCDate()} ${REPORT_MONTHS[jakarta.getUTCMonth()]} ${jakarta.getUTCFullYear()}`;
  return withDay ? `${REPORT_DAYS[jakarta.getUTCDay()]}, ${text}` : text;
}

function reportSide() {
  return { style: 'thin', color: { argb: 'FF000000' } };
}

function reportBorder(sides = ['top', 'right', 'bottom', 'left']) {
  return Object.fromEntries(sides.map((side) => [side, reportSide()]));
}

function reportFont(name, size, bold = false) {
  return { name, size, bold, color: { argb: 'FF000000' } };
}

function reportFill() {
  return { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFF00' } };
}

function styleReportCell(cell, options = {}) {
  if (options.font) cell.font = options.font;
  if (options.fill) cell.fill = options.fill;
  if (options.border) cell.border = options.border;
  if (options.alignment) cell.alignment = options.alignment;
  if (options.numFmt) cell.numFmt = options.numFmt;
}

function styleReportRange(sheet, firstRow, firstColumn, lastRow, lastColumn, options) {
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let column = firstColumn; column <= lastColumn; column += 1) {
      styleReportCell(sheet.getCell(row, column), options);
    }
  }
}

export function buildTryoutReportWorkbook({ titleName, jenjangTitle, reportDateValue, groups, participants }) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Laporan Tryout');
  sheet.properties.defaultRowHeight = 15.75;

  const groupWidths = [
    [3.75, 2.88, 6.38],
    [3.38, 2.88, 6.13],
    [5, 3.63, 6.13]
  ];
  const widths = [5.63, 32.63, 9.5, 26.38, 11.38];
  groups.forEach((_, index) => widths.push(...(groupWidths[index] ?? [4, 3, 6.2])));
  widths.push(6.13, 9.25, 8.25);
  widths.forEach((value, index) => { sheet.getColumn(index + 1).width = value; });

  sheet.getRow(1).height = 34.4;
  const title = sheet.getCell(1, 1);
  title.value = `HASIL TRYOUT ${titleName} JENJANG ${jenjangTitle}`.trim();
  title.font = reportFont('Calibri', 24, true);
  title.alignment = { horizontal: 'left' };

  sheet.getRow(2).height = 26;
  const date = sheet.getCell(2, 1);
  date.value = reportDate(reportDateValue);
  date.font = reportFont('Calibri', 18, true);
  date.alignment = { horizontal: 'left' };

  const fixedHeaders = [
    { label: 'NO', alignment: 'center' },
    { label: 'NAMA SISWA', alignment: 'center' },
    { label: 'USER', alignment: 'center' },
    { label: 'ASAL SEKOLAH', alignment: 'left' },
    { label: 'WAKTU', alignment: 'left', waktu: true }
  ];
  fixedHeaders.forEach((header, index) => {
    const column = index + 1;
    const options = {
      font: reportFont(header.waktu ? 'Arial' : 'Calibri', header.waktu ? 11 : 11, true),
      fill: reportFill(),
      alignment: { horizontal: header.alignment, vertical: 'middle' }
    };
    styleReportCell(sheet.getCell(6, column), { ...options, border: reportBorder(['top', 'right', 'left']) });
    styleReportCell(sheet.getCell(7, column), { ...options, border: reportBorder(['right', 'left']) });
    sheet.mergeCells(6, column, 7, column);
    sheet.getCell(6, column).value = header.label;
  });

  let column = 6;
  for (const group of groups) {
    styleReportRange(sheet, 6, column, 6, column + 2, {
      font: reportFont('Calibri', 11, true),
      fill: reportFill(),
      border: reportBorder(),
      alignment: { horizontal: 'center', vertical: 'middle' }
    });
    sheet.mergeCells(6, column, 6, column + 2);
    sheet.getCell(6, column).value = group.name;
    ['B', 'S', 'NILAI'].forEach((label, offset) => {
      const cell = sheet.getCell(7, column + offset);
      cell.value = label;
      styleReportCell(cell, {
        font: reportFont('Calibri', 11, true),
        fill: reportFill(),
        border: reportBorder(),
        alignment: { horizontal: 'center', vertical: 'middle' }
      });
    });
    group.startColumn = column;
    group.scoreColumn = column + 2;
    column += 3;
  }

  [
    { label: 'TOTAL', alignment: 'center' },
    { label: 'RATA-RATA', alignment: 'center' },
    { label: 'RANKING', alignment: 'left' }
  ].forEach((header) => {
    const options = {
      font: reportFont('Calibri', 11, true),
      fill: reportFill(),
      alignment: { horizontal: header.alignment, vertical: 'middle' }
    };
    styleReportCell(sheet.getCell(6, column), { ...options, border: reportBorder(['top', 'right', 'left']) });
    styleReportCell(sheet.getCell(7, column), { ...options, border: reportBorder(['right', 'left']) });
    sheet.mergeCells(6, column, 7, column);
    sheet.getCell(6, column).value = header.label;
    column += 1;
  });

  const dataFont = () => reportFont('Arial', 10);
  const dataAlignment = (horizontal) => (horizontal ? { horizontal } : undefined);
  participants.forEach((entry, index) => {
    const row = sheet.getRow(8 + index);
    const put = (targetColumn, value, options = {}) => {
      const cell = row.getCell(targetColumn);
      cell.value = value;
      styleReportCell(cell, {
        font: dataFont(),
        border: reportBorder(),
        alignment: dataAlignment(options.alignment),
        numFmt: options.numFmt
      });
      return cell;
    };
    put(1, index + 1, { alignment: 'center' });
    put(2, entry.nama);
    put(3, entry.user, { alignment: 'center' });
    put(4, entry.sekolah, { alignment: 'left' });
    put(5, entry.waktu, { alignment: 'left', numFmt: 'h:mm:ss AM/PM' });
    for (const group of groups) {
      const aggregate = entry.mapels.get(group.key) ?? { correct: 0, wrong: 0, total: 0 };
      put(group.startColumn, aggregate.correct, { alignment: 'right' });
      put(group.startColumn + 1, aggregate.wrong, { alignment: 'right' });
      put(group.scoreColumn, entry.scores.get(group.key) ?? 0, {
        alignment: 'center',
        numFmt: '#,##0.00'
      });
    }
    put(5 + groups.length * 3 + 1, entry.total, { numFmt: '#,##0.00' });
    put(5 + groups.length * 3 + 2, entry.average, { alignment: 'center', numFmt: '#,##0.00' });
    put(5 + groups.length * 3 + 3, index + 1, { alignment: 'center' });
  });

  const notes = [
    'KETERANGAN :',
    '1. Nilai di atas adalah nilai MURNI HASIL TRYOUT | 2. B = Jumlah benar, S = jumlah salah | 3. Nilai diurutkan berdasar :',
    '- Jumlah nilai',
    '- Waktu',
    ...groups.map((group) => `- Nilai ${group.name}`)
  ];
  const notesStart = 8 + participants.length + 1;
  notes.forEach((text, index) => {
    const cell = sheet.getCell(notesStart + index, 1);
    cell.value = text;
    cell.font = reportFont('Calibri', 11);
  });

  for (const group of groups) {
    const label = group.name.startsWith('INDONESIA')
      ? 'INDO'
      : group.name.startsWith('MATEMATIKA') ? 'MAT' : group.name;
    styleReportRange(sheet, notesStart + 3, group.startColumn, notesStart + 3, group.scoreColumn, {
      font: reportFont('Arial', 10, true),
      fill: reportFill(),
      border: reportBorder(),
      alignment: { horizontal: 'center', vertical: 'middle' }
    });
    sheet.mergeCells(notesStart + 3, group.startColumn, notesStart + 3, group.scoreColumn);
    sheet.getCell(notesStart + 3, group.startColumn).value = label;
  }

  ['MAKSIMAL', 'MINIMAL', 'RATA-RATA'].forEach((label, index) => {
    const row = notesStart + index;
    const labelCell = sheet.getCell(row, 5);
    labelCell.value = label;
    styleReportCell(labelCell, {
      font: reportFont('Arial', 10, true),
      fill: reportFill(),
      border: reportBorder(),
      alignment: { horizontal: 'center', vertical: 'middle' }
    });
    for (const group of groups) {
      const values = participants.map((entry) => entry.scores.get(group.key) ?? 0);
      let value = 0;
      if (values.length) {
        if (index === 0) value = Math.max(...values);
        else if (index === 1) value = Math.min(...values);
        else value = round2(values.reduce((sum, item) => sum + item, 0) / values.length);
      }
      styleReportRange(sheet, row, group.startColumn, row, group.scoreColumn, {
        font: dataFont(),
        border: reportBorder(),
        alignment: { horizontal: 'center', vertical: 'middle' }
      });
      sheet.mergeCells(row, group.startColumn, row, group.scoreColumn);
      const cell = sheet.getCell(row, group.startColumn);
      cell.value = value;
      cell.numFmt = '#,##0.00';
    }
  });

  const footerStart = 5 + groups.length + 2;
  const footerEnd = 5 + groups.length * 3 + 1;
  sheet.mergeCells(notesStart + 5, footerStart, notesStart + 5, footerEnd);
  const footer = sheet.getCell(notesStart + 5, footerStart);
  const footerDate = reportDate(reportDateValue, false)
    .toLowerCase()
    .replace(/\b([a-z])/g, (character) => character.toUpperCase());
  footer.value = footerDate;
  footer.font = reportFont('Calibri', 11);
  footer.alignment = { horizontal: 'center' };

  return workbook;
}

function userLabel(row) {
  if (row.username && String(row.username).trim()) return String(row.username).trim();
  if (row.email && String(row.email).trim()) return String(row.email).trim();
  if (row.jenis === 'umum' || row.prospek) return `UMUM-${row.id}`;
  return String(row.id);
}

function optionalJenjangId(value) {
  return value === undefined || value === null || value === '' ? null : parseId(value, 'jenjang_id');
}

function requireSessionName(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 128) {
    throw new ApiError('VALIDATION_ERROR', 'nama sesi wajib diisi maksimal 128 karakter');
  }
  return value.trim();
}

function requireSessionDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) {
    throw new ApiError('VALIDATION_ERROR', 'session_date harus berformat YYYY-MM-DD');
  }
  return value;
}

function legacyRange(sessionDate) {
  return {
    startAt: new Date(`${sessionDate}T00:00:00+07:00`).toISOString(),
    endAt: new Date(`${sessionDate}T23:59:00+07:00`).toISOString()
  };
}

tryoutReportRouter.get('/tryout-sessions', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const search = optionalText(req.query.search, 'search');
  const limit = parseLimit(req.query.limit);
  const jenjangId = optionalJenjangId(req.query.jenjang_id);
  const { rows } = await query(
    `SELECT DISTINCT s.id, s.name, s.slug, s.session_date, s.is_active,
            coalesce(sc.submission_count, 0)::int AS submission_count,
            e.id AS event_id, e.name AS event_name,
            m.code AS mapel_code, m.name AS mapel_name
     FROM tryout_sessions s
     LEFT JOIN tryout_events e ON e.id = s.event_id
     LEFT JOIN tryout_session_mapels tsm ON tsm.session_id = s.id
     LEFT JOIN mapels m ON m.id = coalesce(tsm.mapel_id, s.mapel_id)
     LEFT JOIN (
       SELECT session_id, count(*)::int AS submission_count
       FROM tryout_submissions
       GROUP BY session_id
     ) sc ON sc.session_id = s.id
     WHERE ($1::text IS NULL OR coalesce(e.name, s.name) ILIKE ('%' || $1 || '%'))
       AND ($3::bigint IS NULL OR EXISTS (
         SELECT 1 FROM tryout_session_participants sp
         JOIN tryout_participants p ON p.id = sp.participant_id
         WHERE sp.session_id = s.id AND p.jenjang_id = $3
       ))
     ORDER BY e.name, s.id
     LIMIT $2`,
    [search, limit, jenjangId]
  );
  res.json({ ok: true, data: { sessions: rows }, meta: nowMeta() });
}));

tryoutReportRouter.post('/tryout-sessions', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const name = requireSessionName(req.body?.name);
  const sessionDate = requireSessionDate(req.body?.session_date);
  const eventId = parseId(req.body?.event_id ?? req.body?.eventId, 'event_id');
  const activate = Boolean(req.body?.is_active);

  const range = legacyRange(sessionDate);
  const session = await withTransaction(async (client) => {
    const event = await client.query('SELECT id FROM tryout_events WHERE id = $1', [eventId]);
    if (!event.rows[0]) throw new ApiError('NOT_FOUND', 'Tryout induk tidak ditemukan', 404);
    // Beberapa sesi boleh aktif bersamaan; sesi lain tidak dinonaktifkan.
    const inserted = await client.query(
      `INSERT INTO tryout_sessions (name, slug, session_date, start_at, end_at, is_active, event_id)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, slug, session_date, start_at, end_at, is_active, event_id, created_at`,
      [name, `tmp-${crypto.randomBytes(12).toString('hex')}`, sessionDate, range.startAt, range.endAt, activate, eventId]
    );
    const session = inserted.rows[0];
    const slug = generateTryoutSlug(name, session.id);
    const updated = await client.query(
      `UPDATE tryout_sessions SET slug = $2 WHERE id = $1
       RETURNING id, name, slug, session_date, start_at, end_at, is_active, event_id, created_at`,
      [session.id, slug]
    );
    return updated.rows[0];
  });

  res.status(201).json({ ok: true, data: { session }, meta: nowMeta() });
}));

tryoutReportRouter.patch('/tryout-sessions/:id/activate', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  const session = await withTransaction(async (client) => {
    const found = await client.query('SELECT id FROM tryout_sessions WHERE id = $1', [id]);
    if (!found.rows[0]) throw new ApiError('NOT_FOUND', 'Sesi tryout tidak ditemukan', 404);
    // Beberapa sesi boleh aktif bersamaan; sesi lain tidak dinonaktifkan.
    const { rows } = await client.query(
      `UPDATE tryout_sessions SET is_active = true WHERE id = $1
       RETURNING id, name, session_date, is_active`,
      [id]
    );
    return rows[0];
  });
  res.json({ ok: true, data: { session }, meta: nowMeta() });
}));

tryoutReportRouter.get('/reports/tryout/export.xlsx', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const sessionId = req.query.session_id ? parseId(req.query.session_id, 'session_id') : null;
  const tryoutName = optionalText(req.query.tryout_name, 'tryout_name');
  const jenjangId = optionalJenjangId(req.query.jenjang_id);

  const { rows: sessions } = await query(
    `SELECT s.id AS session_id, s.name AS session_name, s.slug AS session_slug, s.session_date,
            e.id AS event_id, e.name AS event_name, e.slug AS event_slug, e.starts_at AS event_starts_at,
            m.id AS mapel_id, m.code AS mapel_code, m.name AS mapel_name
     FROM tryout_sessions s
     LEFT JOIN tryout_events e ON e.id = s.event_id
     LEFT JOIN tryout_session_mapels tsm ON tsm.session_id = s.id
     LEFT JOIN mapels m ON m.id = coalesce(tsm.mapel_id, s.mapel_id)
      WHERE ($1::bigint IS NULL OR s.id = $1)
        AND ($2::text IS NULL OR coalesce(e.name, s.name) ILIKE ('%' || $2 || '%'))
        AND ($3::bigint IS NULL OR EXISTS (
          SELECT 1 FROM tryout_session_participants sp
          JOIN tryout_participants p ON p.id = sp.participant_id
          WHERE sp.session_id = s.id AND p.jenjang_id = $3
        ))
      ORDER BY e.name, s.id`,
     [sessionId, tryoutName, jenjangId]
   );

  const sessionIds = [...new Set(sessions.map((row) => Number(row.session_id)))];
  const groups = [];
  const sessionGroupKeys = new Map();
  for (const session of sessions) {
    const id = Number(session.session_id);
    const key = session.mapel_id === null || session.mapel_id === undefined
      ? 'none'
      : String(session.mapel_id);
    if (!sessionGroupKeys.has(id)) sessionGroupKeys.set(id, []);
    const keys = sessionGroupKeys.get(id);
    if (!keys.includes(key)) {
      keys.push(key);
      groups.push({
        key,
        name: String(session.mapel_name || session.mapel_code || '-').toUpperCase(),
        code: session.mapel_code ?? '-'
      });
    }
  }

  const first = sessions[0] ?? null;
  const eventNames = [];
  for (const session of sessions) {
    const name = String(session.event_name || session.session_name || '').trim();
    if (!name || eventNames.includes(name)) continue;
    eventNames.push(name);
  }
  const titleName = eventNames.map((name) => name.toUpperCase()).join(' / ');
  const entries = new Map();
  const jenjangLabels = [];

  if (sessionIds.length) {
    const { rows: roster } = await query(
      `SELECT sp.session_id, p.id AS participant_id, p.nama, p.jenis, p.prospek,
              p.email, p.sekolah, p.username, p.jenjang_kode, p.jenjang_nama
       FROM tryout_session_participants sp
       JOIN tryout_participants p ON p.id = sp.participant_id
       WHERE sp.session_id = ANY($1::bigint[])
         AND ($2::bigint IS NULL OR p.jenjang_id = $2)
       ORDER BY sp.session_id, p.id`,
      [sessionIds, jenjangId]
    );

    for (const row of roster) {
      const jenjang = String(row.jenjang_nama || row.jenjang_kode || '').trim();
      if (jenjang && !jenjangLabels.includes(jenjang)) jenjangLabels.push(jenjang);
      const id = Number(row.participant_id);
      if (!entries.has(id)) {
        entries.set(id, {
          id,
          nama: row.nama ?? '',
          user: userLabel({ ...row, id }),
          sekolah: row.sekolah ?? '',
          waktu: null,
          jenjang: row.jenjang_kode || row.jenjang_nama || '-',
          mapels: new Map(),
          scores: new Map(),
          total: 0,
          average: 0
        });
      }
      const entry = entries.get(id);
      for (const key of sessionGroupKeys.get(Number(row.session_id)) ?? []) {
        if (!entry.mapels.has(key)) entry.mapels.set(key, { correct: 0, wrong: 0, total: 0 });
      }
    }

    const participantIds = [...entries.keys()];
    if (participantIds.length) {
      const { rows: stats } = await query(
        `SELECT ts.participant_id, q.mapel_id,
                count(*) FILTER (WHERE ts.grading_status <> 'pending')::int AS total,
                count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)::int AS correct,
                count(*) FILTER (WHERE ts.grading_status <> 'pending' AND NOT ts.is_correct)::int AS wrong
         FROM tryout_submissions ts
         JOIN questions q ON q.id = ts.question_id
         WHERE ts.session_id = ANY($1::bigint[])
           AND ts.participant_id = ANY($2::bigint[])
         GROUP BY ts.participant_id, q.mapel_id`,
        [sessionIds, participantIds]
      );
      for (const row of stats) {
        const entry = entries.get(Number(row.participant_id));
        const key = row.mapel_id === null || row.mapel_id === undefined
          ? 'none'
          : String(row.mapel_id);
        const aggregate = entry?.mapels.get(key);
        if (!aggregate) continue;
        aggregate.correct += Number(row.correct ?? 0);
        aggregate.wrong += Number(row.wrong ?? 0);
        aggregate.total += Number(row.total ?? 0);
      }

      const { rows: attempts } = await query(
        `SELECT participant_id, max(submitted_at) AS submitted_at
         FROM tryout_attempts
         WHERE submitted_at IS NOT NULL
           AND session_id = ANY($1::bigint[])
           AND participant_id = ANY($2::bigint[])
         GROUP BY participant_id`,
        [sessionIds, participantIds]
      );
      for (const row of attempts) {
        const entry = entries.get(Number(row.participant_id));
        if (entry) entry.waktu = row.submitted_at ? formatJakartaDateTime(row.submitted_at) : null;
      }
    }
  }

  for (const entry of entries.values()) {
    for (const group of groups) {
      const aggregate = entry.mapels.get(group.key) ?? { correct: 0, wrong: 0, total: 0 };
      entry.scores.set(
        group.key,
        aggregate.total > 0 ? round2((100 * aggregate.correct) / aggregate.total) : 0
      );
    }
    entry.total = round2([...entry.scores.values()].reduce((sum, score) => sum + score, 0));
    entry.average = groups.length ? round2(entry.total / groups.length) : 0;
  }

  const participants = [...entries.values()].sort((a, b) => {
    if (a.total !== b.total) return b.total - a.total;
    for (const group of groups) {
      const left = a.scores.get(group.key) ?? 0;
      const right = b.scores.get(group.key) ?? 0;
      if (left !== right) return right - left;
    }
    if (a.waktu !== b.waktu) {
      if (!a.waktu) return 1;
      if (!b.waktu) return -1;
      return new Date(a.waktu) - new Date(b.waktu);
    }
    return String(a.nama).localeCompare(String(b.nama), 'id-ID');
  });

  const jenjangTitle = jenjangLabels.length
    ? jenjangLabels.map((label) => label.toUpperCase()).join(' / ')
    : '-';
  const reportDateValue = first?.session_date || first?.event_starts_at || null;
  const workbook = buildTryoutReportWorkbook({
    titleName,
    jenjangTitle,
    reportDateValue,
    groups,
    participants
  });

  const eventSlugs = [];
  for (const session of sessions) {
    const slug = slugify(session.event_slug || session.event_name
      || session.session_slug || session.session_name);
    if (slug && !eventSlugs.includes(slug)) eventSlugs.push(slug);
  }
  const sessionSlug = slugify(first?.session_slug || first?.session_name);
  let fileName = 'laporan-tryout-semua.xlsx';
  if ((sessionId || tryoutName) && eventSlugs.length) {
    const suffix = sessionId && sessionSlug ? sessionSlug : 'semua-sesi';
    fileName = `laporan-tryout-${eventSlugs.join('-')}-${suffix}`
      .slice(0, 140)
      .replace(/-+$/, '') + '.xlsx';
  }

  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  await workbook.xlsx.write(res);
  res.end();
}));

tryoutReportRouter.get('/reports/tryout', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const sessionId = req.query.session_id ? parseId(req.query.session_id, 'session_id') : null;
  const jenjangId = optionalJenjangId(req.query.jenjang_id);
  const participantId = req.query.participant_id ? parseId(req.query.participant_id, 'participant_id') : null;
  const sessionsQuery = `
    SELECT s.id, s.name, s.session_date, s.is_active, count(ts.id)::int AS submission_count
    FROM tryout_sessions s
    LEFT JOIN tryout_submissions ts ON ts.session_id = s.id
    GROUP BY s.id
    HAVING ($1::bigint IS NULL OR EXISTS (
      SELECT 1 FROM tryout_session_participants sp
      JOIN tryout_participants p ON p.id = sp.participant_id
      WHERE sp.session_id = s.id AND p.jenjang_id = $1
    ))
    ORDER BY s.session_date DESC, s.id DESC
  `;
  const summaryQuery = `
    SELECT ts.session_id, s.name AS session_name, s.session_date,
           coalesce(tp.id, u.id) AS user_id,
           coalesce(tp.nama, nullif(u.display_name, ''), u.username) AS participant,
           tp.kelas, tp.sekolah,
            m.id AS mapel_id, m.name AS mapel,
           count(*) FILTER (WHERE ts.grading_status <> 'pending')::int AS total,
           count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)::int AS correct,
           count(*) FILTER (WHERE ts.grading_status <> 'pending' AND NOT ts.is_correct)::int AS wrong,
           count(*) FILTER (WHERE ts.grading_status = 'pending')::int AS pending,
           round(100.0 * count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)
                 / nullif(count(*) FILTER (WHERE ts.grading_status <> 'pending'), 0), 1) AS score
    FROM tryout_submissions ts
    JOIN tryout_sessions s ON s.id = ts.session_id
    LEFT JOIN tryout_participants tp ON tp.id = ts.participant_id
    LEFT JOIN contributors u ON u.id = ts.user_id
    JOIN questions q ON q.id = ts.question_id
    JOIN mapels m ON m.id = q.mapel_id
    WHERE ($1::bigint IS NULL OR ts.session_id = $1)
      AND ($2::bigint IS NULL OR tp.jenjang_id = $2)
    GROUP BY ts.session_id, s.id, s.name, s.session_date,
             tp.id, tp.nama, tp.kelas, tp.sekolah, u.id, u.display_name, u.username, m.id, m.name
     ORDER BY s.session_date DESC, s.id DESC, participant, m.name
  `;
  const detailsQuery = `
    SELECT ts.session_id, s.name AS session_name,
           coalesce(tp.id, u.id) AS user_id,
           coalesce(tp.nama, nullif(u.display_name, ''), u.username) AS participant,
           tp.kelas, tp.sekolah,
            m.name AS mapel, q.id AS question_id,
           q.stem AS question, q.image_url,
           ts.answer AS user_answer,
             coalesce(
               nullif((SELECT string_agg(o.option_key, ',' ORDER BY o.position)
                       FROM question_options o
                       WHERE o.question_id = q.id AND o.is_correct), ''),
               nullif((SELECT string_agg(s.statement_text, '; ' ORDER BY s.position)
                       FROM question_statements s
                       WHERE s.question_id = q.id AND s.is_correct), ''),
               ak.answer_text
             ) AS correct_answer,
            coalesce(
              (SELECT jsonb_agg(jsonb_build_object(
                 'statement_id', ssa.statement_id,
                 'statement', s.statement_text,
                 'position', s.position,
                 'user_answer', ssa.answer,
                 'correct_answer', s.is_correct,
                 'is_correct', ssa.is_correct
               ) ORDER BY s.position)
               FROM submission_statement_answers ssa
               JOIN question_statements s ON s.id = ssa.statement_id
               WHERE ssa.submission_id = ts.id),
              '[]'::jsonb
            ) AS statement_details,
            coalesce(ts.explanation, ak.explanation) AS explanation,

           ts.is_correct, ts.grading_status, ts.grade_note, ts.updated_at AS graded_at, tsq.position
    FROM tryout_submissions ts
    JOIN tryout_sessions s ON s.id = ts.session_id
    LEFT JOIN tryout_participants tp ON tp.id = ts.participant_id
    LEFT JOIN contributors u ON u.id = ts.user_id
    JOIN questions q ON q.id = ts.question_id
    JOIN mapels m ON m.id = q.mapel_id
    LEFT JOIN answer_keys ak ON ak.question_id = q.id
    LEFT JOIN tryout_session_questions tsq ON tsq.session_id = ts.session_id AND tsq.question_id = q.id
    WHERE ($1::bigint IS NULL OR ts.session_id = $1)
      AND ($2::bigint IS NULL OR tp.jenjang_id = $2)
      AND ($3::bigint IS NULL OR coalesce(tp.id, u.id) = $3)
    ORDER BY s.session_date DESC, s.id DESC, participant, m.name, tsq.position NULLS LAST, q.id
    LIMIT 500
  `;

  const attemptsQuery = `
    SELECT * FROM v_cbt_attempt_report
    WHERE ($1::bigint IS NULL OR session_id = $1)
    ORDER BY session_id DESC, participant, attempt_id
  `;
  const violationsQuery = `
    SELECT v.id, v.attempt_id, v.violation_type, v.detail, v.created_at,
           a.session_id, a.participant_id,
           tp.nama AS participant
    FROM tryout_cbt_violations v
    JOIN tryout_attempts a ON a.id = v.attempt_id
    LEFT JOIN tryout_participants tp ON tp.id = a.participant_id
    WHERE ($1::bigint IS NULL OR a.session_id = $1)
      AND ($2::bigint IS NULL OR tp.jenjang_id = $2)
    ORDER BY v.created_at DESC, v.id DESC
    LIMIT 500
  `;

  const [sessions, summary, details, attempts, violations] = await Promise.all([
    query(sessionsQuery, [jenjangId]),
    query(summaryQuery, [sessionId, jenjangId]),
    query(detailsQuery, [sessionId, jenjangId, participantId]),
    query(attemptsQuery, [sessionId]),
    query(violationsQuery, [sessionId, jenjangId])
  ]);

  res.json({
    ok: true,
    data: {
      sessions: sessions.rows,
      summary: summary.rows,
      details: details.rows,
      attempts: attempts.rows,
      violations: violations.rows
    },
    meta: nowMeta()
  });
}));

// ---------------- Progres siswa ----------------
export async function loadStudentProgress(participantId) {
  const participantRows = await query(
    `SELECT p.id, p.nama, p.sekolah, p.kelas, p.jenjang_kode, p.jenjang_nama, p.program_belajar_id
       FROM tryout_participants p
      WHERE p.id = $1`,
    [participantId]
  );
  const participant = participantRows.rows[0];
  if (!participant) throw new ApiError('NOT_FOUND', 'Peserta tidak ditemukan', 404);

  const [totalsRows, historyRows, mapelRows, difficultyRows, violationRows, topicRows] = await Promise.all([
    query(
      `SELECT count(DISTINCT ts.session_id)::int AS total_sessions,
              count(ts.id)::int AS total_questions,
              count(*) FILTER (WHERE ts.grading_status <> 'pending')::int AS graded_questions,
              count(*) FILTER (WHERE ts.grading_status = 'pending')::int AS pending_questions,
              count(*) FILTER (WHERE ts.is_correct)::int AS total_correct,
              max(ts.updated_at) AS last_activity_at
         FROM tryout_submissions ts
        WHERE ts.participant_id = $1`,
      [participantId]
    ),
    query(
      `WITH summary AS (
         SELECT ts.session_id, s.name AS session_name, s.session_date, e.name AS event_name,
                m.id AS mapel_id, m.name AS mapel,
                ts.participant_id, tp.nama AS participant,
                count(*) FILTER (WHERE ts.grading_status <> 'pending')::int AS total,
                count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)::int AS correct,
                count(*) FILTER (WHERE ts.grading_status <> 'pending' AND NOT ts.is_correct)::int AS wrong,
                count(*) FILTER (WHERE ts.grading_status = 'pending')::int AS pending,
                round(100.0 * count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)
                      / nullif(count(*) FILTER (WHERE ts.grading_status <> 'pending'), 0), 1) AS score
           FROM tryout_submissions ts
           JOIN tryout_sessions s ON s.id = ts.session_id
           LEFT JOIN tryout_events e ON e.id = s.event_id
           LEFT JOIN tryout_participants tp ON tp.id = ts.participant_id
           JOIN questions q ON q.id = ts.question_id
           JOIN mapels m ON m.id = q.mapel_id
          GROUP BY ts.session_id, s.name, s.session_date, e.name, m.id, m.name,
                   ts.participant_id, tp.nama
       ),
       ranked AS (
         SELECT *,
                ROW_NUMBER() OVER (PARTITION BY session_id, mapel_id ORDER BY score DESC, participant ASC) AS rank,
                COUNT(*) OVER (PARTITION BY session_id, mapel_id) AS cohort_size
           FROM summary
       )
       SELECT r.session_id, r.session_name, r.session_date, r.event_name, r.mapel_id, r.mapel,
              r.total, r.correct, r.wrong, r.pending, r.score, r.rank, r.cohort_size,
              att.status AS attempt_status, att.started_at, att.submitted_at,
              CASE WHEN att.started_at IS NOT NULL AND att.submitted_at IS NOT NULL
                   THEN round((EXTRACT(EPOCH FROM (att.submitted_at - att.started_at)) / 60)::numeric, 1)
                   ELSE NULL END AS duration_minutes,
              (SELECT count(*)::int FROM tryout_cbt_violations v
                 JOIN tryout_attempts a2 ON a2.id = v.attempt_id
                WHERE a2.participant_id = r.participant_id AND a2.session_id = r.session_id) AS violation_count
         FROM ranked r
         LEFT JOIN LATERAL (
           SELECT * FROM tryout_attempts a
            WHERE a.participant_id = r.participant_id AND a.session_id = r.session_id
            ORDER BY a.submitted_at DESC NULLS LAST, a.id DESC
            LIMIT 1
         ) att ON true
        WHERE r.participant_id = $1
        ORDER BY r.session_date, r.session_id, r.mapel`,
      [participantId]
    ),
    query(
      `SELECT m.id AS mapel_id, m.name AS mapel, m.code AS mapel_code,
              count(*) FILTER (WHERE ts.grading_status <> 'pending')::int AS total,
              count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)::int AS correct,
              round(100.0 * count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)
                    / nullif(count(*) FILTER (WHERE ts.grading_status <> 'pending'), 0), 1) AS pct
         FROM tryout_submissions ts
         JOIN questions q ON q.id = ts.question_id
         JOIN mapels m ON m.id = q.mapel_id
        WHERE ts.participant_id = $1
        GROUP BY m.id, m.name, m.code
        ORDER BY m.name`,
      [participantId]
    ),
    query(
      `SELECT coalesce(nullif(q.difficulty, ''), 'unknown') AS difficulty,
              count(*) FILTER (WHERE ts.grading_status <> 'pending')::int AS total,
              count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)::int AS correct,
              round(100.0 * count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)
                    / nullif(count(*) FILTER (WHERE ts.grading_status <> 'pending'), 0), 1) AS pct
         FROM tryout_submissions ts
         JOIN questions q ON q.id = ts.question_id
        WHERE ts.participant_id = $1
        GROUP BY coalesce(nullif(q.difficulty, ''), 'unknown')
        ORDER BY CASE coalesce(nullif(q.difficulty, ''), 'unknown')
                   WHEN 'easy' THEN 1 WHEN 'medium' THEN 2 WHEN 'hard' THEN 3 ELSE 4 END`,
      [participantId]
    ),
    query(
      `SELECT count(*)::int AS violation_total
         FROM tryout_cbt_violations v
         JOIN tryout_attempts a ON a.id = v.attempt_id
        WHERE a.participant_id = $1`,
      [participantId]
    ),
    query(
      `SELECT q.topic, m.id AS mapel_id, m.code AS mapel_code, m.name AS mapel,
              count(*)::int AS total,
              count(*) FILTER (WHERE ts.is_correct)::int AS correct,
              round(100.0 * count(*) FILTER (WHERE ts.is_correct) / nullif(count(*), 0), 1) AS pct
         FROM tryout_submissions ts
         JOIN questions q ON q.id = ts.question_id
         JOIN mapels m ON m.id = q.mapel_id
        WHERE ts.participant_id = $1 AND ts.version = 'v1'
          AND ts.grading_status <> 'pending'
          AND q.topic IS NOT NULL AND q.topic <> ''
        GROUP BY q.topic, m.id, m.code, m.name`,
      [participantId]
    )
  ]);

  const totals = totalsRows.rows[0];
  const history = historyRows.rows;

  const trendBySession = new Map();
  for (const row of history) {
    const key = String(row.session_id);
    if (!trendBySession.has(key)) {
      trendBySession.set(key, {
        session_id: row.session_id,
        session_name: row.session_name,
        event_name: row.event_name,
        session_date: row.session_date,
        correct: 0,
        total: 0
      });
    }
    const point = trendBySession.get(key);
    point.correct += Number(row.correct ?? 0);
    point.total += Number(row.total ?? 0);
  }
  const trend = [...trendBySession.values()].map((point) => ({
    ...point,
    score: point.total > 0 ? round2((point.correct / point.total) * 100) : 0
  }));

  const avgSessionScore = trend.length
    ? round2(trend.reduce((sum, point) => sum + point.score, 0) / trend.length)
    : 0;
  const lastScore = trend.length ? trend[trend.length - 1].score : null;
  const prevScore = trend.length > 1 ? trend[trend.length - 2].score : null;

  // Topik lemah per mapel (Fase 6az): semua topik berakurasi <60% dengan
  // minimal 2 soal dinilai — beberapa topik per mapel, terlemah lebih dulu.
  const weakTopics = topicRows.rows
    .map((row) => ({
      topic: row.topic,
      mapel_id: Number(row.mapel_id),
      mapel_code: row.mapel_code,
      mapel: row.mapel,
      total: Number(row.total ?? 0),
      correct: Number(row.correct ?? 0),
      pct: row.pct === null ? null : Number(row.pct)
    }))
    .filter((row) => row.pct !== null && row.pct < 60 && row.total >= 2)
    .sort((a, b) => a.pct - b.pct || b.total - a.total || a.topic.localeCompare(b.topic));
  const weakByMapelMap = new Map();
  for (const row of weakTopics) {
    if (!weakByMapelMap.has(row.mapel_id)) {
      weakByMapelMap.set(row.mapel_id, {
        mapel_id: row.mapel_id,
        mapel: row.mapel,
        mapel_code: row.mapel_code,
        topics: []
      });
    }
    weakByMapelMap.get(row.mapel_id).topics.push({
      topic: row.topic,
      total: row.total,
      correct: row.correct,
      pct: row.pct
    });
  }
  const weak_topics_by_mapel = [...weakByMapelMap.values()]
    .sort((a, b) => a.topics[0].pct - b.topics[0].pct || a.mapel.localeCompare(b.mapel));

  return {
    participant,
    summary: {
      total_sessions: Number(totals.total_sessions ?? 0),
      total_questions: Number(totals.total_questions ?? 0),
      total_correct: Number(totals.total_correct ?? 0),
      pending_questions: Number(totals.pending_questions ?? 0),
      pct_correct: Number(totals.graded_questions ?? 0) > 0
        ? round2((Number(totals.total_correct ?? 0) / Number(totals.graded_questions)) * 100)
        : 0,
      avg_session_score: avgSessionScore,
      last_session_score: lastScore,
      prev_session_score: prevScore,
      score_trend: lastScore !== null && prevScore !== null ? round2(lastScore - prevScore) : null,
      violation_total: Number(violationRows.rows[0].violation_total ?? 0),
      last_activity_at: totals.last_activity_at
    },
    trend,
    history,
    mastery_mapel: mapelRows.rows,
    mastery_difficulty: difficultyRows.rows,
    weak_topics: weakTopics,
    weak_topics_by_mapel
  };
}

tryoutReportRouter.get('/reports/student-progress/students', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const search = optionalText(req.query.search, 'search');
  const jenjangId = optionalJenjangId(req.query.jenjang_id);
  const kelas = optionalKelas(req.query.kelas);
  const { rows } = await query(
    `SELECT p.id, p.nama, p.sekolah, p.kelas, p.jenjang_kode, p.jenjang_nama,
            count(DISTINCT ts.session_id)::int AS session_count,
            count(ts.id)::int AS question_count,
            max(ts.updated_at) AS last_activity_at
       FROM tryout_participants p
       JOIN tryout_submissions ts ON ts.participant_id = p.id
      WHERE ($1::text IS NULL OR p.nama ILIKE '%' || $1 || '%' OR p.sekolah ILIKE '%' || $1 || '%')
        AND ($2::bigint IS NULL OR p.jenjang_id = $2)
        AND ($3::int IS NULL OR p.kelas = $3)
      GROUP BY p.id, p.nama, p.sekolah, p.kelas, p.jenjang_kode, p.jenjang_nama
      ORDER BY p.nama
      LIMIT 25`,
    [search, jenjangId, kelas]
  );
  res.json({ ok: true, data: { students: rows }, meta: nowMeta() });
}));

tryoutReportRouter.get('/reports/student-progress', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const participantId = parseId(req.query.participant_id, 'participant_id');
  const progress = await loadStudentProgress(participantId);
  res.json({ ok: true, data: { progress }, meta: nowMeta() });
}));

tryoutReportRouter.get('/reports/student-progress/export.xlsx', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const participantId = parseId(req.query.participant_id, 'participant_id');
  const progress = await loadStudentProgress(participantId);
  const { participant, summary, history, masteryMapel, masteryDifficulty, weakTopicsByMapel } = {
    participant: progress.participant,
    summary: progress.summary,
    history: progress.history,
    masteryMapel: progress.mastery_mapel,
    masteryDifficulty: progress.mastery_difficulty,
    weakTopicsByMapel: progress.weak_topics_by_mapel ?? []
  };

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Progres Siswa');
  sheet.columns = [
    { width: 16 }, { width: 34 }, { width: 24 }, { width: 10 }, { width: 10 },
    { width: 10 }, { width: 10 }, { width: 12 }, { width: 16 }, { width: 14 }, { width: 14 }
  ];

  const titleRow = sheet.addRow([`PROGRES TRYOUT — ${String(participant.nama ?? '').toUpperCase()}`]);
  titleRow.font = reportFont('Calibri', 14, true);
  sheet.mergeCells(1, 1, 1, 11);
  const identity = [
    participant.sekolah || '-',
    participant.kelas != null ? `Kelas ${participant.kelas}` : null,
    participant.jenjang_nama || participant.jenjang_kode || null
  ].filter(Boolean).join(' • ');
  const identityRow = sheet.addRow([identity]);
  identityRow.font = reportFont('Calibri', 11, false);
  sheet.mergeCells(2, 1, 2, 11);
  const summaryRow = sheet.addRow([
    `${summary.total_sessions} sesi • ${summary.total_questions} soal • ${summary.pct_correct}% benar • rata-rata sesi ${summary.avg_session_score} • ${summary.violation_total} pelanggaran`
  ]);
  summaryRow.font = reportFont('Calibri', 11, false);
  sheet.mergeCells(3, 1, 3, 11);
  sheet.addRow([]);

  const headerRow = sheet.addRow([
    'TANGGAL', 'SESI', 'EVENT', 'MAPEL', 'SOAL', 'BENAR', 'SALAH', 'SKOR',
    'PERINGKAT', 'STATUS CBT', 'PELANGGARAN'
  ]);
  for (let column = 1; column <= headerRow.cellCount; column += 1) {
    const cell = headerRow.getCell(column);
    cell.font = reportFont('Calibri', 11, true);
    cell.fill = reportFill();
    cell.border = reportBorder();
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  }
  for (const row of history) {
    const cells = sheet.addRow([
      reportDate(row.session_date, false),
      row.session_name || '-',
      row.event_name || '-',
      row.mapel || '-',
      Number(row.total ?? 0),
      Number(row.correct ?? 0),
      Number(row.wrong ?? 0),
      Number(row.score ?? 0),
      `${row.rank}/${row.cohort_size}`,
      row.attempt_status || '-',
      Number(row.violation_count ?? 0)
    ]);
    for (let column = 1; column <= cells.cellCount; column += 1) {
      const cell = cells.getCell(column);
      cell.font = reportFont('Calibri', 11, false);
      cell.border = reportBorder();
    }
  }

  sheet.addRow([]);
  const masteryTitle = sheet.addRow(['PENGUASAAN PER MAPEL']);
  masteryTitle.font = reportFont('Calibri', 12, true);
  const masteryHeader = sheet.addRow(['MAPEL', 'SOAL', 'BENAR', '% BENAR']);
  for (let column = 1; column <= masteryHeader.cellCount; column += 1) {
    const cell = masteryHeader.getCell(column);
    cell.font = reportFont('Calibri', 11, true);
    cell.fill = reportFill();
    cell.border = reportBorder();
  }
  for (const row of masteryMapel) {
    const cells = sheet.addRow([row.mapel, Number(row.total ?? 0), Number(row.correct ?? 0), Number(row.pct ?? 0)]);
    for (let column = 1; column <= cells.cellCount; column += 1) {
      const cell = cells.getCell(column);
      cell.font = reportFont('Calibri', 11, false);
      cell.border = reportBorder();
    }
  }

  sheet.addRow([]);
  const weakTitle = sheet.addRow(['TOPIK PERLU DITINGKATKAN PER MAPEL']);
  weakTitle.font = reportFont('Calibri', 12, true);
  const weakHeader = sheet.addRow(['MAPEL', 'TOPIK', 'SOAL DINILAI', 'BENAR', '% BENAR']);
  for (let column = 1; column <= weakHeader.cellCount; column += 1) {
    const cell = weakHeader.getCell(column);
    cell.font = reportFont('Calibri', 11, true);
    cell.fill = reportFill();
    cell.border = reportBorder();
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  }
  if (weakTopicsByMapel.length) {
    for (const group of weakTopicsByMapel) {
      for (const topic of group.topics) {
        const cells = sheet.addRow([group.mapel, topic.topic, Number(topic.total ?? 0), Number(topic.correct ?? 0), Number(topic.pct ?? 0)]);
        for (let column = 1; column <= cells.cellCount; column += 1) {
          const cell = cells.getCell(column);
          cell.font = reportFont('Calibri', 11, false);
          cell.border = reportBorder();
        }
      }
    }
  } else {
    sheet.addRow(['Tidak ada topik lemah (semua topik terisi berakurasi >= 60% atau soal dinilai kurang dari 2 per topik).']);
  }

  sheet.addRow([]);
  const difficultyTitle = sheet.addRow(['PENGUASAAN PER TINGKAT KESULITAN']);
  difficultyTitle.font = reportFont('Calibri', 12, true);
  const difficultyHeader = sheet.addRow(['TINGKAT', 'SOAL', 'BENAR', '% BENAR']);
  for (let column = 1; column <= difficultyHeader.cellCount; column += 1) {
    const cell = difficultyHeader.getCell(column);
    cell.font = reportFont('Calibri', 11, true);
    cell.fill = reportFill();
    cell.border = reportBorder();
  }
  for (const row of masteryDifficulty) {
    const cells = sheet.addRow([row.difficulty, Number(row.total ?? 0), Number(row.correct ?? 0), Number(row.pct ?? 0)]);
    for (let column = 1; column <= cells.cellCount; column += 1) {
      const cell = cells.getCell(column);
      cell.font = reportFont('Calibri', 11, false);
      cell.border = reportBorder();
    }
  }

  const fileName = `progres-${slugify(participant.nama) || 'siswa'}.xlsx`;
  res.setHeader(
    'Content-Type',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  );
  res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
  await workbook.xlsx.write(res);
  res.end();
}));

function optionalKelas(value) {
  if (value === undefined || value === null || value === '') return null;
  if (!/^\d+$/.test(String(value))) {
    throw new ApiError('VALIDATION_ERROR', 'kelas harus bilangan bulat 1 sampai 12');
  }
  const kelas = Number(value);
  if (kelas < 1 || kelas > 12) {
    throw new ApiError('VALIDATION_ERROR', 'kelas harus bilangan bulat 1 sampai 12');
  }
  return kelas;
}

async function loadCohortStudents({ search, jenjangId, kelas }) {
  const { rows: participants } = await query(
    `SELECT p.id, p.nama, p.sekolah, p.kelas, p.jenjang_kode, p.jenjang_nama,
            count(DISTINCT ts.session_id)::int AS total_sessions,
            count(ts.id)::int AS total_questions,
            count(*) FILTER (WHERE ts.grading_status <> 'pending')::int AS graded_questions,
            count(*) FILTER (WHERE ts.is_correct)::int AS total_correct,
            max(ts.updated_at) AS last_activity_at
       FROM tryout_participants p
       JOIN tryout_submissions ts ON ts.participant_id = p.id
      WHERE ($1::text IS NULL OR p.nama ILIKE '%' || $1 || '%' OR p.sekolah ILIKE '%' || $1 || '%')
        AND ($2::bigint IS NULL OR p.jenjang_id = $2)
        AND ($3::int IS NULL OR p.kelas = $3)
      GROUP BY p.id, p.nama, p.sekolah, p.kelas, p.jenjang_kode, p.jenjang_nama
      ORDER BY p.nama
      LIMIT 500`,
    [search, jenjangId, kelas]
  );
  if (!participants.length) return [];
  const ids = participants.map((p) => p.id);

  const [sessionRows, violationRows] = await Promise.all([
    query(
      `SELECT ts.participant_id, ts.session_id, s.session_date,
              count(*) FILTER (WHERE ts.grading_status <> 'pending')::int AS total,
              count(*) FILTER (WHERE ts.grading_status <> 'pending' AND ts.is_correct)::int AS correct
         FROM tryout_submissions ts
         JOIN tryout_sessions s ON s.id = ts.session_id
        WHERE ts.participant_id = ANY($1::bigint[])
        GROUP BY ts.participant_id, ts.session_id, s.session_date
        ORDER BY ts.participant_id, s.session_date, ts.session_id`,
      [ids]
    ),
    query(
      `SELECT a.participant_id, count(*)::int AS violation_total
         FROM tryout_cbt_violations v
         JOIN tryout_attempts a ON a.id = v.attempt_id
        WHERE a.participant_id = ANY($1::bigint[])
        GROUP BY a.participant_id`,
      [ids]
    )
  ]);

  const scoresByParticipant = new Map();
  for (const row of sessionRows.rows) {
    const key = String(row.participant_id);
    if (!scoresByParticipant.has(key)) scoresByParticipant.set(key, []);
    const total = Number(row.total ?? 0);
    scoresByParticipant.get(key).push(total > 0 ? round2((Number(row.correct ?? 0) / total) * 100) : 0);
  }
  const violationsByParticipant = new Map(
    violationRows.rows.map((row) => [String(row.participant_id), Number(row.violation_total ?? 0)])
  );

  return participants.map((p) => {
    const scores = scoresByParticipant.get(String(p.id)) ?? [];
    const last = scores.length ? scores[scores.length - 1] : null;
    const prev = scores.length > 1 ? scores[scores.length - 2] : null;
    return {
      ...p,
      pct_correct: Number(p.graded_questions ?? 0) > 0
        ? round2((Number(p.total_correct ?? 0) / Number(p.graded_questions)) * 100)
        : 0,
      avg_session_score: scores.length ? round2(scores.reduce((sum, v) => sum + v, 0) / scores.length) : 0,
      last_session_score: last,
      score_trend: last !== null && prev !== null ? round2(last - prev) : null,
      violation_total: violationsByParticipant.get(String(p.id)) ?? 0
    };
  });
}

tryoutReportRouter.get('/reports/student-progress/cohort', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const search = optionalText(req.query.search, 'search');
  const jenjangId = optionalJenjangId(req.query.jenjang_id);
  const kelas = optionalKelas(req.query.kelas);
  const sort = String(req.query.sort ?? 'recent');
  if (!['name', 'avg_desc', 'last_desc', 'recent'].includes(sort)) {
    throw new ApiError('VALIDATION_ERROR', 'sort harus salah satu dari name, avg_desc, last_desc, recent');
  }
  const cohort = await loadCohortStudents({ search, jenjangId, kelas });
  const byName = (a, b) => a.nama.localeCompare(b.nama, 'id-ID');
  const sorted = [...cohort].sort((a, b) => {
    if (sort === 'name') return byName(a, b);
    if (sort === 'avg_desc') return b.avg_session_score - a.avg_session_score || byName(a, b);
    if (sort === 'last_desc') return (b.last_session_score ?? -1) - (a.last_session_score ?? -1) || byName(a, b);
    return String(b.last_activity_at ?? '').localeCompare(String(a.last_activity_at ?? '')) || byName(a, b);
  });
  res.json({ ok: true, data: { cohort: sorted }, meta: nowMeta() });
}));

tryoutReportRouter.get('/reports/student-progress/benchmark', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const participantId = parseId(req.query.participant_id, 'participant_id');
  const participantRows = await query(
    'SELECT id, nama, jenjang_id, jenjang_kode, jenjang_nama, kelas FROM tryout_participants WHERE id = $1',
    [participantId]
  );
  const participant = participantRows.rows[0];
  if (!participant) throw new ApiError('NOT_FOUND', 'Peserta tidak ditemukan', 404);

  const cohort = await loadCohortStudents({
    search: null,
    jenjangId: participant.jenjang_id,
    kelas: participant.kelas
  });
  const self = cohort.find((entry) => String(entry.id) === String(participantId));
  const studentAvg = self ? Number(self.avg_session_score ?? 0) : 0;
  const cohortAvg = cohort.length
    ? round2(cohort.reduce((sum, entry) => sum + Number(entry.avg_session_score ?? 0), 0) / cohort.length)
    : 0;
  const belowCount = cohort.filter((entry) => Number(entry.avg_session_score ?? 0) < studentAvg).length;
  const percentile = cohort.length ? Math.round((belowCount / cohort.length) * 100) : 0;

  res.json({
    ok: true,
    data: {
      benchmark: {
        participant_id: participant.id,
        cohort_label: [
          participant.jenjang_nama || participant.jenjang_kode,
          participant.kelas != null ? `Kelas ${participant.kelas}` : null
        ].filter(Boolean).join(' • ') || '-',
        cohort_size: cohort.length,
        cohort_avg_score: cohortAvg,
        student_avg_score: studentAvg,
        percentile
      }
    },
    meta: nowMeta()
  });
}));

// ---------------- Analisis soal (Fase 6aj) ----------------
const readQuestionAnalysis = authorizeAny('questions.read', 'questions.write', 'tryout_reports.read');

async function computeDiscriminations(questionIds) {
  const result = new Map();
  if (!questionIds.length) return { byQuestion: result, truncated: false };
  const subs = await query(
    `SELECT question_id, participant_id, session_id, is_correct
       FROM tryout_submissions
      WHERE question_id = ANY($1::bigint[]) AND version = 'v1'
        AND grading_status <> 'pending' AND participant_id IS NOT NULL
      LIMIT 100001`,
    [questionIds]
  );
  if (subs.rows.length > 100000) return { byQuestion: result, truncated: true };
  const participantIds = [...new Set(subs.rows.map((row) => row.participant_id))];
  if (!participantIds.length) return { byQuestion: result, truncated: false };
  const totals = await query(
    `SELECT participant_id, session_id, count(*)::int AS total,
            count(*) FILTER (WHERE is_correct)::int AS correct
       FROM tryout_submissions
      WHERE participant_id = ANY($1::bigint[]) AND version = 'v1'
        AND grading_status <> 'pending'
      GROUP BY participant_id, session_id`,
    [participantIds]
  );
  const scoreByKey = new Map(totals.rows.map((row) => [
    `${row.participant_id}:${row.session_id}`,
    Number(row.total) > 0 ? (Number(row.correct) / Number(row.total)) * 100 : 0
  ]));
  const groups = new Map();
  for (const row of subs.rows) {
    const key = String(row.question_id);
    if (!groups.has(key)) groups.set(key, { correctScores: [], wrongScores: [] });
    const group = groups.get(key);
    const score = scoreByKey.get(`${row.participant_id}:${row.session_id}`);
    if (score === undefined) continue;
    if (row.is_correct) group.correctScores.push(score);
    else group.wrongScores.push(score);
  }
  for (const [questionId, group] of groups) {
    if (!group.correctScores.length || !group.wrongScores.length) continue;
    const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
    result.set(questionId, Math.round((mean(group.correctScores) - mean(group.wrongScores)) * 10) / 10);
  }
  return { byQuestion: result, truncated: false };
}

const QUESTION_ANALYSIS_SORTS = {
  attempts_desc: 'attempts DESC, q.id DESC',
  accuracy_asc: 'accuracy_pct ASC NULLS LAST, attempts DESC',
  accuracy_desc: 'accuracy_pct DESC NULLS LAST, attempts DESC',
  recent_desc: 'last_used_at DESC NULLS LAST',
  unused_first: 'attempts ASC, last_used_at ASC NULLS FIRST, q.id DESC'
};

const QUESTION_ANALYSIS_SQL = `SELECT q.id, q.stem, q.image_url, q.question_type, q.difficulty, q.topic, q.status,
            q.created_at, q.updated_at,
            m.id AS mapel_id, m.name AS mapel_name, m.code AS mapel_code,
            j.kode AS jenjang_kode, j.nama AS jenjang_nama,
            count(ts.id) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending')::int AS attempts,
            count(ts.id) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending' AND ts.is_correct)::int AS correct,
            count(ts.id) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending' AND NOT ts.is_correct)::int AS wrong,
            count(ts.id) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status = 'pending')::int AS pending_count,
            max(ts.updated_at) AS last_used_at,
            (SELECT count(DISTINCT qsq.sheet_id)::int
               FROM question_sheet_questions qsq
               JOIN question_sheets sh ON sh.id = qsq.sheet_id AND sh.archived = false
              WHERE qsq.question_id = q.id) AS usage_sheets,
            CASE WHEN count(ts.id) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending') > 0
                 THEN round(100.0 * count(ts.id) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending' AND ts.is_correct)
                      / count(ts.id) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending'), 1)
            END AS accuracy_pct
       FROM questions q
       JOIN mapels m ON m.id = q.mapel_id
       JOIN jenjang j ON j.id = q.jenjang_id
       LEFT JOIN tryout_submissions ts
         ON ts.question_id = q.id AND ts.version = 'v1'
      WHERE ($1::text = 'all' OR q.status = $1)
        AND ($2::bigint IS NULL OR q.mapel_id = $2)
        AND ($3::bigint IS NULL OR q.jenjang_id = $3)
        AND ($4::text IS NULL OR q.topic ILIKE '%' || $4 || '%' ESCAPE '\\')
        AND ($5::text IS NULL OR q.stem ILIKE '%' || $5 || '%' ESCAPE '\\')
      GROUP BY q.id, m.id, m.name, m.code, j.kode, j.nama
     HAVING count(ts.id) FILTER (WHERE ts.id IS NOT NULL AND ts.grading_status <> 'pending') >= $6
      ORDER BY __QUESTION_ANALYSIS_SORT__
      LIMIT 200`;


function questionAnalysisSql(sort) {
  return QUESTION_ANALYSIS_SQL.replace('__QUESTION_ANALYSIS_SORT__', QUESTION_ANALYSIS_SORTS[sort]);
}

tryoutReportRouter.get('/reports/question-analysis', readQuestionAnalysis, asyncHandler(async (req, res) => {
  const search = optionalText(req.query.search, 'search');
  const topic = optionalText(req.query.topic, 'topic');
  const mapelId = req.query.mapel_id ? parseId(req.query.mapel_id, 'mapel_id') : null;
  const jenjangId = optionalJenjangId(req.query.jenjang_id);
  const status = req.query.status ?? 'approved';
  if (!['approved', 'archived', 'all'].includes(status)) {
    throw new ApiError('VALIDATION_ERROR', 'status harus approved, archived, atau all');
  }
  const rawMinAttempts = Number(req.query.min_attempts ?? 0);
  if (!Number.isInteger(rawMinAttempts) || rawMinAttempts < 0) {
    throw new ApiError('VALIDATION_ERROR', 'min_attempts harus bilangan bulat >= 0');
  }
  const sort = req.query.sort ?? 'attempts_desc';
  if (!QUESTION_ANALYSIS_SORTS[sort]) {
    throw new ApiError('VALIDATION_ERROR', 'sort tidak dikenal');
  }
  const { rows } = await query(questionAnalysisSql(sort),
    [status, mapelId, jenjangId, topic, search, rawMinAttempts]
  );
  const { byQuestion, truncated } = await computeDiscriminations(rows.map((row) => row.id));
  const staleBefore = Date.now() - 180 * 24 * 60 * 60 * 1000;
  const questions = rows.map((row) => ({
    ...row,
    id: Number(row.id),
    mapel_id: row.mapel_id === null ? null : Number(row.mapel_id),
    accuracy_pct: row.accuracy_pct === null ? null : Number(row.accuracy_pct),
    discrimination: byQuestion.get(String(row.id)) ?? null,
    flags: {
      unused: Number(row.attempts ?? 0) === 0,
      stale: Boolean(row.last_used_at && Date.parse(row.last_used_at) < staleBefore),
      pending_grading: Number(row.pending_count ?? 0) > 0
    }
  }));
  const totalAttempts = questions.reduce((sum, row) => sum + Number(row.attempts ?? 0), 0);
  const totalCorrect = questions.reduce((sum, row) => sum + Number(row.correct ?? 0), 0);
  const topics = await query(
    `SELECT DISTINCT topic FROM questions WHERE topic IS NOT NULL ORDER BY topic LIMIT 200`
  );
  res.json({
    ok: true,
    data: {
      questions,
      summary: {
        shown: questions.length,
        unused: questions.filter((row) => row.flags.unused).length,
        pending_grading: questions.filter((row) => row.flags.pending_grading).length,
        weighted_accuracy: totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 1000) / 10 : null
      },
      topics: topics.rows.map((row) => row.topic),
      discrimination_truncated: truncated
    },
    meta: nowMeta()
  });
}));

tryoutReportRouter.get('/reports/question-analysis/export.xlsx', readQuestionAnalysis, asyncHandler(async (req, res) => {
  const search = optionalText(req.query.search, 'search');
  const topic = optionalText(req.query.topic, 'topic');
  const mapelId = req.query.mapel_id ? parseId(req.query.mapel_id, 'mapel_id') : null;
  const jenjangId = optionalJenjangId(req.query.jenjang_id);
  const status = req.query.status ?? 'approved';
  if (!['approved', 'archived', 'all'].includes(status)) {
    throw new ApiError('VALIDATION_ERROR', 'status harus approved, archived, atau all');
  }
  const rawMinAttempts = Number(req.query.min_attempts ?? 0);
  if (!Number.isInteger(rawMinAttempts) || rawMinAttempts < 0) {
    throw new ApiError('VALIDATION_ERROR', 'min_attempts harus bilangan bulat >= 0');
  }
  const sort = req.query.sort ?? 'attempts_desc';
  if (!QUESTION_ANALYSIS_SORTS[sort]) {
    throw new ApiError('VALIDATION_ERROR', 'sort tidak dikenal');
  }
  const { rows } = await query(questionAnalysisSql(sort), [status, mapelId, jenjangId, topic, search, rawMinAttempts]);
  const { byQuestion } = await computeDiscriminations(rows.map((row) => row.id));
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('Analisis Soal');
  sheet.columns = [
    { header: 'ID', key: 'id', width: 8 },
    { header: 'Soal', key: 'stem', width: 60 },
    { header: 'Mapel', key: 'mapel', width: 24 },
    { header: 'Jenjang', key: 'jenjang', width: 12 },
    { header: 'Tipe', key: 'question_type', width: 18 },
    { header: 'Kesulitan', key: 'difficulty', width: 12 },
    { header: 'Topik', key: 'topic', width: 20 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Percobaan', key: 'attempts', width: 12 },
    { header: 'Benar', key: 'correct', width: 10 },
    { header: 'Salah', key: 'wrong', width: 10 },
    { header: 'Menunggu Nilai', key: 'pending_count', width: 15 },
    { header: 'Akurasi %', key: 'accuracy_pct', width: 12 },
    { header: 'Diskriminasi', key: 'discrimination', width: 14 },
    { header: 'Dipakai di Lembar', key: 'usage_sheets', width: 17 },
    { header: 'Terakhir Dipakai', key: 'last_used_at', width: 20 },
    { header: 'Bendera', key: 'flags', width: 32 },
  ];
  const headerRow = sheet.getRow(1);
  headerRow.font = reportFont('Calibri', 11, true);
  headerRow.fill = reportFill();
  headerRow.border = reportBorder();
  const staleBefore = Date.now() - 180 * 24 * 60 * 60 * 1000;
  for (const row of rows) {
    const flags = [];
    if (Number(row.attempts ?? 0) === 0) flags.push('belum dipakai');
    if (Number(row.pending_count ?? 0) > 0) flags.push('ada jawaban menunggu nilai');
    if (row.last_used_at && Date.parse(row.last_used_at) < staleBefore) flags.push('lama tidak dipakai');
    sheet.addRow({
      id: Number(row.id),
      stem: row.stem,
      mapel: `${row.mapel_name} (${row.mapel_code})`,
      jenjang: row.jenjang_kode,
      question_type: row.question_type,
      difficulty: row.difficulty,
      topic: row.topic ?? '',
      status: row.status,
      attempts: Number(row.attempts ?? 0),
      correct: Number(row.correct ?? 0),
      wrong: Number(row.wrong ?? 0),
      pending_count: Number(row.pending_count ?? 0),
      accuracy_pct: row.accuracy_pct === null ? '' : Number(row.accuracy_pct),
      discrimination: byQuestion.get(String(row.id)) ?? '',
      usage_sheets: Number(row.usage_sheets ?? 0),
      last_used_at: row.last_used_at ? formatJakartaDateTime(row.last_used_at) : '',
      flags: flags.join(', '),
    });
  }
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', 'attachment; filename="analisis-soal.xlsx"');
  await workbook.xlsx.write(res);
  res.end();
}));

tryoutReportRouter.get('/reports/question-analysis/:id', readQuestionAnalysis, asyncHandler(async (req, res) => {
  const id = parseId(req.params.id, 'id');
  const { rows } = await query(
    `SELECT q.id, q.stem, q.image_url, q.question_type, q.difficulty, q.topic, q.status,
            m.name AS mapel_name, m.code AS mapel_code, j.kode AS jenjang_kode, j.nama AS jenjang_nama,
            ak.answer_text, ak.explanation,
            (SELECT count(DISTINCT qsq.sheet_id)::int
               FROM question_sheet_questions qsq
               JOIN question_sheets sh ON sh.id = qsq.sheet_id AND sh.archived = false
              WHERE qsq.question_id = q.id) AS usage_sheets
       FROM questions q
       JOIN mapels m ON m.id = q.mapel_id
       JOIN jenjang j ON j.id = q.jenjang_id
       LEFT JOIN answer_keys ak ON ak.question_id = q.id
      WHERE q.id = $1`,
    [id]
  );
  if (!rows[0]) throw new ApiError('NOT_FOUND', 'Soal tidak ditemukan', 404);
  const question = { ...rows[0], id: Number(rows[0].id) };

  const statsResult = await query(
    `SELECT count(*) FILTER (WHERE grading_status <> 'pending')::int AS attempts,
            count(*) FILTER (WHERE grading_status <> 'pending' AND is_correct)::int AS correct,
            count(*) FILTER (WHERE grading_status <> 'pending' AND NOT is_correct)::int AS wrong,
            count(*) FILTER (WHERE grading_status = 'pending')::int AS pending_count,
            max(updated_at) AS last_used_at
       FROM tryout_submissions
      WHERE question_id = $1 AND version = 'v1'`,
    [id]
  );
  const stats = statsResult.rows[0];
  const { byQuestion } = await computeDiscriminations([id]);

  const optionsResult = await query(
    `SELECT option_key, content, is_correct, position
       FROM question_options WHERE question_id = $1 ORDER BY position`,
    [id]
  );
  const answersResult = await query(
    `SELECT answer FROM tryout_submissions
      WHERE question_id = $1 AND version = 'v1' AND grading_status <> 'pending'
      LIMIT 100001`,
    [id]
  );
  const chosenCounts = new Map();
  for (const row of answersResult.rows) {
    for (const key of String(row.answer ?? '').split(',').map((item) => item.trim().toUpperCase()).filter(Boolean)) {
      chosenCounts.set(key, (chosenCounts.get(key) ?? 0) + 1);
    }
  }
  const options = optionsResult.rows.map((option) => ({
    ...option,
    chosen_count: chosenCounts.get(option.option_key) ?? 0,
    chosen_pct: Number(stats.attempts ?? 0) > 0
      ? Math.round(((chosenCounts.get(option.option_key) ?? 0) / Number(stats.attempts)) * 1000) / 10
      : 0
  }));

  const statementsResult = await query(
    `SELECT s.id, s.position, s.statement_text, s.is_correct,
            count(ssa.id)::int AS answers,
            count(ssa.id) FILTER (WHERE ssa.is_correct)::int AS correct_answers
       FROM question_statements s
       LEFT JOIN submission_statement_answers ssa
         ON ssa.statement_id = s.id
         AND ssa.submission_id IN (
           SELECT id FROM tryout_submissions
            WHERE question_id = $1 AND version = 'v1' AND grading_status <> 'pending')
      WHERE s.question_id = $1
      GROUP BY s.id
      ORDER BY s.position`,
    [id]
  );

  const sessionsResult = await query(
    `SELECT s.id AS session_id, s.name AS session_name, e.name AS event_name,
            s.session_date::text AS session_date, count(ts.id)::int AS attempts,
            max(ts.updated_at) AS last_used_at
       FROM tryout_submissions ts
       JOIN tryout_sessions s ON s.id = ts.session_id
       JOIN tryout_events e ON e.id = s.event_id
      WHERE ts.question_id = $1 AND ts.version = 'v1'
      GROUP BY s.id, e.id
      ORDER BY last_used_at DESC
      LIMIT 10`,
    [id]
  );

  res.json({
    ok: true,
    data: {
      question,
      stats: {
        attempts: Number(stats.attempts ?? 0),
        correct: Number(stats.correct ?? 0),
        wrong: Number(stats.wrong ?? 0),
        pending_count: Number(stats.pending_count ?? 0),
        accuracy_pct: Number(stats.attempts ?? 0) > 0
          ? Math.round((Number(stats.correct ?? 0) / Number(stats.attempts)) * 1000) / 10
          : null,
        last_used_at: stats.last_used_at,
        discrimination: byQuestion.get(String(id)) ?? null
      },
      options,
      statements: statementsResult.rows.map((row) => ({
        ...row,
        id: Number(row.id),
        accuracy_pct: Number(row.answers ?? 0) > 0
          ? Math.round((Number(row.correct_answers ?? 0) / Number(row.answers)) * 1000) / 10
          : null
      })),
      recent_sessions: sessionsResult.rows.map((row) => ({ ...row, session_id: Number(row.session_id) }))
    },
    meta: nowMeta()
  });
}));

// ---------------- Remedial adaptif (Fase 6al) ----------------
tryoutReportRouter.get('/reports/student-progress/remedial', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const participantId = parseId(req.query.participant_id, 'participant_id');
  const exists = await query('SELECT id FROM tryout_participants WHERE id = $1 LIMIT 1', [participantId]);
  if (!exists.rows[0]) throw new ApiError('NOT_FOUND', 'Peserta tidak ditemukan', 404);
  const data = await recommendRemedialQuestions(participantId);
  res.json({ ok: true, data, meta: nowMeta() });
}));

tryoutReportRouter.post('/reports/student-progress/remedial/assign', authorize('tryout_reports.read'), asyncHandler(async (req, res) => {
  const participantId = parseId(req.body?.participant_id, 'participant_id');
  const data = await createRemedialForParticipant(participantId);
  res.status(201).json({ ok: true, data, meta: nowMeta() });
}));
