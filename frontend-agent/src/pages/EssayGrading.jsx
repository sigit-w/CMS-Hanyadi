import { useCallback, useEffect, useState } from 'react';
import { getTryoutGradings, getTryoutSessions, gradeTryoutSubmission } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Textarea } from '@/components/ui/textarea';
import { SelectNative } from '@/components/ui/select-native';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToastedState } from '@/components/ui/toast';

function sessionLabel(session) {
  if (session.event_name && session.name && session.event_name !== session.name) {
    return `${session.event_name} — ${session.name}`;
  }
  return session.event_name || session.name || `Sesi #${session.id}`;
}

function typeLabel(type) {
  return type === 'essay' ? 'Esai' : 'Jawaban singkat';
}

export default function EssayGrading() {
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState('');
  const [search, setSearch] = useState('');
  const [includeGraded, setIncludeGraded] = useState(false);
  const [rows, setRows] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [notes, setNotes] = useState({});
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');

  const loadGradings = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getTryoutGradings({
        session_id: sessionId || null,
        search: search.trim() || null,
        include_graded: includeGraded ? '1' : null
      });
      setRows(data.gradings ?? []);
      setPendingCount(Number(data.pending_count ?? 0));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [sessionId, search, includeGraded, setError]);

  useEffect(() => {
    let active = true;
    getTryoutSessions({})
      .then((data) => { if (active) setSessions(data.sessions ?? []); })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [setError]);

  useEffect(() => { loadGradings(); }, [loadGradings]);

  async function handleGrade(row, isCorrect) {
    setSavingId(row.submission_id);
    try {
      const data = await gradeTryoutSubmission(row.submission_id, {
        is_correct: isCorrect,
        grade_note: notes[row.submission_id] ?? row.grade_note ?? ''
      });
      setRows((current) => (includeGraded
        ? current.map((item) => (item.submission_id === row.submission_id
          ? { ...item, ...data.grading }
          : item))
        : current.filter((item) => item.submission_id !== row.submission_id)));
      if (!includeGraded) setPendingCount((count) => Math.max(0, count - 1));
      setNotice(`Jawaban ${row.participant || ''} ditandai ${isCorrect ? 'benar' : 'belum tepat'}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Penilaian Esai</h1>
          <p className="text-sm text-muted-foreground">
            Jawab esai menunggu penilaian di sini. Jawaban yang belum dinilai tidak masuk skor peserta.
          </p>
        </div>
        <Badge variant="secondary">{pendingCount} menunggu penilaian</Badge>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 md:grid-cols-[1fr_240px_auto] md:items-end">
          <div className="space-y-1.5">
            <Label>Sesi tryout</Label>
            <SelectNative value={sessionId} onChange={(event) => setSessionId(event.target.value)}>
              <option value="">Semua sesi</option>
              {sessions.map((session) => (
                <option key={session.id} value={session.id}>{sessionLabel(session)}</option>
              ))}
            </SelectNative>
          </div>
          <div className="space-y-1.5">
            <Label>Cari peserta / sekolah</Label>
            <Input value={search} placeholder="Nama atau sekolah"
              onChange={(event) => setSearch(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') loadGradings(); }} />
          </div>
          <div className="flex items-center gap-2 pb-2">
            <Button type="button" variant="outline" size="sm" onClick={loadGradings} disabled={loading}>
              {loading ? 'Memuat…' : 'Muat Ulang'}
            </Button>
          </div>
          <label className="flex items-center gap-2 text-sm md:col-span-3">
            <Checkbox checked={includeGraded}
              onChange={(event) => setIncludeGraded(event.target.checked)} />
            Tampilkan juga yang sudah dinilai (untuk koreksi ulang)
          </label>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Antrean penilaian ({rows.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Memuat antrean penilaian…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada jawaban esai/jawaban singkat pada filter ini.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[18%]">Peserta</TableHead>
                  <TableHead className="w-[26%]">Soal</TableHead>
                  <TableHead className="w-[22%]">Jawaban peserta</TableHead>
                  <TableHead className="w-[16%]">Kunci &amp; pembahasan</TableHead>
                  <TableHead>Penilaian</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.submission_id}>
                    <TableCell>
                      <div className="font-medium">{row.participant || '—'}</div>
                      <div className="text-xs text-muted-foreground">
                        {row.sekolah || '—'}{row.kelas ? ` · Kelas ${row.kelas}` : ''}
                      </div>
                      <div className="mt-1 text-xs text-muted-foreground">{row.session_name || '—'}</div>
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1">
                        <Badge variant="outline">{typeLabel(row.question_type)}</Badge>
                        <span className="text-xs text-muted-foreground">{row.mapel || '—'} · {row.difficulty || '—'}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-wrap text-sm">{row.stem}</p>
                      {row.image_url && (
                        <a href={row.image_url} target="_blank" rel="noreferrer"
                          className="mt-1 block text-xs text-primary underline">
                          Lihat gambar soal
                        </a>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="whitespace-pre-wrap text-sm">{row.user_answer || '— (tidak dijawab)'}</p>
                    </TableCell>
                    <TableCell>
                      <p className="whitespace-pre-wrap text-sm font-medium">{row.answer_key_text || '—'}</p>
                      {row.explanation && (
                        <p className="mt-1 whitespace-pre-wrap text-xs text-muted-foreground">{row.explanation}</p>
                      )}
                    </TableCell>
                    <TableCell>
                      {row.grading_status === 'manual' && (
                        <div className="mb-2 flex flex-wrap items-center gap-1">
                          <Badge variant={row.is_correct ? 'default' : 'destructive'}>
                            {row.is_correct ? 'Dinilai benar' : 'Dinilai belum tepat'}
                          </Badge>
                          <span className="text-xs text-muted-foreground">manual</span>
                        </div>
                      )}
                      <Textarea rows={3} placeholder="Catatan penilaian (opsional, tampil ke peserta bila hasil dibuka)"
                        value={notes[row.submission_id] ?? row.grade_note ?? ''}
                        onChange={(event) => setNotes((current) => ({
                          ...current,
                          [row.submission_id]: event.target.value
                        }))} />
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Button type="button" size="sm" disabled={savingId === row.submission_id}
                          onClick={() => handleGrade(row, true)}>
                          {savingId === row.submission_id ? 'Menyimpan…' : 'Benar'}
                        </Button>
                        <Button type="button" variant="outline" size="sm" disabled={savingId === row.submission_id}
                          onClick={() => handleGrade(row, false)}>
                          Belum tepat
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
