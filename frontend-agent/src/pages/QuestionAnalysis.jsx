import { useEffect, useState } from 'react';
import {
  downloadQuestionAnalysis, getJenjangs, getMapels, getQuestionAnalysis, getQuestionAnalysisDetail
} from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SelectNative } from '@/components/ui/select-native';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog } from '@/components/ui/dialog';
import { useToastedState } from '@/components/ui/toast';

const TYPE_LABELS = {
  multiple_choice: 'Pilihan Ganda',
  multiple_answer: 'PG Multi Jawaban',
  true_false: 'Benar/Salah (Multi Pernyataan)',
  true_false_single: 'Benar/Salah (1 Jawaban)',
  short_answer: 'Jawaban Singkat',
  essay: 'Esai'
};

function fmtDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
}

function accuracyBar(pct) {
  if (pct === null || pct === undefined) return null;
  const color = pct >= 80 ? 'bg-emerald-500' : pct >= 60 ? 'bg-amber-500' : 'bg-rose-500';
  return (
    <span className="mt-1 block h-2 w-24 overflow-hidden rounded bg-muted">
      <span className={`block h-full ${color}`} style={{ width: `${Math.min(100, Math.max(0, Number(pct)))}%` }} />
    </span>
  );
}

export default function QuestionAnalysis() {
  const [mapels, setMapels] = useState([]);
  const [jenjangs, setJenjangs] = useState([]);
  const [topics, setTopics] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ shown: 0, unused: 0, pending_grading: 0, weighted_accuracy: null });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useToastedState('error');

  const [search, setSearch] = useState('');
  const [mapelId, setMapelId] = useState('');
  const [jenjangId, setJenjangId] = useState('');
  const [topic, setTopic] = useState('');
  const [status, setStatus] = useState('approved');
  const [minAttempts, setMinAttempts] = useState('');
  const [sort, setSort] = useState('attempts_desc');

  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  async function loadAnalysis() {
    setLoading(true);
    try {
      const data = await getQuestionAnalysis({
        search: search.trim() || null,
        mapel_id: mapelId || null,
        jenjang_id: jenjangId || null,
        topic: topic || null,
        status,
        min_attempts: minAttempts === '' ? null : Number(minAttempts),
        sort
      });
      setRows(data.questions ?? []);
      setSummary(data.summary ?? { shown: 0, unused: 0, pending_grading: 0, weighted_accuracy: null });
      setTopics(data.topics ?? []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    Promise.all([getMapels(), getJenjangs()])
      .then(([mapelData, jenjangData]) => {
        if (!active) return;
        setMapels(mapelData.mapels ?? []);
        setJenjangs(jenjangData.jenjangs ?? []);
      })
      .catch((err) => { if (active) setError(err.message); });
    loadAnalysis();
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function openDetail(id) {
    setDetailLoading(true);
    try {
      const data = await getQuestionAnalysisDetail(id);
      setDetail(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setDetailLoading(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Analisis Soal</h1>
          <p className="text-sm text-muted-foreground">
            Kualitas butir soal dari jawaban peserta yang sudah dinilai: akurasi, pemakaian lembar, dan daya beda sederhana.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="secondary">{summary.shown} soal tampil</Badge>
          <Badge variant="outline">{summary.unused} belum pernah dipakai</Badge>
          <Badge variant="outline">{summary.pending_grading} menunggu penilaian esai</Badge>
          <Badge variant="outline">
            Akurasi rata-rata tertimbang: {summary.weighted_accuracy === null || summary.weighted_accuracy === undefined ? '—' : `${summary.weighted_accuracy}%`}
          </Badge>
          <Button type="button" variant="outline" size="sm" onClick={async () => {
            try {
              await downloadQuestionAnalysis({
                search: search.trim() || null, mapel_id: mapelId || null, jenjang_id: jenjangId || null,
                topic: topic || null, status, min_attempts: minAttempts === '' ? null : Number(minAttempts), sort
              });
            } catch (err) { setError(err.message); }
          }}>Unduh Excel</Button>
        </div>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 md:grid-cols-3 xl:grid-cols-7">
          <div className="space-y-1.5 xl:col-span-2">
            <Label>Cari teks soal</Label>
            <Input value={search} placeholder="Kata kunci stem"
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') loadAnalysis(); }} />
          </div>
          <div className="space-y-1.5">
            <Label>Mapel</Label>
            <SelectNative value={mapelId} onChange={(event) => setMapelId(event.target.value)}>
              <option value="">Semua mapel</option>
              {mapels.map((mapel) => <option key={mapel.id} value={mapel.id}>{mapel.name}</option>)}
            </SelectNative>
          </div>
          <div className="space-y-1.5">
            <Label>Jenjang</Label>
            <SelectNative value={jenjangId} onChange={(event) => setJenjangId(event.target.value)}>
              <option value="">Semua jenjang</option>
              {jenjangs.map((jenjang) => <option key={jenjang.id} value={jenjang.id}>{jenjang.kode}</option>)}
            </SelectNative>
          </div>
          <div className="space-y-1.5">
            <Label>Topik</Label>
            <SelectNative value={topic} onChange={(event) => setTopic(event.target.value)}>
              <option value="">Semua topik</option>
              {topics.map((item) => <option key={item} value={item}>{item}</option>)}
            </SelectNative>
          </div>
          <div className="space-y-1.5">
            <Label>Status &amp; urutan</Label>
            <SelectNative value={`${status}|${sort}`} onChange={(event) => {
              const [nextStatus, nextSort] = event.target.value.split('|');
              setStatus(nextStatus);
              setSort(nextSort);
            }}>
              <option value="approved|attempts_desc">Aktif · Paling sering dipakai</option>
              <option value="approved|accuracy_asc">Aktif · Akurasi terendah</option>
              <option value="approved|accuracy_desc">Aktif · Akurasi tertinggi</option>
              <option value="approved|unused_first">Aktif · Belum dipakai dulu</option>
              <option value="approved|recent_desc">Aktif · Terakhir dipakai terbaru</option>
              <option value="archived|attempts_desc">Arsip · Paling sering dipakai</option>
              <option value="all|attempts_desc">Semua status · Paling sering dipakai</option>
            </SelectNative>
          </div>
          <div className="space-y-1.5">
            <Label>Min. percobaan</Label>
            <Input type="number" min="0" step="1" value={minAttempts} placeholder="0"
              onChange={(event) => setMinAttempts(event.target.value)} />
          </div>
          <div className="flex items-end">
            <Button type="button" onClick={loadAnalysis} disabled={loading}>
              {loading ? 'Memuat…' : 'Terapkan Filter'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Daftar soal ({rows.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Memuat analisis soal…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada soal pada filter ini.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[34%]">Soal</TableHead>
                  <TableHead>Percobaan</TableHead>
                  <TableHead>Akurasi</TableHead>
                  <TableHead>Benar / Salah</TableHead>
                  <TableHead>Lem-bar aktif</TableHead>
                  <TableHead>Daya beda</TableHead>
                  <TableHead>Terakhir dipakai</TableHead>
                  <TableHead>Tanda</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id} className="cursor-pointer" onClick={() => openDetail(row.id)}>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant="outline">{TYPE_LABELS[row.question_type] ?? row.question_type}</Badge>
                        <span className="text-xs text-muted-foreground">{row.mapel_name || row.mapel_code} · {row.jenjang_kode} · {row.difficulty}</span>
                        {row.topic && <Badge variant="secondary">{row.topic}</Badge>}
                      </div>
                      <p className="mt-1 line-clamp-2 text-sm">{row.stem}</p>
                    </TableCell>
                    <TableCell>{row.attempts}</TableCell>
                    <TableCell>
                      {row.accuracy_pct === null ? '—' : `${row.accuracy_pct}%`}
                      {accuracyBar(row.accuracy_pct)}
                    </TableCell>
                    <TableCell>{row.correct} / {row.wrong}</TableCell>
                    <TableCell>{row.usage_sheets}</TableCell>
                    <TableCell title="Selisih rata-rata skor total antara peserta benar dan salah pada butir ini">
                      {row.discrimination === null || row.discrimination === undefined ? '—' : row.discrimination}
                    </TableCell>
                    <TableCell>{fmtDate(row.last_used_at)}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {row.flags?.unused && <Badge variant="outline">Belum dipakai</Badge>}
                        {row.flags?.stale && <Badge variant="secondary">Stale &gt;180 hari</Badge>}
                        {row.flags?.pending_grading && <Badge variant="outline">Menunggu penilaian</Badge>}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          {detailLoading && <p className="mt-2 text-sm text-muted-foreground">Memuat detail soal…</p>}
        </CardContent>
      </Card>

      <Dialog open={Boolean(detail)} onClose={() => setDetail(null)} title="Detail Analisis Soal">
        {detail && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1">
              <Badge variant="outline">{TYPE_LABELS[detail.question.question_type] ?? detail.question.question_type}</Badge>
              <Badge variant="outline">{detail.question.mapel_name} · {detail.question.jenjang_kode} · {detail.question.difficulty}</Badge>
              {detail.question.topic && <Badge variant="secondary">{detail.question.topic}</Badge>}
              <Badge variant="secondary">{detail.question.status}</Badge>
            </div>
            <p className="whitespace-pre-wrap text-sm">{detail.question.stem}</p>
            {detail.question.image_url && (
              <a href={detail.question.image_url} target="_blank" rel="noreferrer" className="text-xs text-primary underline">Lihat gambar soal</a>
            )}
            <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
              <div><dt className="text-xs text-muted-foreground">Percobaan dinilai</dt><dd className="font-medium">{detail.stats.attempts}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Akurasi</dt><dd className="font-medium">{detail.stats.accuracy_pct === null ? '—' : `${detail.stats.accuracy_pct}%`}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Benar / Salah</dt><dd className="font-medium">{detail.stats.correct} / {detail.stats.wrong}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Daya beda</dt><dd className="font-medium">{detail.stats.discrimination ?? '—'}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Menunggu penilaian</dt><dd className="font-medium">{detail.stats.pending_count}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Lem-bar aktif</dt><dd className="font-medium">{detail.question.usage_sheets}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Terakhir dipakai</dt><dd className="font-medium">{fmtDate(detail.stats.last_used_at)}</dd></div>
            </dl>
            {detail.options?.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-semibold">Distribusi jawaban peserta</p>
                {detail.options.map((option) => (
                  <div key={option.option_key} className="text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{option.option_key}. {option.content}</span>
                      {option.is_correct && <Badge variant="default">Kunci</Badge>}
                      <span className="text-xs text-muted-foreground">{option.chosen_count}× ({option.chosen_pct}%)</span>
                    </div>
                    <span className="mt-1 block h-2 overflow-hidden rounded bg-muted">
                      <span className={`block h-full ${option.is_correct ? 'bg-emerald-500' : 'bg-slate-400'}`} style={{ width: `${Math.min(100, Number(option.chosen_pct ?? 0))}%` }} />
                    </span>
                  </div>
                ))}
              </div>
            )}
            {detail.statements?.length > 0 && (
              <div className="space-y-2">
                <p className="text-sm font-semibold">Akurasi per pernyataan</p>
                {detail.statements.map((statement) => (
                  <p key={statement.id} className="text-sm">
                    {statement.position}. {statement.statement_text} —{' '}
                    <span className="font-medium">{statement.accuracy_pct === null ? '—' : `${statement.accuracy_pct}%`}</span>
                    <span className="text-xs text-muted-foreground"> ({statement.correct_answers}/{statement.answers} tepat)</span>
                  </p>
                ))}
              </div>
            )}
            {detail.question.answer_text && (
              <p className="text-sm"><span className="font-medium">Kunci teks:</span> {detail.question.answer_text}</p>
            )}
            {detail.question.explanation && (
              <p className="text-sm"><span className="font-medium">Pembahasan:</span> {detail.question.explanation}</p>
            )}
            {detail.recent_sessions?.length > 0 && (
              <div className="space-y-1">
                <p className="text-sm font-semibold">Sesi terakhir memakai soal ini</p>
                {detail.recent_sessions.map((session) => (
                  <p key={session.session_id} className="text-xs text-muted-foreground">
                    {session.event_name} — {session.session_name} · {fmtDate(session.session_date)} · {session.attempts} jawaban dinilai
                  </p>
                ))}
              </div>
            )}
            <div className="flex justify-end">
              <Button type="button" variant="ghost" onClick={() => setDetail(null)}>Tutup</Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
