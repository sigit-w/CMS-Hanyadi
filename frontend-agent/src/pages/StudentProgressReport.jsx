import { useEffect, useMemo, useState } from 'react';
import {
  downloadStudentProgress,
  getStudentProgress,
  getStudentProgressStudents
} from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Combobox } from '@/components/ui/combobox';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToastedState } from '@/components/ui/toast';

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

function TrendChart({ trend }) {
  const width = 720;
  const height = 220;
  const pad = { top: 18, right: 16, bottom: 30, left: 38 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const xAt = (index) => (trend.length === 1
    ? pad.left + innerW / 2
    : pad.left + (index / (trend.length - 1)) * innerW);
  const yAt = (score) => pad.top + innerH - (Math.min(100, Math.max(0, score)) / 100) * innerH;
  const points = trend.map((point, index) => `${xAt(index)},${yAt(point.score)}`).join(' ');
  const labelEvery = Math.max(1, Math.ceil(trend.length / 8));

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className="w-full" role="img" aria-label="Grafik tren skor per sesi">
      {[0, 25, 50, 75, 100].map((value) => (
        <g key={value}>
          <line x1={pad.left} x2={width - pad.right} y1={yAt(value)} y2={yAt(value)} stroke="currentColor" strokeOpacity="0.12" />
          <text x={pad.left - 6} y={yAt(value) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity="0.6">{value}</text>
        </g>
      ))}
      {trend.length > 1 && (
        <polyline points={points} fill="none" stroke="var(--primary)" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      )}
      {trend.map((point, index) => (
        <g key={`${point.session_id}-${index}`}>
          <circle cx={xAt(index)} cy={yAt(point.score)} r="4.5" fill="var(--primary)">
            <title>{`${displayDate(point.session_date)} — ${point.session_name ?? ''}: ${Number(point.score).toFixed(1)}`}</title>
          </circle>
          <text x={xAt(index)} y={yAt(point.score) - 9} textAnchor="middle" fontSize="11" fontWeight="600" fill="currentColor">
            {Number(point.score).toFixed(1)}
          </text>
          {index % labelEvery === 0 && (
            <text x={xAt(index)} y={height - 8} textAnchor="middle" fontSize="11" fill="currentColor" opacity="0.6">
              {displayDate(point.session_date).slice(5)}
            </text>
          )}
        </g>
      ))}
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

export default function StudentProgressReport() {
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [studentOptions, setStudentOptions] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [detail, setDetail] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useToastedState('error');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search), 350);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    getStudentProgressStudents(debouncedSearch || null)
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
  }, [debouncedSearch]);

  useEffect(() => {
    if (!selectedId) {
      setDetail(null);
      return undefined;
    }
    let active = true;
    getStudentProgress(selectedId)
      .then((data) => { if (active) setDetail(data.progress); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [selectedId]);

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
  const trendDelta = summary?.score_trend;
  const trendText = trendDelta == null
    ? '—'
    : `${trendDelta > 0 ? '▲' : trendDelta < 0 ? '▼' : '➔'} ${Math.abs(Number(trendDelta)).toFixed(1)} poin dari sesi sebelumnya`;
  const trendClass = trendDelta == null
    ? 'text-muted-foreground'
    : trendDelta > 0 ? 'text-emerald-700' : trendDelta < 0 ? 'text-rose-700' : 'text-muted-foreground';

  const kpis = useMemo(() => (detail ? [
    { label: 'Total tryout diikuti', value: `${summary.total_sessions} sesi` },
    { label: 'Total soal dijawab', value: `${summary.total_questions}` },
    { label: 'Persentase benar', value: `${Number(summary.pct_correct).toFixed(1)}%` },
    { label: 'Rata-rata skor sesi', value: Number(summary.avg_session_score).toFixed(1) },
    { label: 'Skor terakhir', value: summary.last_session_score == null ? '—' : Number(summary.last_session_score).toFixed(1) },
    { label: 'Total pelanggaran', value: `${summary.violation_total}` }
  ] : []), [detail]);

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
        <CardHeader><CardTitle className="text-base">Pilih Siswa</CardTitle></CardHeader>
        <CardContent>
          <div className="max-w-xl space-y-1.5">
            <Label htmlFor="student-progress-picker">Siswa (hanya yang sudah mengikuti tryout)</Label>
            <Combobox
              id="student-progress-picker"
              value={selectedId}
              onChange={setSelectedId}
              options={studentOptions}
              placeholder="Cari nama siswa atau sekolah"
              emptyMessage="Tidak ada siswa yang cocok"
            />
            <p className="text-xs text-muted-foreground">
              Ketik untuk mencari, lalu pilih siswa untuk melihat progresnya.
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
                <strong className={trendClass}>{trendText}</strong>
              </p>
            </CardContent>
          </Card>

          {detail.trend?.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Tren Skor per Sesi</CardTitle>
              </CardHeader>
              <CardContent>
                <TrendChart trend={detail.trend} />
                <p className="mt-1 text-xs text-muted-foreground">
                  Setiap titik adalah satu sesi tryout (skor gabungan semua mapel pada sesi itu), diurutkan dari yang paling awal.
                </p>
              </CardContent>
            </Card>
          )}

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Penguasaan per Mapel</CardTitle></CardHeader>
              <CardContent>
                <MasteryBars rows={detail.mastery_mapel ?? []} labelOf={(row) => row.mapel} />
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
    </div>
  );
}
