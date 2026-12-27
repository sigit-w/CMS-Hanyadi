import { useEffect, useMemo, useState } from 'react';
import {
  assignRemedial,
  downloadStudentProgress,
  getJenjangs,
  getRemedialRecommendations,
  getStudentProgress,
  getStudentProgressBenchmark,
  getStudentProgressCohort,
  getStudentProgressStudents
} from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Combobox } from '@/components/ui/combobox';
import { SelectNative } from '@/components/ui/select-native';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pagination } from '@/components/ui/pagination';
import { useToastedState } from '@/components/ui/toast';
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

const DIFFICULTY_LABELS = {
  easy: 'Mudah',
  medium: 'Sedang',
  hard: 'Sulit',
  unknown: 'Lainnya'
};

const MAPEL_PALETTE = ['#2563eb', '#16a34a', '#d97706', '#dc2626', '#9333ea', '#0891b2', '#db2777', '#65a30d'];

function TrendChart({ trend, series }) {
  const width = 720;
  const height = 220;
  const pad = { top: 18, right: 16, bottom: 30, left: 38 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const xAt = (index) => (trend.length === 1
    ? pad.left + innerW / 2
    : pad.left + (index / (trend.length - 1)) * innerW);
  const yAt = (score) => pad.top + innerH - (Math.min(100, Math.max(0, score)) / 100) * innerH;
  const labelEvery = Math.max(1, Math.ceil(trend.length / 8));
  const totalPoints = series.reduce((sum, s) => sum + s.points.length, 0);
  const showLabels = totalPoints <= 20;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Grafik tren skor per sesi berdasarkan mapel">
      {[0, 25, 50, 75, 100].map((value) => (
        <g key={value}>
          <line x1={pad.left} x2={width - pad.right} y1={yAt(value)} y2={yAt(value)} stroke="currentColor" strokeOpacity="0.12" />
          <text x={pad.left - 6} y={yAt(value) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.6">{value}</text>
        </g>
      ))}
      {series.map((s) => (s.points.length > 1 ? (
        <polyline
          key={s.label}
          points={s.points.map((point) => `${xAt(point.index)},${yAt(point.score)}`).join(' ')}
          fill="none"
          stroke={s.color}
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      ) : null))}
      {series.map((s) => s.points.map((point) => (
        <g key={`${s.label}-${point.index}`}>
          <circle cx={xAt(point.index)} cy={yAt(point.score)} r="4.5" fill={s.color}>
            <title>{`${displayDate(point.session_date)} — ${point.session_name ?? ''} (${s.label}): ${Number(point.score).toFixed(1)}`}</title>
          </circle>
          {showLabels && (
            <text x={xAt(point.index)} y={yAt(point.score) - 9} textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">
              {Number(point.score).toFixed(1)}
            </text>
          )}
        </g>
      )))}
      {trend.map((point, index) => (index % labelEvery === 0 ? (
        <text key={point.session_id} x={xAt(index)} y={height - 8} textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.6">
          {displayDate(point.session_date).slice(5)}
        </text>
      ) : null))}
    </svg>
  );
}

function MasteryBars({ rows, labelOf }) {
  if (!rows.length) return <p className="text-sm text-muted-foreground">Belum ada data.</p>;
  return (
    <div className="space-y-2.5">
      {rows.map((row) => {
        const pct = Number(row.pct ?? 0);
        return (
          <div key={labelOf(row)} className="flex items-center gap-3 text-sm">
            <span className="w-36 shrink-0 truncate" title={labelOf(row)}>{labelOf(row)}</span>
            <div className="h-2.5 flex-1 overflow-hidden rounded bg-muted">
              <div className={`h-full ${scoreBarClass(pct)}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }} />
            </div>
            <span className={`w-24 shrink-0 text-right text-xs ${scoreTextClass(pct)}`}>
              <strong>{pct.toFixed(1)}%</strong> <span className="text-muted-foreground">({row.correct}/{row.total})</span>
            </span>
          </div>
        );
      })}
    </div>
  );
}

function trendLabel(delta) {
  if (delta == null) return '—';
  const value = Number(delta);
  if (value > 0) return `▲ ${value.toFixed(1)}`;
  if (value < 0) return `▼ ${Math.abs(value).toFixed(1)}`;
  return '➔ 0,0';
}

function trendClass(delta) {
  if (delta == null) return 'text-muted-foreground';
  if (Number(delta) > 0) return 'text-emerald-700';
  if (Number(delta) < 0) return 'text-rose-700';
  return 'text-muted-foreground';
}

function buildAutoNotes(detail) {
  if (!detail) return [];
  const notes = [];
  const { summary, mastery_mapel: masteryMapel, mastery_difficulty: masteryDifficulty, weak_topics_by_mapel: weakTopicsByMapel } = detail;

  // Fase 6az: sebutkan semua topik lemah untuk setiap mapel, bukan hanya mapel terlemah.
  if (Array.isArray(weakTopicsByMapel) && weakTopicsByMapel.length) {
    for (const group of weakTopicsByMapel) {
      const topics = group.topics ?? [];
      if (!topics.length) continue;
      const shown = topics.slice(0, 5)
        .map((topic) => `${topic.topic} (${Number(topic.pct).toFixed(1)}% dari ${topic.total} soal)`)
        .join(', ');
      const extra = topics.length > 5 ? `, dan ${topics.length - 5} topik lain di bawah 60%` : '';
      notes.push(`Mapel ${group.mapel} — topik yang perlu ditingkatkan: ${shown}${extra}.`);
    }
  } else {
    const mapelCandidates = (masteryMapel ?? []).filter((row) => Number(row.total ?? 0) >= 5);
    if (mapelCandidates.length) {
      const weakest = [...mapelCandidates].sort((a, b) => Number(a.pct) - Number(b.pct))[0];
      notes.push(`Mapel terlemah: ${weakest.mapel} (${Number(weakest.pct).toFixed(1)}% dari ${weakest.total} soal) — pertimbangkan latihan tambahan untuk mapel ini.`);
    }
  }

  const byDifficulty = new Map((masteryDifficulty ?? []).map((row) => [row.difficulty, row]));
  const easy = byDifficulty.get('easy');
  const hard = byDifficulty.get('hard');
  if (easy && hard && Number(easy.pct) - Number(hard.pct) >= 30) {
    notes.push(`Skor turun jauh di soal sulit (${Number(hard.pct).toFixed(1)}%) dibanding soal mudah (${Number(easy.pct).toFixed(1)}%) — fokuskan latihan soal bertahap (sedang ke sulit).`);
  }

  if (summary?.score_trend != null && Number(summary.score_trend) <= -5) {
    notes.push(`Tren menurun ${Math.abs(Number(summary.score_trend)).toFixed(1)} poin dari sesi sebelumnya — cek kembali materi sesi terakhir.`);
  } else if (summary?.score_trend != null && Number(summary.score_trend) >= 5) {
    notes.push(`Tren membaik ${Number(summary.score_trend).toFixed(1)} poin dari sesi sebelumnya.`);
  }

  if (Number(summary?.violation_total ?? 0) >= 3) {
    notes.push(`Pelanggaran berulang tercatat ${summary.violation_total} kali — perlu perhatian terhadap kedisiplinan ujian.`);
  }

  return notes.length ? notes : ['Belum ada catatan khusus dari data saat ini.'];
}

export default function StudentProgressReport() {
  const [mode, setMode] = useState('detail');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [jenjangId, setJenjangId] = useState('');
  const [kelas, setKelas] = useState('');
  const [jenjangs, setJenjangs] = useState([]);
  const [studentOptions, setStudentOptions] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [benchmark, setBenchmark] = useState(null);
  const [cohort, setCohort] = useState([]);
  const [cohortSort, setCohortSort] = useState('recent');
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useToastedState('error');
  const [remedial, setRemedial] = useState(null);
  const [remedialAssigning, setRemedialAssigning] = useState(false);
  const [remedialResult, setRemedialResult] = useState(null);
  const { pagedRows: pagedCohort, pagination: cohortPagination } = usePagination(cohort, 'vobs:page-size:student-progress-cohort');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    getJenjangs().then((data) => setJenjangs(data.jenjangs ?? [])).catch((err) => setError(err.message));
  }, []);

  useEffect(() => {
    if (!debouncedSearch && !jenjangId && !kelas) {
      setStudentOptions([]);
      return undefined;
    }
    let active = true;
    getStudentProgressStudents(debouncedSearch || null, jenjangId || null, kelas || null)
      .then((data) => {
        if (!active) return;
        setStudentOptions((data.students ?? []).map((student) => ({
          value: String(student.id),
          label: [student.nama, student.sekolah, student.jenjang_kode ? `(${student.jenjang_kode})` : null]
            .filter(Boolean)
            .join(' — ')
        })));
      })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [debouncedSearch, jenjangId, kelas]);

  useEffect(() => {
    if (mode !== 'cohort') return undefined;
    let active = true;
    getStudentProgressCohort({
      search: debouncedSearch || null,
      jenjangId: jenjangId || null,
      kelas: kelas || null,
      sort: cohortSort
    })
      .then((data) => { if (active) setCohort(data.cohort ?? []); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [mode, debouncedSearch, jenjangId, kelas, cohortSort]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      setBenchmark(null);
      return undefined;
    }
    let active = true;
    getStudentProgress(selectedId)
      .then((data) => { if (active) setDetail(data.progress); })
      .catch((err) => { if (active) setError(err.message); });
    getStudentProgressBenchmark(selectedId)
      .then((data) => { if (active) setBenchmark(data.benchmark); })
      .catch((err) => { if (active) setError(err.message); });
    setRemedial(null);
    setRemedialResult(null);
    getRemedialRecommendations(selectedId)
      .then((data) => { if (active) setRemedial(data); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [selectedId]);

  const pickerOptions = useMemo(() => {
    if (!selectedId) return studentOptions;
    if (studentOptions.some((option) => String(option.value) === String(selectedId))) return studentOptions;
    const person = detail?.participant;
    const label = person
      ? [person.nama, person.sekolah, person.jenjang_kode ? `(${person.jenjang_kode})` : null].filter(Boolean).join(' — ')
      : `Siswa #${selectedId}`;
    return [{ value: String(selectedId), label }, ...studentOptions];
  }, [studentOptions, selectedId, detail]);

  async function handleAssignRemedial() {
    if (!selectedId) return;
    setRemedialAssigning(true);
    setError('');
    try {
      const data = await assignRemedial(selectedId);
      setRemedialResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setRemedialAssigning(false);
    }
  }

  async function handleDownload() {
    if (!selectedId) return;
    setDownloading(true);
    setError('');
    try {
      const blob = await downloadStudentProgress(selectedId);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `progres-${(detail?.participant?.nama || 'siswa').replace(/[\\/:*?"<>|]/g, '-').toLowerCase().replace(/\s+/g, '-')}.xlsx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setDownloading(false);
    }
  }

  const participant = detail?.participant;
  const summary = detail?.summary;
  const kpis = useMemo(() => (detail ? [
    { label: 'Total tryout diikuti', value: `${summary.total_sessions} sesi` },
    { label: 'Total soal dijawab', value: `${summary.total_questions}` },
    { label: 'Persentase benar', value: `${Number(summary.pct_correct).toFixed(1)}%` },
    { label: 'Rata-rata skor sesi', value: Number(summary.avg_session_score).toFixed(1) },
    { label: 'Skor terakhir', value: summary.last_session_score == null ? '—' : Number(summary.last_session_score).toFixed(1) },
    { label: 'Total pelanggaran', value: `${summary.violation_total}` }
  ] : []), [detail]);

  const autoNotes = useMemo(() => buildAutoNotes(detail), [detail]);

  const chartSeries = useMemo(() => {
    if (!detail?.trend?.length || !detail?.history?.length) return [];
    const order = new Map(detail.trend.map((point, index) => [String(point.session_id), index]));
    const byMapel = new Map();
    for (const row of detail.history) {
      const index = order.get(String(row.session_id));
      if (index === undefined) continue;
      if (!byMapel.has(row.mapel)) byMapel.set(row.mapel, []);
      byMapel.get(row.mapel).push({
        index,
        score: Number(row.score ?? 0),
        session_name: row.session_name,
        session_date: row.session_date
      });
    }
    return [...byMapel.entries()]
      .sort(([a], [b]) => a.localeCompare(b, 'id-ID'))
      .map(([label, points], index) => ({
        label,
        color: MAPEL_PALETTE[index % MAPEL_PALETTE.length],
        points: points.sort((a, b) => a.index - b.index)
      }));
  }, [detail]);

  function openStudent(id) {
    setSelectedId(String(id));
    setMode('detail');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Progres Siswa</h1>
          <p className="text-sm text-muted-foreground">
            Riwayat dan perkembangan hasil tryout per siswa sepanjang waktu.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={handleDownload} disabled={!selectedId || downloading}>
          {downloading ? 'Mengunduh…' : 'Unduh Excel'}
        </Button>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Filter Siswa</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="student-progress-search">Nama / sekolah</Label>
              <Input
                id="student-progress-search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Ketik nama siswa atau sekolah"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="student-progress-jenjang">Jenjang</Label>
              <SelectNative id="student-progress-jenjang" value={jenjangId}
                onChange={(event) => setJenjangId(event.target.value)}>
                <option value="">Semua jenjang</option>
                {jenjangs.map((jenjang) => (
                  <option key={jenjang.id} value={jenjang.id}>{jenjang.kode} — {jenjang.nama}</option>
                ))}
              </SelectNative>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="student-progress-kelas">Kelas</Label>
              <SelectNative id="student-progress-kelas" value={kelas}
                onChange={(event) => setKelas(event.target.value)}>
                <option value="">Semua kelas</option>
                {Array.from({ length: 12 }, (_, i) => i + 1).map((value) => (
                  <option key={value} value={value}>Kelas {value}</option>
                ))}
              </SelectNative>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Filter berlaku untuk daftar pilihan siswa dan daftar kohort. Saring berdasarkan jenjang dan kelas agar daftar tetap singkat saat jumlah siswa banyak.
          </p>
        </CardContent>
      </Card>

      <div className="flex gap-2 border-b" role="tablist">
        <button type="button" role="tab" aria-selected={mode === 'detail'}
          className={`px-4 py-2 text-sm font-medium ${mode === 'detail' ? 'border-b-2 border-primary' : 'text-muted-foreground'}`}
          onClick={() => setMode('detail')}>
          Detail Siswa
        </button>
        <button type="button" role="tab" aria-selected={mode === 'cohort'}
          className={`px-4 py-2 text-sm font-medium ${mode === 'cohort' ? 'border-b-2 border-primary' : 'text-muted-foreground'}`}
          onClick={() => setMode('cohort')}>
          Daftar Kohort
        </button>
      </div>

      {mode === 'detail' && (
        <>
          <Card>
            <CardContent className="pt-6">
              <div className="max-w-xl space-y-1.5">
                <Label htmlFor="student-progress-picker">Pilih siswa (sudah mengikuti tryout)</Label>
                <Combobox
                  id="student-progress-picker"
                  value={selectedId}
                  onChange={setSelectedId}
                  onQueryChange={setSearch}
                  options={pickerOptions}
                  requireQuery
                  placeholder="Ketik nama siswa atau sekolah untuk mencari"
                  emptyMessage="Ketik nama siswa untuk mencari — hasil tampil setelah mengetik"
                />
                <p className="text-xs text-muted-foreground">
                  Pilihan siswa mengikuti filter jenjang/kelas di atas. Mengetik di kotak ini langsung mencari ke server;
                  {studentOptions.length >= 25 ? ' hanya 25 hasil pertama yang ditampilkan, persempit dengan kata kunci atau filter untuk menemukan siswa lainnya.' : ' ubah filter bila siswa yang dicari tidak muncul.'}
                </p>
              </div>
            </CardContent>
          </Card>

          {!detail && (
            <Card>
              <CardContent className="pt-6">
                <p className="text-sm text-muted-foreground">Pilih siswa terlebih dahulu untuk melihat progres tryoutnya.</p>
              </CardContent>
            </Card>
          )}

          {detail && participant && (
            <>
              <Card>
                <CardHeader className="flex-row items-start justify-between gap-2 space-y-0">
                  <div>
                    <CardTitle className="text-base">{participant.nama}</CardTitle>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {[participant.sekolah || '—', participant.kelas != null ? `Kelas ${participant.kelas}` : null, participant.jenjang_nama || participant.jenjang_kode]
                        .filter(Boolean)
                        .join(' • ')}
                    </p>
                  </div>
                  <Badge variant="secondary">Aktif terakhir: {displayDateTime(summary.last_activity_at)}</Badge>
                </CardHeader>
                <CardContent className="space-y-5">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {kpis.map((kpi) => (
                      <div key={kpi.label} className="rounded-md border bg-muted/20 px-4 py-3">
                        <span className="block text-xs text-muted-foreground">{kpi.label}</span>
                        <span className="mt-0.5 block text-xl font-semibold">{kpi.value}</span>
                      </div>
                    ))}
                  </div>
                  <p className="text-sm">
                    <span className="text-muted-foreground">Tren skor: </span>
                    <strong className={trendClass(summary.score_trend)}>{trendLabel(summary.score_trend)}</strong>
                    <span className="text-muted-foreground"> poin dari sesi sebelumnya</span>
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle className="text-base">Remedial Adaptif</CardTitle></CardHeader>
                <CardContent className="space-y-3">
                  {remedialResult ? (
                    <div className="space-y-2 text-sm">
                      <p>
                        Paket remedial <strong>{remedialResult.question_count} soal</strong> berhasil dibuat
                        dari topik: {(remedialResult.weak_topics ?? []).map((row) => row.topic).join(', ') || '—'}.
                      </p>
                      {(remedialResult.sessions ?? []).map((session) => (
                        <p key={session.session_id}>
                          <a className="text-primary underline" href={session.url} target="_blank" rel="noreferrer">
                            {session.mapel_code} — {session.question_count} soal
                          </a>{' '}
                          <span className="text-xs text-muted-foreground">({session.slug})</span>
                        </p>
                      ))}
                      <p className="text-xs text-muted-foreground">Paket berlaku 7 hari. Bagikan tautan sesi kepada peserta.</p>
                    </div>
                  ) : remedial ? (
                    remedial.weak_topics.length ? (
                      <>
                        <div className="flex flex-wrap gap-1">
                          {remedial.weak_topics.map((row) => (
                            <Badge key={`${row.topic}-${row.mapel_code}`} variant="outline">
                              {row.topic} · {row.accuracy_pct}% ({row.correct}/{row.attempts})
                            </Badge>
                          ))}
                        </div>
                        <p className="text-sm">
                          Tersedia <strong>{remedial.questions.length} soal</strong> remedial yang belum pernah dikerjakan siswa ini.
                        </p>
                        <Button type="button" size="sm" disabled={!remedial.questions.length || remedialAssigning}
                          onClick={handleAssignRemedial}>
                          {remedialAssigning ? 'Membuat…' : 'Buat Paket Remedial'}
                        </Button>
                        {!remedial.questions.length && (
                          <p className="text-xs text-muted-foreground">Bank soal belum punya soal lain pada topik lemah ini.</p>
                        )}
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">Belum ada data topik dari tryout yang dinilai — remedial memerlukan soal bertopik.</p>
                    )
                  ) : (
                    <p className="text-sm text-muted-foreground">Memuat rekomendasi remedial…</p>
                  )}
                </CardContent>
              </Card>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle className="text-base">Benchmark Kohort</CardTitle></CardHeader>
                  <CardContent>
                    {benchmark ? (
                      <div className="space-y-2 text-sm">
                        <p>
                          Kohort pembanding: <strong>{benchmark.cohort_label}</strong> ({benchmark.cohort_size} siswa)
                        </p>
                        <p>
                          Rata-rata kohort: <strong>{Number(benchmark.cohort_avg_score).toFixed(1)}</strong>
                          {' • '}Rata-rata siswa ini: <strong>{Number(benchmark.student_avg_score).toFixed(1)}</strong>
                        </p>
                        <p>
                          Siswa ini berada di atas <strong>{benchmark.percentile}%</strong> siswa dalam kohortnya
                          (berdasarkan rata-rata skor per sesi).
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">Benchmark belum tersedia.</p>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader><CardTitle className="text-base">Catatan Otomatis</CardTitle></CardHeader>
                  <CardContent>
                    <ul className="list-disc space-y-1.5 pl-5 text-sm">
                      {autoNotes.map((note) => <li key={note}>{note}</li>)}
                    </ul>
                  </CardContent>
                </Card>
              </div>

              {detail.trend?.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Tren Skor per Sesi</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <TrendChart trend={detail.trend} series={chartSeries} />
                    {chartSeries.length > 1 && (
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
                        {chartSeries.map((s) => (
                          <span key={s.label} className="inline-flex items-center gap-1.5">
                            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                            {s.label}
                          </span>
                        ))}
                      </div>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      Setiap garis adalah satu mapel; setiap titik adalah satu sesi tryout untuk mapel tersebut, diurutkan dari yang paling awal. Arahkan kursor ke titik untuk detail sesi.
                    </p>
                  </CardContent>
                </Card>
              )}

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader><CardTitle className="text-base">Penguasaan per Mapel</CardTitle></CardHeader>
                  <CardContent>
                    <MasteryBars rows={detail.mastery_mapel ?? []} labelOf={(row) => row.mapel} />
                    {Array.isArray(detail.weak_topics_by_mapel) && detail.weak_topics_by_mapel.length > 0 && (
                      <div className="mt-4 space-y-2 border-t pt-3">
                        <p className="text-sm font-medium">Topik perlu ditingkatkan per mapel</p>
                        {detail.weak_topics_by_mapel.map((group) => (
                          <p key={group.mapel_id} className="text-xs text-muted-foreground">
                            <span className="font-medium text-foreground">{group.mapel}:</span>{' '}
                            {(group.topics ?? []).map((topic) => `${topic.topic} (${Number(topic.pct).toFixed(1)}%)`).join(', ')}
                          </p>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader><CardTitle className="text-base">Penguasaan per Tingkat Kesulitan</CardTitle></CardHeader>
                  <CardContent>
                    <MasteryBars rows={detail.mastery_difficulty ?? []} labelOf={(row) => DIFFICULTY_LABELS[row.difficulty] ?? row.difficulty} />
                  </CardContent>
                </Card>
              </div>

              <Card>
                <CardHeader><CardTitle className="text-base">Riwayat per Sesi</CardTitle></CardHeader>
                <CardContent>
                  {detail.history?.length > 0 ? (
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Tanggal</TableHead>
                            <TableHead>Sesi</TableHead>
                            <TableHead>Mapel</TableHead>
                            <TableHead>Soal</TableHead>
                            <TableHead>Benar/Salah</TableHead>
                            <TableHead>Skor</TableHead>
                            <TableHead>Peringkat</TableHead>
                            <TableHead>Status CBT</TableHead>
                            <TableHead>Durasi</TableHead>
                            <TableHead>Pelanggaran</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {detail.history.map((row) => (
                            <TableRow key={`${row.session_id}-${row.mapel_id}`}>
                              <TableCell className="whitespace-nowrap">{displayDate(row.session_date)}</TableCell>
                              <TableCell>
                                <div className="font-medium">{row.session_name}</div>
                                {row.event_name && <div className="text-xs text-muted-foreground">{row.event_name}</div>}
                              </TableCell>
                              <TableCell>{row.mapel}</TableCell>
                              <TableCell>{row.total}</TableCell>
                              <TableCell className="whitespace-nowrap">{row.correct} benar • {row.wrong} salah</TableCell>
                              <TableCell>
                                <strong className={scoreTextClass(Number(row.score ?? 0))}>{Number(row.score ?? 0).toFixed(1)}</strong>
                                <div className="mt-1 h-1.5 w-16 overflow-hidden rounded bg-muted">
                                  <div className={`h-full ${scoreBarClass(Number(row.score ?? 0))}`} style={{ width: `${Math.min(100, Math.max(0, Number(row.score ?? 0)))}%` }} />
                                </div>
                              </TableCell>
                              <TableCell className="whitespace-nowrap">{row.rank}/{row.cohort_size}</TableCell>
                              <TableCell>
                                {row.attempt_status ? (
                                  <Badge variant={row.attempt_status === 'submitted' ? 'default' : 'secondary'}>{row.attempt_status}</Badge>
                                ) : <span className="text-muted-foreground">—</span>}
                              </TableCell>
                              <TableCell className="whitespace-nowrap">
                                {row.duration_minutes == null ? '—' : `${Math.round(Number(row.duration_minutes))} mnt`}
                              </TableCell>
                              <TableCell>
                                {Number(row.violation_count ?? 0) > 0 ? (
                                  <span className="font-semibold text-rose-700">{row.violation_count}</span>
                                ) : <span className="text-muted-foreground">0</span>}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">Siswa ini belum memiliki riwayat jawaban tryout.</p>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </>
      )}

      {mode === 'cohort' && (
        <Card>
          <CardHeader className="flex-row flex-wrap items-end justify-between gap-3 space-y-0">
            <div>
              <CardTitle className="text-base">Daftar Kohort</CardTitle>
              <p className="mt-1 text-xs text-muted-foreground">
                {cohort.length} siswa mengikuti filter. Klik nama siswa untuk membuka detail progresnya.
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="student-progress-cohort-sort">Urutkan</Label>
              <SelectNative id="student-progress-cohort-sort" className="w-48" value={cohortSort}
                onChange={(event) => setCohortSort(event.target.value)}>
                <option value="recent">Terbaru aktif</option>
                <option value="avg_desc">Rata-rata tertinggi</option>
                <option value="last_desc">Skor terakhir tertinggi</option>
                <option value="name">Nama A–Z</option>
              </SelectNative>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {cohort.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada siswa yang cocok dengan filter.</p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nama</TableHead>
                        <TableHead>Sekolah</TableHead>
                        <TableHead>Kelas</TableHead>
                        <TableHead>Jenjang</TableHead>
                        <TableHead>Sesi</TableHead>
                        <TableHead>Soal</TableHead>
                        <TableHead>% Benar</TableHead>
                        <TableHead>Rata-rata</TableHead>
                        <TableHead>Skor Terakhir</TableHead>
                        <TableHead>Tren</TableHead>
                        <TableHead>Pelanggaran</TableHead>
                        <TableHead>Terakhir Aktif</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {pagedCohort.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell>
                            <button type="button" className="font-medium text-primary hover:underline" onClick={() => openStudent(row.id)}>
                              {row.nama}
                            </button>
                          </TableCell>
                          <TableCell>{row.sekolah || '—'}</TableCell>
                          <TableCell>{row.kelas ?? '—'}</TableCell>
                          <TableCell>{row.jenjang_kode || '—'}</TableCell>
                          <TableCell>{row.total_sessions}</TableCell>
                          <TableCell>{row.total_questions}</TableCell>
                          <TableCell>{Number(row.pct_correct).toFixed(1)}%</TableCell>
                          <TableCell>
                            <strong className={scoreTextClass(Number(row.avg_session_score ?? 0))}>
                              {Number(row.avg_session_score ?? 0).toFixed(1)}
                            </strong>
                          </TableCell>
                          <TableCell>{row.last_session_score == null ? '—' : Number(row.last_session_score).toFixed(1)}</TableCell>
                          <TableCell className={trendClass(row.score_trend)}>{trendLabel(row.score_trend)}</TableCell>
                          <TableCell>
                            {Number(row.violation_total ?? 0) > 0 ? (
                              <span className="font-semibold text-rose-700">{row.violation_total}</span>
                            ) : <span className="text-muted-foreground">0</span>}
                          </TableCell>
                          <TableCell className="whitespace-nowrap">{displayDateTime(row.last_activity_at)}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
                <Pagination {...cohortPagination} />
              </>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
