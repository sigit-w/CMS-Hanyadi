import { useEffect, useMemo, useState } from 'react';
import {
  downloadTryoutReportExcel,
  getJenjangs,
  getTryoutReport,
  getTryoutSessions
} from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToastedState } from '@/components/ui/toast';
import { Combobox } from '@/components/ui/combobox';
import { Dialog } from '@/components/ui/dialog';
import { SelectNative } from '@/components/ui/select-native';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pagination } from '@/components/ui/pagination';
import { Input } from '@/components/ui/input';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { usePagination } from '../hooks/usePagination.js';

function displayDate(value) {
  const text = String(value ?? '');
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : text || '-';
}

function displayDateTime(value) {
  if (!value) return '—';
  return new Date(value).toLocaleString('id-ID', {
    timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short'
  });
}

function tryoutLabel(session) {
  return session.event_name || session.name || '—';
}

function sessionLabel(session) {
  if (session.event_name && session.name && session.event_name !== session.name) {
    return `${session.event_name} — ${session.name}`;
  }
  return tryoutLabel(session);
}

function scoreTextClass(score) {
  if (score >= 80) return 'text-emerald-700';
  if (score >= 60) return 'text-amber-700';
  return 'text-rose-700';
}

function scoreBarClass(score) {
  if (score >= 80) return 'bg-emerald-500';
  if (score >= 60) return 'bg-amber-500';
  return 'bg-rose-500';
}

function formatAnswerValue(value) {
  if (value === null || value === undefined || value === '') return '— (tidak dijawab)';
  if (Array.isArray(value)) return value.length ? value.join(', ') : '— (tidak dijawab)';
  if (typeof value === 'boolean') return value ? 'Benar' : 'Salah';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function formatDuration(startedAt, submittedAt) {
  if (!startedAt || !submittedAt) return '—';
  const minutes = Math.round((new Date(submittedAt) - new Date(startedAt)) / 60000);
  if (!Number.isFinite(minutes) || minutes < 0) return '—';
  if (minutes < 60) return `${minutes} mnt`;
  return `${Math.floor(minutes / 60)} jam ${minutes % 60} mnt`;
}

function buildMergedRows(session) {
  const byKey = new Map();
  const ensure = (key, participant) => {
    const id = String(key);
    if (!byKey.has(id)) {
      byKey.set(id, {
        key: id,
        participant: participant || `#${key}`,
        sekolah: '',
        kelas: null,
        mapels: [],
        correct: 0,
        total: 0,
        attempt: null,
        violationCount: 0
      });
    }
    return byKey.get(id);
  };
  for (const row of session.rows) {
    const entry = ensure(row.user_id, row.participant);
    entry.sekolah = row.sekolah || entry.sekolah;
    entry.kelas = row.kelas ?? entry.kelas;
    entry.mapels.push({
      mapel: row.mapel,
      total: Number(row.total ?? 0),
      correct: Number(row.correct ?? 0),
      wrong: Number(row.wrong ?? 0),
      score: Number(row.score ?? 0)
    });
    entry.correct += Number(row.correct ?? 0);
    entry.total += Number(row.total ?? 0);
  }
  for (const att of session.attempts) {
    const entry = ensure(att.participant_id, att.participant);
    entry.attempt = att;
    entry.sekolah = att.sekolah || entry.sekolah;
    entry.kelas = att.kelas ?? entry.kelas;
  }
  for (const violation of session.violations) {
    const entry = byKey.get(String(violation.participant_id));
    if (entry) entry.violationCount += 1;
  }
  for (const entry of byKey.values()) {
    if (entry.violationCount === 0 && entry.attempt) {
      entry.violationCount = Number(entry.attempt.violation_count ?? 0);
    }
    entry.score = entry.attempt
      ? Number(entry.attempt.score ?? 0)
      : entry.total > 0
        ? (entry.correct / entry.total) * 100
        : 0;
  }
  return [...byKey.values()];
}

function scoreBuckets(merged) {
  const buckets = [
    { label: '80–100', min: 80, max: 100, count: 0, barClass: 'bg-emerald-500' },
    { label: '60–79', min: 60, max: 79.99, count: 0, barClass: 'bg-amber-500' },
    { label: '40–59', min: 40, max: 59.99, count: 0, barClass: 'bg-rose-400' },
    { label: '0–39', min: 0, max: 39.99, count: 0, barClass: 'bg-rose-600' }
  ];
  for (const entry of merged) {
    const bucket = buckets.find((b) => entry.score >= b.min && entry.score <= b.max);
    if (bucket) bucket.count += 1;
  }
  return buckets;
}

function uniqueTryouts(sessions) {
  const seen = new Set();
  return sessions
    .map((session) => tryoutLabel(session))
    .filter((name) => {
      if (!name || name === '—' || seen.has(name)) return false;
      seen.add(name);
      return true;
    })
    .sort((a, b) => String(a).localeCompare(String(b), 'id-ID'))
    .map((name) => ({ value: name, label: name }));
}

export default function TryoutReport() {
  const [filterSessions, setFilterSessions] = useState([]);
  const [reportSessions, setReportSessions] = useState([]);
  const [jenjangs, setJenjangs] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState('');
  const [appliedSessionId, setAppliedSessionId] = useState('');
  const [jenjangId, setJenjangId] = useState('');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [downloadTryout, setDownloadTryout] = useState('');
  const [report, setReport] = useState({ summary: [], details: [], attempts: [], violations: [] });
  const [answerDetail, setAnswerDetail] = useState(null);
  const [answerRows, setAnswerRows] = useState(null);
  const [answerLoading, setAnswerLoading] = useState(false);
  const [answerError, setAnswerError] = useState('');
  const [error, setError] = useToastedState('error');
  const [downloading, setDownloading] = useState(false);
  const [openViolations, setOpenViolations] = useState({});
  const [participantSearch, setParticipantSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [sortMode, setSortMode] = useState('score');
  const [collapsedSessions, setCollapsedSessions] = useState({});

  useEffect(() => {
    let active = true;
    Promise.all([getTryoutSessions({ jenjang_id: jenjangId || null }), getJenjangs()])
      .then(([sessions, jenjangData]) => {
        if (!active) return;
        setReportSessions(sessions.sessions ?? []);
        setJenjangs(jenjangData.jenjangs ?? []);
      })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [jenjangId]);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    getTryoutSessions({ search: debouncedSearch, jenjang_id: jenjangId || null })
      .then((data) => { if (active) setFilterSessions(data.sessions ?? []); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [debouncedSearch, jenjangId]);

  useEffect(() => {
    let active = true;
    getTryoutReport(appliedSessionId || null, jenjangId || null)
      .then((data) => {
        if (!active) return;
        setReport({
          summary: data.summary,
          details: data.details ?? [],
          attempts: data.attempts ?? [],
          violations: data.violations ?? []
        });
      })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [appliedSessionId, jenjangId]);

  async function handleDownload() {
    setError('');
    setDownloading(true);
    try {
      const name = downloadTryout.trim();
      const blob = await downloadTryoutReportExcel(
        appliedSessionId || null,
        name || null,
        jenjangId || null
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `laporan-tryout-${name.replace(/[\\/:*?"<>|]/g, '-') || 'semua'}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setDownloadOpen(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  }

  function toggleViolations(id) {
    setOpenViolations((current) => ({ ...current, [id]: !current[id] }));
  }

  async function openAnswers(session, entry) {
    setAnswerDetail({ session, entry });
    setAnswerRows(null);
    setAnswerError('');
    setAnswerLoading(true);
    try {
      const data = await getTryoutReport(session.id, jenjangId || null, entry.key);
      const rows = (data.details ?? [])
        .filter((row) => String(row.session_id) === String(session.id) && String(row.user_id) === String(entry.key))
        .sort((a, b) => (a.position ?? Number.MAX_SAFE_INTEGER) - (b.position ?? Number.MAX_SAFE_INTEGER)
          || Number(a.question_id ?? 0) - Number(b.question_id ?? 0));
      setAnswerRows(rows);
    } catch (err) {
      setAnswerError(err.message);
    } finally {
      setAnswerLoading(false);
    }
  }

  const tryoutOptions = useMemo(() => uniqueTryouts(reportSessions), [reportSessions]);
  const sessionOptions = useMemo(() => {
    const options = filterSessions.map((session) => ({
      value: session.id,
      label: sessionLabel(session)
    }));
    const selected = filterSessions.find((session) => session.id === selectedSessionId)
      ?? reportSessions.find((session) => session.id === selectedSessionId);
    if (selected && !options.some((option) => option.value === selected.id)) {
      options.unshift({ value: selected.id, label: sessionLabel(selected) });
    }
    return options;
  }, [filterSessions, reportSessions, selectedSessionId]);

  const groupedSessions = reportSessions.map((session) => ({
    ...session,
    rows: report.summary.filter((row) => row.session_id === session.id),
    details: (report.details ?? []).filter((row) => row.session_id === session.id),
    attempts: report.attempts.filter((row) => row.session_id === session.id),
    violations: report.violations.filter((row) => row.session_id === session.id)
  })).filter((session) => session.rows.length || session.attempts.length || session.is_active);
  const { pagedRows: pagedSessions, pagination } = usePagination(groupedSessions, 'vobs:page-size:tryout-report');

  const appliedSession = appliedSessionId
    ? (reportSessions.find((s) => String(s.id) === String(appliedSessionId))
      ?? filterSessions.find((s) => String(s.id) === String(appliedSessionId)))
    : null;
  const appliedJenjang = jenjangs.find((j) => String(j.id) === String(jenjangId));
  const downloadNameNeedle = downloadTryout.trim().toLowerCase();
  const downloadPreviewSessions = groupedSessions.filter((s) => (
    (!appliedSessionId || String(s.id) === String(appliedSessionId))
    && (!downloadNameNeedle || String(s.event_name || s.name || '').toLowerCase().includes(downloadNameNeedle))
  ));
  const downloadPreviewRows = downloadPreviewSessions.reduce((sum, s) => sum + s.rows.length, 0);

  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Laporan Tryout</h1>
          <p className="text-sm text-muted-foreground">
            Sesi tryout dan rekap jumlah benar, salah, serta skor per siswa dan mapel.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={() => setDownloadOpen(true)}>
          Unduh Excel
        </Button>
      </div>
      <Card>
        <CardHeader><CardTitle className="text-base">Filter Laporan Tryout</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] md:items-end">
            <div className="space-y-1.5">
              <Label htmlFor="tryout-report-search">Cari tryout</Label>
              <Combobox
                id="tryout-report-search"
                value={search}
                onChange={setSearch}
                options={tryoutOptions}
                placeholder="Cari tryout"
                allowFreeText
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tryout-report-jenjang">Jenjang</Label>
              <SelectNative id="tryout-report-jenjang" value={jenjangId}
                onChange={(event) => setJenjangId(event.target.value)}>
                <option value="">Semua jenjang</option>
                {jenjangs.map((jenjang) => (
                  <option key={jenjang.id} value={jenjang.id}>{jenjang.kode}</option>
                ))}
              </SelectNative>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tryout-report-session">Sesi tryout</Label>
              <SelectNative id="tryout-report-session" value={selectedSessionId}
                onChange={(event) => setSelectedSessionId(event.target.value)}>
                <option value="">Semua sesi</option>
                {sessionOptions.map((session) => (
                  <option key={session.value} value={session.value}>{session.label}</option>
                ))}
              </SelectNative>
            </div>
            <Button type="button" onClick={() => {
              setError('');
              setAppliedSessionId(selectedSessionId);
            }}>
              Cari/Filter
            </Button>
          </div>
          <div className="mt-4 grid gap-4 border-t pt-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="tryout-report-participant">Cari peserta</Label>
              <Input
                id="tryout-report-participant"
                value={participantSearch}
                onChange={(event) => setParticipantSearch(event.target.value)}
                placeholder="Nama atau sekolah peserta"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tryout-report-status">Status CBT</Label>
              <SelectNative id="tryout-report-status" value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}>
                <option value="all">Semua status</option>
                <option value="submitted">Sudah submit</option>
                <option value="pending">Belum selesai</option>
                <option value="violations">Ada pelanggaran</option>
              </SelectNative>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="tryout-report-sort">Urutkan peserta</Label>
              <SelectNative id="tryout-report-sort" value={sortMode}
                onChange={(event) => setSortMode(event.target.value)}>
                <option value="score">Skor tertinggi</option>
                <option value="name">Nama A–Z</option>
              </SelectNative>
            </div>
          </div>
        </CardContent>
      </Card>

      <Dialog open={downloadOpen} onClose={() => setDownloadOpen(false)} title="Unduh Laporan Tryout" size="md">
        <div className="space-y-5">
          <p className="text-sm text-muted-foreground">
            File XLSX berisi rekap per peserta dan mapel: jumlah soal, benar/salah, nilai, status CBT, dan pelanggaran.
          </p>

          <div className="space-y-1.5">
            <Label htmlFor="tryout-report-name">Nama tryout</Label>
            <Combobox
              id="tryout-report-name"
              value={downloadTryout}
              onChange={setDownloadTryout}
              options={tryoutOptions}
              placeholder="Semua tryout"
              allowFreeText
            />
            <p className="text-xs text-muted-foreground">
              Kosongkan untuk mengunduh semua tryout, atau ketik sebagian nama untuk menyaring (mis. “SIMULASI”).
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 rounded-md border bg-muted/30 p-3 text-sm">
            <div>
              <span className="block text-xs text-muted-foreground">Sesi terpilih</span>
              <span className="font-medium">{appliedSession ? sessionLabel(appliedSession) : 'Semua sesi'}</span>
            </div>
            <div>
              <span className="block text-xs text-muted-foreground">Jenjang</span>
              <span className="font-medium">{appliedJenjang?.kode ?? 'Semua jenjang'}</span>
            </div>
            <div>
              <span className="block text-xs text-muted-foreground">Tryout diunduh</span>
              <span className="font-medium">{downloadTryout.trim() || 'Semua tryout'}</span>
            </div>
            <div>
              <span className="block text-xs text-muted-foreground">Perkiraan isi</span>
              <span className="font-medium">{downloadPreviewSessions.length} sesi • {downloadPreviewRows} baris nilai</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 border-t pt-4">
            <Button type="button" variant="outline" onClick={() => setDownloadOpen(false)}>Batal</Button>
            <Button type="button" onClick={handleDownload} disabled={downloading}>
              {downloading ? 'Mengunduh…' : 'Unduh laporan'}
            </Button>
          </div>
        </div>
      </Dialog>

      <Dialog open={Boolean(answerDetail)} onClose={() => setAnswerDetail(null)}
        title={answerDetail ? `Detail Jawaban — ${answerDetail.entry.participant}` : 'Detail Jawaban'} size="lg">
        {answerDetail && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <Badge variant="outline">{sessionLabel(answerDetail.session)}</Badge>
              {answerDetail.entry.sekolah && <span className="text-muted-foreground">{answerDetail.entry.sekolah}</span>}
              {answerDetail.entry.kelas != null && <span className="text-muted-foreground">Kelas {answerDetail.entry.kelas}</span>}
              <span className="font-medium">Skor {Number(answerDetail.entry.score ?? 0).toFixed(1)}</span>
              <span className="text-muted-foreground">{answerDetail.entry.correct}/{answerDetail.entry.total} benar</span>
            </div>
            {answerLoading && <p className="text-sm text-muted-foreground">Memuat detail jawaban…</p>}
            {answerError && <p className="text-sm text-rose-700">{answerError}</p>}
            {!answerLoading && !answerError && (!answerRows?.length ? (
              <p className="text-sm text-muted-foreground">Belum ada jawaban tersimpan untuk peserta ini pada sesi ini.</p>
            ) : (
              <div className="space-y-3">
                {answerRows.map((row, idx) => (
                  <div key={`${row.question_id}-${idx}`}
                    className={`space-y-2 rounded-md border p-3 ${row.is_correct ? 'border-emerald-300 bg-emerald-50/40' : 'border-rose-300 bg-rose-50/40'}`}>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">
                        Soal {idx + 1}{row.position != null ? ` (urutan ${Number(row.position) + 1})` : ''} • {row.mapel}
                      </span>
                      <Badge variant={row.is_correct ? 'default' : 'destructive'}>{row.is_correct ? 'Benar' : 'Salah'}</Badge>
                    </div>
                    <p className="whitespace-pre-wrap text-sm leading-relaxed">{row.question}</p>
                    {row.image_url && (
                      <img src={row.image_url} alt="Gambar soal" className="max-h-64 w-auto rounded-md border object-contain" />
                    )}
                    {row.statement_details?.length > 0 ? (
                      <div className="space-y-1.5">
                        {row.statement_details.map((st, i) => (
                          <div key={st.statement_id ?? i} className="rounded border bg-background p-2 text-sm">
                            <p className="whitespace-pre-wrap">{st.position ?? i + 1}. {st.statement}</p>
                            <p className="mt-1 text-xs text-muted-foreground">
                              Jawaban peserta: <strong className="text-foreground">{st.user_answer ? 'Benar' : 'Salah'}</strong>
                              {' • '}Kunci: <strong className="text-foreground">{st.correct_answer ? 'Benar' : 'Salah'}</strong>
                            </p>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="rounded border bg-background p-2 text-sm">
                          <span className="block text-xs text-muted-foreground">Jawaban Peserta</span>
                          <span className="font-medium whitespace-pre-wrap">{formatAnswerValue(row.user_answer)}</span>
                        </div>
                        <div className="rounded border bg-background p-2 text-sm">
                          <span className="block text-xs text-muted-foreground">Kunci Jawaban</span>
                          <span className="font-medium whitespace-pre-wrap">{formatAnswerValue(row.correct_answer)}</span>
                        </div>
                      </div>
                    )}
                    {row.explanation && (
                      <p className="whitespace-pre-wrap text-xs text-muted-foreground">
                        <span className="font-semibold text-foreground">Pembahasan:</span> {row.explanation}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            ))}
          </div>
        )}
      </Dialog>

      {groupedSessions.length === 0 && (
        <Card>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground">Belum ada sesi dengan submission. Minta peserta mengirim jawaban.</p>
          </CardContent>
        </Card>
      )}

      {pagedSessions.map((session, sessionIndex) => {
        const merged = buildMergedRows(session);
        const isCollapsed = collapsedSessions[session.id] ?? sessionIndex !== 0;
        const scores = merged.map((entry) => entry.score);
        const avgScore = scores.length ? scores.reduce((sum, value) => sum + value, 0) / scores.length : 0;
        const maxScore = scores.length ? Math.max(...scores) : 0;
        const minScore = scores.length ? Math.min(...scores) : 0;
        const rankByKey = new Map(
          [...merged]
            .sort((a, b) => b.score - a.score || a.participant.localeCompare(b.participant, 'id-ID'))
            .map((entry, index) => [entry.key, index + 1])
        );
        const needle = participantSearch.trim().toLowerCase();
        const visible = merged.filter((entry) => {
          const matchesSearch = !needle
            || entry.participant.toLowerCase().includes(needle)
            || (entry.sekolah || '').toLowerCase().includes(needle);
          if (!matchesSearch) return false;
          if (statusFilter === 'submitted') return entry.attempt?.status === 'submitted';
          if (statusFilter === 'pending') return entry.attempt?.status !== 'submitted';
          if (statusFilter === 'violations') return entry.violationCount > 0;
          return true;
        });
        const displayed = [...visible].sort((a, b) => (sortMode === 'name'
          ? a.participant.localeCompare(b.participant, 'id-ID')
          : b.score - a.score || a.participant.localeCompare(b.participant, 'id-ID')));
        const buckets = scoreBuckets(merged);
        const maxBucket = Math.max(1, ...buckets.map((bucket) => bucket.count));

        return (
        <Card key={session.id}>
          <CardHeader className="flex-row items-start gap-2 space-y-0">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-base">{session.name}</CardTitle>
                <Badge variant="secondary">{displayDate(session.session_date)}</Badge>
                {session.violations.length > 0 && (
                  <Badge className="bg-rose-100 text-rose-800 hover:bg-rose-100">{session.violations.length} pelanggaran</Badge>
                )}
              </div>
              {merged.length > 0 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  {merged.length} peserta • rata-rata {avgScore.toFixed(1)} • tertinggi {maxScore.toFixed(1)} • terendah {minScore.toFixed(1)}
                </p>
              )}
            </div>
            <Button type="button" variant="outline" size="sm"
              onClick={() => setCollapsedSessions((current) => ({ ...current, [session.id]: !isCollapsed }))}>
              {isCollapsed ? 'Detail' : 'Tutup'}
              {isCollapsed ? <ChevronDown className="ml-1 h-4 w-4" /> : <ChevronUp className="ml-1 h-4 w-4" />}
            </Button>
          </CardHeader>
          {!isCollapsed && (
          <CardContent>
            {merged.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada jawaban pada sesi ini.</p>
            ) : (
              <div className="space-y-5">
                <div className="rounded-md border bg-muted/20 p-3">
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Distribusi skor peserta</p>
                  <div className="space-y-1.5">
                    {buckets.map((bucket) => (
                      <div key={bucket.label} className="flex items-center gap-2 text-xs">
                        <span className="w-14 shrink-0 text-muted-foreground">{bucket.label}</span>
                        <div className="h-3 flex-1 overflow-hidden rounded bg-muted">
                          <div className={`h-full ${bucket.barClass}`} style={{ width: `${(bucket.count / maxBucket) * 100}%` }} />
                        </div>
                        <span className="w-8 text-right font-medium">{bucket.count}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {displayed.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Tidak ada peserta yang cocok dengan filter.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>#</TableHead>
                          <TableHead>Peserta</TableHead>
                          <TableHead>Mapel • Benar/Salah</TableHead>
                          <TableHead>Nilai</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Durasi</TableHead>
                          <TableHead>Pelanggaran</TableHead>
                          <TableHead>Detail Jawaban</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {displayed.map((entry) => (
                          <TableRow key={entry.key}>
                            <TableCell>{rankByKey.get(entry.key)}</TableCell>
                            <TableCell>
                              <div className="font-medium">{entry.participant}</div>
                              <div className="text-xs text-muted-foreground">
                                {[entry.sekolah || '—', entry.kelas != null ? `Kelas ${entry.kelas}` : null].filter(Boolean).join(' • ')}
                              </div>
                            </TableCell>
                            <TableCell>
                              {entry.mapels.length > 0 ? entry.mapels.map((m) => (
                                <div key={m.mapel} className="whitespace-nowrap text-xs">{m.mapel}: {m.correct}/{m.total} benar</div>
                              )) : '—'}
                            </TableCell>
                            <TableCell>
                              <strong className={scoreTextClass(entry.score)}>{entry.score.toFixed(1)}</strong>
                              <div className="mt-1 h-1.5 w-16 overflow-hidden rounded bg-muted">
                                <div className={`h-full ${scoreBarClass(entry.score)}`} style={{ width: `${Math.min(100, Math.max(0, entry.score))}%` }} />
                              </div>
                            </TableCell>
                            <TableCell>
                              {entry.attempt ? (
                                <Badge variant={entry.attempt.status === 'submitted' ? 'default' : 'secondary'}>{entry.attempt.status}</Badge>
                              ) : <span className="text-muted-foreground">—</span>}
                            </TableCell>
                            <TableCell
                              className="whitespace-nowrap"
                              title={entry.attempt ? `Mulai ${displayDateTime(entry.attempt.started_at)} • Deadline ${displayDateTime(entry.attempt.deadline_at)} • Selesai ${displayDateTime(entry.attempt.submitted_at)}` : undefined}
                            >
                              {entry.attempt ? formatDuration(entry.attempt.started_at, entry.attempt.submitted_at) : '—'}
                            </TableCell>
                            <TableCell>
                              {entry.violationCount > 0 ? (
                                <button type="button" className="font-semibold text-rose-700 hover:underline"
                                  onClick={() => setOpenViolations((current) => ({ ...current, [session.id]: true }))}>
                                  {entry.violationCount}
                                </button>
                              ) : <span className="text-muted-foreground">0</span>}
                            </TableCell>
                            <TableCell>
                              {entry.total > 0 ? (
                                <Button type="button" variant="link" size="sm" className="whitespace-nowrap px-0"
                                  onClick={() => openAnswers(session, entry)}>
                                  Lihat Jawaban
                                </Button>
                              ) : <span className="text-muted-foreground">—</span>}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}

                {session.violations.length > 0 && (
                  <div>
                    <div className="mb-2 flex justify-end">
                      <Button type="button" variant="link" size="sm" onClick={() => toggleViolations(session.id)}>
                        {openViolations[session.id] ? 'Tutup detail' : 'Lihat detail'}
                      </Button>
                    </div>
                    {openViolations[session.id] && (
                      <div>
                        <h3 className="mb-2 text-sm font-semibold">Log Pelanggaran</h3>
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Waktu</TableHead>
                              <TableHead>Peserta</TableHead>
                              <TableHead>Jenis</TableHead>
                              <TableHead>Detail</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {session.violations.map((row) => (
                              <TableRow key={row.id}>
                                <TableCell>{displayDateTime(row.created_at)}</TableCell>
                                <TableCell>{row.participant ?? `#${row.participant_id}`}</TableCell>
                                <TableCell>{row.violation_type}</TableCell>
                                <TableCell>{JSON.stringify(row.detail ?? {})}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </CardContent>
          )}
        </Card>
        );
      })}
      <Pagination {...pagination} />
    </>
  );
}
