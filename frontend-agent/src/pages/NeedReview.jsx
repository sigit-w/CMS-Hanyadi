import { useCallback, useEffect, useRef, useState } from 'react';
import {
  approveResearchSubmission, getJenjangs, getMapels, getResearchSubmission,
  getResearchSubmissions, rejectResearchSubmission, updateResearchSubmission
} from '../api.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { SelectNative } from '@/components/ui/select-native';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog } from '@/components/ui/dialog';
import { Pagination, usePageSize } from '@/components/ui/pagination';
import { useToastedState } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm-dialog';

const STATUS_LABELS = { need_review: 'Perlu review', approved: 'Disetujui', rejected: 'Ditolak' };
const QUESTION_TYPE_LABELS = {
  multiple_choice: 'Pilihan ganda',
  true_false: 'Benar/Salah (Multi Pernyataan)',
  true_false_single: 'Benar/Salah (1 Jawaban)',
  multiple_answer: 'Pilihan ganda multi-jawaban',
  short_answer: 'Jawaban singkat',
  essay: 'Esai'
};
const DIFFICULTY_LABELS = { easy: 'Mudah', medium: 'Sedang', hard: 'Sulit' };
const CHOICE_TYPES = ['multiple_choice', 'multiple_answer', 'true_false_single'];

function defaultOptionsForType(type) {
  if (type === 'true_false_single') {
    return [
      { key: 'A', content: 'Benar', is_correct: false },
      { key: 'B', content: 'Salah', is_correct: false }
    ];
  }
  if (type === 'multiple_choice' || type === 'multiple_answer') {
    return ['A', 'B', 'C', 'D'].map((key) => ({ key, content: '', is_correct: false }));
  }
  return [];
}

function blankStatements() {
  return [
    { text: '', is_correct: true, explanation: '' },
    { text: '', is_correct: false, explanation: '' }
  ];
}

const INITIAL_FILTERS = { status: 'need_review', mapel: '', jenjang: '' };
const PAGE_SIZE_STORAGE_KEY = 'vobs:page-size:need-review';

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('id-ID');
}

function sourceLabel(source) {
  if (source === 'manual') return 'Manual';
  if (source === 'fabricated') return 'Fabricated';
  if (source === 'import') return 'Import';
  if (source === 'n8n') return 'n8n';
  return source ?? 'n8n';
}

function SourceBadge({ source }) {
  const manual = source === 'manual';
  const fabricated = source === 'fabricated';
  const imported = source === 'import';
  return (
    <Badge variant={manual || fabricated || imported ? 'secondary' : 'outline'}
      className={imported
        ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
        : fabricated
          ? 'border-violet-300 bg-violet-50 text-violet-800'
          : manual
            ? 'border-amber-300 bg-amber-50 text-amber-800'
            : 'border-sky-200 bg-sky-50 text-sky-800'}>
      {sourceLabel(source)}
    </Badge>
  );
}

export default function NeedReview({ refreshKey = 0 }) {
  const [mapels, setMapels] = useState([]);
  const [jenjangs, setJenjangs] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [pagination, setPagination] = useState({ total: 0 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePageSize(PAGE_SIZE_STORAGE_KEY);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useToastedState('error');
  const [decisionNote, setDecisionNote] = useState('');
  const [deciding, setDeciding] = useState(null);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [editImageFile, setEditImageFile] = useState(null);
  const [editRemoveImage, setEditRemoveImage] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const latest = useRef({ filters: INITIAL_FILTERS, page: 1, pageSize });

  latest.current = { filters, page, pageSize };

  const load = useCallback(async (nextFilters, nextPage, limit) => {
    const data = await getResearchSubmissions({ ...nextFilters, page: nextPage, limit });
    setSubmissions(data.submissions ?? []);
    setPagination(data.pagination ?? { total: 0 });
  }, []);

  function reload(nextFilters, nextPage, limit) {
    setLoading(true);
    setError('');
    load(nextFilters, nextPage, limit)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        const [mapelData, jenjangData] = await Promise.all([getMapels(), getJenjangs()]);
        if (!active) return;
        setMapels(mapelData.mapels ?? []);
        setJenjangs(jenjangData.jenjangs ?? []);
        await load(INITIAL_FILTERS, 1, pageSize);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [load]);

  useEffect(() => {
    if (refreshKey === 0) return;
    const current = latest.current;
    reload(current.filters, current.page, current.pageSize);
  }, [refreshKey, load]);

  function applyFilter(patch) {
    const next = { ...filters, ...patch };
    setFilters(next);
    setPage(1);
    reload(next, 1, pageSize);
  }

  function goToPage(nextPage) {
    setPage(nextPage);
    reload(filters, nextPage, pageSize);
  }

  function handlePageSizeChange(nextSize) {
    setPageSize(nextSize);
    setPage(1);
    reload(filters, 1, nextSize);
  }

  async function openDetail(item) {
    setDetail(item);
    setDecisionNote('');
    setDetailError('');
    setDetailLoading(true);
    try {
      const data = await getResearchSubmission(item.id);
      setDetail(data.submission);
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail() {
    setDetail(null);
    setDetailError('');
    setDecisionNote('');
    setDeciding(null);
    setEditing(false);
    setEditForm(null);
    setEditImageFile(null);
    setEditRemoveImage(false);
  }

  function openEdit() {
    if (!detail) return;
    const p = detail.payload ?? {};
    const questionType = detail.question_type || p.question_type || 'multiple_choice';
    const options = p.options?.length ? JSON.parse(JSON.stringify(p.options)) : defaultOptionsForType(questionType);
    const correctKeys = p.correct_keys?.length
      ? [...p.correct_keys]
      : options.filter((o) => o.is_correct).map((o) => o.key);
    setEditForm({
      stem: detail.stem || p.stem || '',
      mapel_code: detail.mapel_code || '',
      jenjang_kode: detail.jenjang_kode || 'SD',
      question_type: questionType,
      difficulty: p.difficulty || 'medium',
      options,
      statements: p.statements?.length ? JSON.parse(JSON.stringify(p.statements)) : blankStatements(),
      correct_keys: correctKeys,
      answer_text: p.answer_text || '',
      explanation: p.explanation || ''
    });
    setEditImageFile(null);
    setEditRemoveImage(false);
    setDetailError('');
    setEditing(true);
  }

  function updateEditForm(patch) {
    setEditForm((prev) => (prev ? { ...prev, ...patch } : prev));
  }

  function changeEditType(type) {
    setEditForm((prev) => {
      if (!prev) return prev;
      let options = prev.options;
      let statements = prev.statements;
      let correctKeys = [...prev.correct_keys];
      if (type === 'true_false_single') {
        options = defaultOptionsForType(type);
        correctKeys = ['A'];
      } else if (type === 'multiple_choice' || type === 'multiple_answer') {
        if (!options?.length || options.length < 2) options = defaultOptionsForType(type);
        options = options.map((o, i) => ({ ...o, key: String.fromCharCode(65 + i) }));
        if (type === 'multiple_choice' && correctKeys.length > 1) correctKeys = correctKeys.slice(0, 1);
        if (!correctKeys.length && options.length) correctKeys = [options[0].key];
      } else if (type === 'true_false') {
        if (!statements?.length) statements = blankStatements();
      } else {
        options = [];
        statements = [];
        correctKeys = [];
      }
      return { ...prev, question_type: type, options, statements, correct_keys: correctKeys };
    });
  }

  function toggleCorrectOption(key) {
    setEditForm((prev) => {
      if (!prev) return prev;
      if (prev.question_type === 'multiple_answer') {
        const has = prev.correct_keys.includes(key);
        return { ...prev, correct_keys: has ? prev.correct_keys.filter((k) => k !== key) : [...prev.correct_keys, key] };
      }
      return { ...prev, correct_keys: [key] };
    });
  }

  function addEditOption() {
    setEditForm((prev) => {
      if (!prev || prev.options.length >= 6) return prev;
      const key = String.fromCharCode(65 + prev.options.length);
      return { ...prev, options: [...prev.options, { key, content: '', is_correct: false }] };
    });
  }

  function removeEditOption(index) {
    setEditForm((prev) => {
      if (!prev || prev.options.length <= 2) return prev;
      const removedKey = prev.options[index].key;
      const options = prev.options
        .filter((_, i) => i !== index)
        .map((o, i) => ({ ...o, key: String.fromCharCode(65 + i) }));
      const correctKeys = prev.correct_keys
        .filter((k) => k !== removedKey)
        .map((k) => {
          const oldIdx = prev.options.findIndex((o) => o.key === k);
          return oldIdx > index ? String.fromCharCode(65 + oldIdx - 1) : k;
        });
      return { ...prev, options, correct_keys: correctKeys.length ? correctKeys : [options[0].key] };
    });
  }

  async function saveEdit() {
    if (!detail || !editForm || savingEdit) return;
    const f = editForm;
    const payload = {
      stem: f.stem.trim(),
      jenjang: f.jenjang_kode,
      mapel: f.mapel_code,
      question_type: f.question_type,
      difficulty: f.difficulty,
      explanation: f.explanation || null
    };
    if (f.question_type === 'true_false') {
      payload.statements = f.statements.map((s) => ({
        text: s.text.trim(), is_correct: Boolean(s.is_correct), explanation: s.explanation || null
      }));
    } else if (CHOICE_TYPES.includes(f.question_type)) {
      payload.options = f.options.map((o, i) => {
        const key = String.fromCharCode(65 + i);
        const isCorrect = f.question_type === 'multiple_answer'
          ? f.correct_keys.includes(o.key)
          : f.correct_keys[0] === o.key;
        return {
          key,
          content: f.question_type === 'true_false_single' ? (i === 0 ? 'Benar' : 'Salah') : o.content.trim(),
          is_correct: isCorrect
        };
      });
      payload.correct_keys = f.question_type === 'multiple_answer'
        ? f.correct_keys.map((k) => {
            const idx = f.options.findIndex((o) => o.key === k);
            return idx >= 0 ? String.fromCharCode(65 + idx) : k;
          })
        : f.correct_keys.slice(0, 1);
    } else {
      payload.options = [];
      payload.answer_text = f.answer_text || null;
    }
    if (!editImageFile) {
      payload.image_url = editRemoveImage ? null : (detail.payload?.image_url ?? null);
    }
    setSavingEdit(true);
    setDetailError('');
    try {
      const result = await updateResearchSubmission(detail.id, payload, editImageFile);
      setDetail(result.submission);
      setEditing(false);
      setEditImageFile(null);
      setEditRemoveImage(false);
      setNotice(`Draft #${detail.id} berhasil diperbarui.`);
      await load(filters, page, pageSize);
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function decide(action) {
    if (!detail || deciding) return;
    const note = decisionNote.trim();
    if (action === 'reject' && !note) {
      setDetailError('Catatan penolakan wajib diisi.');
      return;
    }
    const label = action === 'approve' ? 'disetujui dan dipublish' : 'ditolak';
    const approved = await confirm({
      title: action === 'approve' ? 'Setujui draft' : 'Tolak draft',
      description: `Draft #${detail.id} (${sourceLabel(detail.source_system)}) akan ${label}. Lanjutkan?`,
      confirmLabel: action === 'approve' ? 'Setujui & Publish' : 'Tolak',
      destructive: action === 'reject'
    });
    if (!approved) return;
    setDeciding(action);
    setDetailError('');
    try {
      const submit = action === 'approve' ? approveResearchSubmission : rejectResearchSubmission;
      const result = await submit(detail.id, note);
      setNotice(action === 'approve'
        ? `Draft #${detail.id} disetujui menjadi soal #${result.question?.id ?? result.submission?.question_id}.`
        : `Draft #${detail.id} ditolak.`);
      closeDetail();
      await load(filters, page, pageSize);
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDeciding(null);
    }
  }

  const total = pagination.total ?? 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Need Review — Antrean Draft Soal</h1>
        <p className="text-sm text-muted-foreground">Tinjau draft manual, draft hasil generate (fabricated), draft impor (import), dan draft n8n sebelum soal masuk bank soal dan bisa dipakai tryout.</p>
      </div>

      <Card>
        <CardHeader className="pb-4">
          <CardTitle className="text-base">Filter antrean</CardTitle>
          <CardDescription>Default menampilkan draft yang menunggu keputusan.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2"><Label>Status</Label>
              <SelectNative value={filters.status} onChange={(event) => applyFilter({ status: event.target.value })}>
                <option value="need_review">Perlu review</option>
                <option value="approved">Disetujui</option>
                <option value="rejected">Ditolak</option>
              </SelectNative>
            </div>
            <div className="space-y-2"><Label>Jenjang</Label>
              <SelectNative value={filters.jenjang} onChange={(event) => applyFilter({ jenjang: event.target.value })}>
                <option value="">Semua jenjang</option>
                {jenjangs.map((jenjang) => <option key={jenjang.id} value={jenjang.kode}>{jenjang.kode}</option>)}
              </SelectNative>
            </div>
            <div className="space-y-2"><Label>Mapel</Label>
              <SelectNative value={filters.mapel} onChange={(event) => applyFilter({ mapel: event.target.value })}>
                <option value="">Semua mapel</option>
                {mapels.map((mapel) => <option key={mapel.id} value={mapel.code}>{mapel.name}</option>)}
              </SelectNative>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
          <div><CardTitle className="text-base">Antrean Draft</CardTitle><CardDescription>{total} draft ditemukan</CardDescription></div>
          <Badge variant="secondary">{total}</Badge>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-20 w-full" />)}</div>
          ) : submissions.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
              <p className="text-sm font-medium">Tidak ada draft</p>
              <p className="text-sm text-muted-foreground">Draft manual dari form Buat Soal atau draft agent riset akan muncul di sini.</p>
            </div>
          ) : (
            <ul className="m-0 list-none divide-y rounded-md border p-0">
              {submissions.map((submission) => (
                <li key={submission.id} className="cursor-pointer p-4 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  tabIndex={0} onClick={() => openDetail(submission)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openDetail(submission);
                    }
                  }}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="mb-1 flex flex-wrap items-center gap-2">
                        <span className="text-xs font-mono text-muted-foreground">#{submission.id}</span>
                        <SourceBadge source={submission.source_system} />
                        <Badge variant="outline">{submission.jenjang_kode ?? '—'}</Badge>
                        <Badge variant="outline">{submission.mapel_name ?? submission.mapel_code ?? '—'}</Badge>
                        <Badge variant={submission.status === 'need_review' ? 'secondary' : submission.status === 'approved' ? 'default' : 'destructive'}>
                          {STATUS_LABELS[submission.status] ?? submission.status}
                        </Badge>
                      </div>
                      <p className="text-sm leading-snug line-clamp-2">{submission.stem}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {QUESTION_TYPE_LABELS[submission.question_type] ?? submission.question_type} · sumber: {sourceLabel(submission.source_system)} · dibuat {formatDate(submission.created_at)}
                      </p>
                      {submission.external_ref && <p className="mt-1 font-mono text-xs text-muted-foreground">ref: {submission.external_ref}</p>}
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <Pagination
            total={total}
            page={page}
            pageSize={pageSize}
            onPageChange={goToPage}
            onPageSizeChange={handlePageSizeChange}
            loading={loading}
          />
        </CardContent>
      </Card>

      <Dialog open={Boolean(detail)} onClose={closeDetail} title={`Draft Soal #${detail?.id ?? ''}`}>
        {detailLoading && (
          <div className="space-y-3">{[1, 2, 3].map((item) => <Skeleton key={item} className="h-16 w-full" />)}</div>
        )}
        {detail && !detailLoading && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <SourceBadge source={detail.source_system} />
              <Badge variant="outline">{detail.jenjang_kode ?? '—'}</Badge>
              <Badge variant="outline">{detail.mapel_name ?? detail.mapel_code ?? '—'}</Badge>
              <Badge variant={detail.status === 'need_review' ? 'secondary' : detail.status === 'approved' ? 'default' : 'destructive'}>
                {STATUS_LABELS[detail.status] ?? detail.status}
              </Badge>
              <span className="text-xs text-muted-foreground">{QUESTION_TYPE_LABELS[detail.question_type] ?? detail.question_type}</span>
            </div>
            <div>
              <div className="mb-1 text-xs font-medium text-muted-foreground">Pertanyaan</div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{detail.stem}</p>
            </div>
            {detail.payload?.image_url && (
              <div>
                <div className="mb-1 text-xs font-medium text-muted-foreground">Gambar soal</div>
                <img src={detail.payload.image_url} alt="Gambar soal" className="max-h-96 w-auto rounded-md border object-contain" />
              </div>
            )}
            {detail.payload?.options?.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-medium text-muted-foreground">Pilihan jawaban</div>
                <ul className="space-y-2">
                  {detail.payload.options.map((option) => (
                    <li key={option.key} className={`flex gap-3 rounded-md border p-3 text-sm ${option.is_correct ? 'border-primary bg-primary/5' : ''}`}>
                      <span className="font-mono text-xs text-muted-foreground">{option.key}</span>
                      <span className="whitespace-pre-wrap font-normal">{option.content}</span>
                      {option.is_correct && <Badge variant="secondary" className="ml-auto">Kunci</Badge>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {detail.payload?.statements?.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-medium text-muted-foreground">Pernyataan</div>
                <ul className="space-y-2">
                  {detail.payload.statements.map((statement, index) => (
                    <li key={`${statement.position ?? index}`} className="flex gap-3 rounded-md border p-3 text-sm">
                      <span className="font-mono text-xs text-muted-foreground">{statement.position ?? index + 1}</span>
                      <span className="whitespace-pre-wrap font-normal">{statement.text}</span>
                      <Badge variant={statement.is_correct ? 'secondary' : 'outline'} className="ml-auto">
                        {statement.is_correct ? 'Benar' : 'Salah'}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(detail.payload?.answer_text || detail.payload?.explanation) && (
              <div className="space-y-2 rounded-md border bg-muted/30 p-3">
                <div className="text-xs font-medium text-muted-foreground">Kunci &amp; pembahasan</div>
                {detail.payload.answer_text && <p className="whitespace-pre-wrap text-sm">{detail.payload.answer_text}</p>}
                {detail.payload.explanation && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{detail.payload.explanation}</p>}
              </div>
            )}
            <div className="space-y-3 rounded-md border bg-muted/30 p-3 text-xs text-muted-foreground">
              <div className="flex items-center gap-2">
                <span>Sumber:</span><SourceBadge source={detail.source_system} />
                {detail.external_ref ? <span>ref: {detail.external_ref}</span> : null}
              </div>
              {detail.source_url && <div><a href={detail.source_url} target="_blank" rel="noreferrer" className="break-all underline">{detail.source_url}</a></div>}
              <div>Dibuat {formatDate(detail.created_at)}{detail.question_id ? ` · soal #${detail.question_id}` : ''}</div>
              {detail.reviewed_at && <div>Diproses {formatDate(detail.reviewed_at)}{detail.decision_note ? ` · catatan: ${detail.decision_note}` : ''}</div>}
              <pre className="max-h-40 overflow-auto whitespace-pre-wrap font-mono">{JSON.stringify(detail.metadata ?? {}, null, 2)}</pre>
            </div>
            {editing && editForm && (
              <div className="space-y-4 rounded-md border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold">Edit Draft Soal</div>
                  <span className="text-xs text-muted-foreground">Perubahan tersimpan di draft — soal belum masuk bank soal sampai di-approve.</span>
                </div>
                {detailError && <p className="text-sm text-red-600">{detailError}</p>}
                <div className="space-y-2">
                  <Label>Pertanyaan</Label>
                  <Textarea rows="4" value={editForm.stem} onChange={(e) => updateEditForm({ stem: e.target.value })} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="space-y-2"><Label>Mapel</Label>
                    <SelectNative value={editForm.mapel_code} onChange={(e) => updateEditForm({ mapel_code: e.target.value })}>
                      <option value="">Pilih mapel</option>
                      {mapels.map((m) => <option key={m.id} value={m.code}>{m.name}</option>)}
                    </SelectNative></div>
                  <div className="space-y-2"><Label>Jenjang</Label>
                    <SelectNative value={editForm.jenjang_kode} onChange={(e) => updateEditForm({ jenjang_kode: e.target.value })}>
                      <option value="">Pilih jenjang</option>
                      {jenjangs.map((j) => <option key={j.id} value={j.kode}>{j.kode}</option>)}
                    </SelectNative></div>
                  <div className="space-y-2"><Label>Tipe Soal</Label>
                    <SelectNative value={editForm.question_type} onChange={(e) => changeEditType(e.target.value)}>
                      {Object.entries(QUESTION_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </SelectNative></div>
                  <div className="space-y-2"><Label>Tingkat Kesulitan</Label>
                    <SelectNative value={editForm.difficulty} onChange={(e) => updateEditForm({ difficulty: e.target.value })}>
                      {Object.entries(DIFFICULTY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                    </SelectNative></div>
                </div>
                {editForm.question_type === 'true_false' && (
                  <div className="space-y-3 rounded-md border p-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-semibold">Pernyataan Benar/Salah</Label>
                      <span className="text-xs text-muted-foreground">{editForm.statements.length}/5 pernyataan</span>
                    </div>
                    {editForm.statements.map((statement, index) => (
                      <div className="space-y-2 rounded-md border p-3" key={index}>
                        <div className="flex items-center justify-between gap-3">
                          <Label>Pernyataan {index + 1}</Label>
                          <Button type="button" variant="ghost" size="sm" disabled={editForm.statements.length <= 1}
                            onClick={() => setEditForm((prev) => ({ ...prev, statements: prev.statements.filter((_, i) => i !== index) }))}>Hapus</Button>
                        </div>
                        <Textarea rows="2" value={statement.text} placeholder="Tulis pernyataan…"
                          onChange={(e) => setEditForm((prev) => ({ ...prev, statements: prev.statements.map((s, i) => i === index ? { ...s, text: e.target.value } : s) }))} />
                        <Input value={statement.explanation || ''} placeholder="Pembahasan pernyataan (opsional)"
                          onChange={(e) => setEditForm((prev) => ({ ...prev, statements: prev.statements.map((s, i) => i === index ? { ...s, explanation: e.target.value } : s) }))} />
                        <div className="flex gap-4">
                          <label className="flex items-center gap-2 text-sm">
                            <input type="radio" name={`edit-statement-${index}`} className="accent-primary" checked={statement.is_correct}
                              onChange={() => setEditForm((prev) => ({ ...prev, statements: prev.statements.map((s, i) => i === index ? { ...s, is_correct: true } : s) }))} />Benar
                          </label>
                          <label className="flex items-center gap-2 text-sm">
                            <input type="radio" name={`edit-statement-${index}`} className="accent-primary" checked={!statement.is_correct}
                              onChange={() => setEditForm((prev) => ({ ...prev, statements: prev.statements.map((s, i) => i === index ? { ...s, is_correct: false } : s) }))} />Salah
                          </label>
                        </div>
                      </div>
                    ))}
                    <Button type="button" variant="outline" size="sm" disabled={editForm.statements.length >= 5}
                      onClick={() => setEditForm((prev) => ({ ...prev, statements: [...prev.statements, { text: '', is_correct: false, explanation: '' }] }))}>Tambah Pernyataan</Button>
                  </div>
                )}
                {CHOICE_TYPES.includes(editForm.question_type) && (
                  <div className="space-y-3 rounded-md border p-3">
                    <Label className="text-sm font-semibold">Opsi Jawaban</Label>
                    {editForm.options.map((option, index) => (
                      <div className="flex items-center gap-3" key={option.key}>
                        <label className="flex w-14 items-center gap-2 text-sm font-medium">
                          <input type={editForm.question_type === 'multiple_answer' ? 'checkbox' : 'radio'} name="edit-correct"
                            className="accent-primary"
                            checked={editForm.question_type === 'multiple_answer' ? editForm.correct_keys.includes(option.key) : editForm.correct_keys[0] === option.key}
                            onChange={() => toggleCorrectOption(option.key)} />{option.key}
                        </label>
                        {editForm.question_type === 'true_false_single'
                          ? <span className="flex-1 text-sm">{index === 0 ? 'Benar' : 'Salah'}</span>
                          : <Input className="flex-1" value={option.content} placeholder={`Isi opsi ${option.key}`}
                              onChange={(e) => setEditForm((prev) => ({ ...prev, options: prev.options.map((o, i) => i === index ? { ...o, content: e.target.value } : o) }))} />}
                        {editForm.question_type !== 'true_false_single' && (
                          <Button type="button" variant="ghost" size="sm" disabled={editForm.options.length <= 2} onClick={() => removeEditOption(index)}>Hapus</Button>
                        )}
                      </div>
                    ))}
                    {editForm.question_type !== 'true_false_single' && (
                      <Button type="button" variant="outline" size="sm" disabled={editForm.options.length >= 6} onClick={addEditOption}>Tambah Opsi</Button>
                    )}
                    <p className="text-xs text-muted-foreground">{editForm.question_type === 'multiple_answer' ? 'Centang semua opsi yang benar (minimal satu).' : 'Pilih radio untuk menandai kunci jawaban benar.'}</p>
                  </div>
                )}
                {!CHOICE_TYPES.includes(editForm.question_type) && editForm.question_type !== 'true_false' && (
                  <div className="space-y-2"><Label>Kunci / Jawaban Teks</Label>
                    <Textarea rows="2" value={editForm.answer_text} onChange={(e) => updateEditForm({ answer_text: e.target.value })} /></div>
                )}
                <div className="space-y-2"><Label>Pembahasan (opsional)</Label>
                  <Textarea rows="2" value={editForm.explanation} onChange={(e) => updateEditForm({ explanation: e.target.value })} /></div>
                <div className="space-y-2">
                  <Label>Gambar Soal</Label>
                  {detail.payload?.image_url && !editRemoveImage && !editImageFile && (
                    <img src={detail.payload.image_url} alt="Gambar soal saat ini" className="max-h-64 w-auto rounded-md border object-contain" />
                  )}
                  {editImageFile && <p className="text-sm">Gambar baru: {editImageFile.name}</p>}
                  {editRemoveImage && <p className="text-sm text-red-600">Gambar akan dihapus saat perubahan disimpan.</p>}
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="draft-image-input" className="inline-flex cursor-pointer items-center rounded-md border bg-background px-3 py-2 text-sm font-medium hover:bg-accent">Ganti / Unggah Gambar</label>
                    <input id="draft-image-input" type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only"
                      onChange={(e) => { const f = e.target.files?.[0] ?? null; setEditImageFile(f); if (f) setEditRemoveImage(false); }} />
                    {(detail.payload?.image_url || editImageFile) && (
                      <Button type="button" variant="outline" size="sm"
                        onClick={() => { if (editRemoveImage) { setEditRemoveImage(false); } else { setEditRemoveImage(true); setEditImageFile(null); } }}>
                        {editRemoveImage ? 'Urungkan Hapus Gambar' : 'Hapus Gambar'}
                      </Button>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">PNG, JPG, WebP, atau GIF.</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" disabled={savingEdit} onClick={saveEdit}>{savingEdit ? 'Menyimpan…' : 'Simpan Perubahan'}</Button>
                  <Button type="button" variant="outline" disabled={savingEdit}
                    onClick={() => { setEditing(false); setEditImageFile(null); setEditRemoveImage(false); setDetailError(''); }}>Batal</Button>
                </div>
              </div>
            )}
            {detail.status === 'need_review' && !editing && (
              <div className="space-y-3 border-t pt-4">
                <div className="space-y-2">
                  <Label>Catatan keputusan {'(wajib untuk penolakan)'}</Label>
                  <Textarea rows="3" value={decisionNote} onChange={(event) => setDecisionNote(event.target.value)}
                    placeholder="Opsional untuk persetujuan, wajib untuk penolakan" />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="outline" disabled={Boolean(deciding)} onClick={openEdit}>Edit Draft</Button>
                  <Button type="button" disabled={Boolean(deciding)} onClick={() => decide('approve')}>
                    {deciding === 'approve' ? 'Memproses…' : 'Setujui & Publish'}
                  </Button>
                  <Button type="button" variant="destructive" disabled={Boolean(deciding)} onClick={() => decide('reject')}>
                    {deciding === 'reject' ? 'Memproses…' : 'Tolak'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Dialog>
      {confirmDialog}
    </div>
  );
}
