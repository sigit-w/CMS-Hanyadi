import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { deleteQuestion, getJenjangs, getMapels, getQuestion, getQuestions, updateQuestion } from '../api.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SelectNative } from '@/components/ui/select-native';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog } from '@/components/ui/dialog';
import { Tabs } from '@/components/ui/tabs';
import { Pagination, usePageSize } from '@/components/ui/pagination';
import { useToastedState } from '@/components/ui/toast';
import MathText from '@/components/MathText.jsx';
import { useConfirm } from '@/components/ui/confirm-dialog';
import QuestionInput from './QuestionInput.jsx';

const STATUS_LABELS = { approved: 'Disetujui', archived: 'Diarsipkan' };
const QUESTION_TYPE_LABELS = {
  multiple_choice: 'Pilihan ganda',
  true_false: 'Benar/Salah (Multi Pernyataan)',
  true_false_single: 'Benar/Salah (1 Jawaban)',
  multiple_answer: 'Pilihan ganda multi-jawaban',
  short_answer: 'Jawaban singkat',
  essay: 'Esai'
};
const INITIAL_FILTERS = {
  usage: 'unused', jenjang: '', mapel: '', status: 'approved', search: '', question_type: ''
};
const PAGE_SIZE_STORAGE_KEY = 'vobs:page-size:questions-dashboard';
const CHOICE_TYPES = ['multiple_choice', 'multiple_answer', 'true_false_single'];
const TRUE_FALSE_SINGLE_OPTIONS = [
  { key: 'A', content: 'Benar', is_correct: true },
  { key: 'B', content: 'Salah', is_correct: false }
];
const DEFAULT_STATEMENTS = [
  { text: '', is_correct: true },
  { text: '', is_correct: false }
];

function defaultOptions() {
  return ['A', 'B', 'C', 'D'].map((key) => ({ key, content: '', is_correct: key === 'A' }));
}

function toEditForm(question) {
  const options = (question.options ?? []).map((option) => ({
    key: option.option_key,
    content: option.content,
    is_correct: Boolean(option.is_correct)
  }));
  const correctKeys = options.filter((option) => option.is_correct).map((option) => option.key);
  return {
    stem: question.stem ?? '',
    jenjang: question.jenjang_kode ?? '',
    mapel: question.mapel_code ?? '',
    question_type: question.question_type ?? 'multiple_choice',
    difficulty: question.difficulty ?? 'medium',
    options: options.length ? options : defaultOptions(),
    statements: (question.statements ?? []).map((statement) => ({
      text: statement.text ?? statement.statement_text ?? '',
      is_correct: Boolean(statement.is_correct)
    })),
    correct_keys: correctKeys,
    correct_key: correctKeys[0] ?? 'A',
    answer_text: question.answer_key?.answer_text ?? '',
    explanation: question.answer_key?.explanation ?? '',
    topic: question.topic ?? '',
    stimulus: question.stimulus ?? ''
  };
}

function jenjangLabel(question) {
  return [question.jenjang_kode, question.jenjang_nama].filter(Boolean).join(' — ') || '—';
}

function formatDate(value) {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('id-ID');
}

export default function Dashboard({ can, refreshKey = 0, tab = 'list', onTabChange = () => {}, onDraftCreated }) {
  const [mapels, setMapels] = useState([]);
  const [jenjangs, setJenjangs] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [pagination, setPagination] = useState({ total: 0 });
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePageSize(PAGE_SIZE_STORAGE_KEY);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useToastedState('error');
  const [detailNotice, setDetailNotice] = useToastedState('success');
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const editStemRef = useRef(null);
  const [editImage, setEditImage] = useState(null);
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useToastedState('error');
  const [confirm, confirmDialog] = useConfirm();
  const listPanelId = useId();
  const latest = useRef({ filters: INITIAL_FILTERS, pageSize });

  latest.current = { filters, pageSize };

  const refreshQuestions = useCallback(async (nextFilters, nextPage, limit) => {
    const data = await getQuestions({ ...nextFilters, page: nextPage, limit });
    setQuestions(data.questions ?? []);
    setPagination(data.pagination ?? { total: 0 });
  }, []);

  function reload(nextFilters, nextPage, limit) {
    setLoading(true);
    setError('');
    refreshQuestions(nextFilters, nextPage, limit)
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
        await refreshQuestions(INITIAL_FILTERS, 1, pageSize);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [refreshQuestions]);

  useEffect(() => {
    if (refreshKey === 0) return;
    const current = latest.current;
    setPage(1);
    reload(current.filters, 1, current.pageSize);
  }, [refreshKey, refreshQuestions]);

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

  async function handleDelete(question) {
    const approved = await confirm({
      title: 'Hapus soal',
      description: `Hapus soal #${question.id}? Soal akan diarsipkan dan tidak tampil di daftar aktif.`,
      confirmLabel: 'Hapus soal',
      destructive: true
    });
    if (!approved) return;
    setError(''); setNotice(''); setDeletingId(question.id);
    try {
      await deleteQuestion(question.id);
      setNotice(`Soal #${question.id} berhasil dihapus dari daftar aktif.`);
      const targetPage = questions.length === 1 && page > 1 ? page - 1 : page;
      setPage(targetPage);
      await refreshQuestions(filters, targetPage, pageSize);
    } catch (err) { setError(err.message); }
    finally { setDeletingId(null); }
  }

  async function openDetail(question) {
    setDetail({ ...question, options: [], answer_key: null });
    setDetailError('');
    setDetailNotice('');
    setEditing(false);
    setEditForm(null);
    setEditImage(null);
    setEditError('');
    setDetailLoading(true);
    try {
      const data = await getQuestion(question.id);
      setDetail(data);
      setEditForm(toEditForm(data));
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDetail() {
    setDetail(null);
    setDetailError('');
    setDetailNotice('');
    setEditing(false);
    setEditForm(null);
    setEditImage(null);
    setEditError('');
  }

  function updateEditForm(patch) {
    setEditForm((current) => ({ ...current, ...patch }));
  }

  function insertIntoEditStem(snippet) {
    const el = editStemRef.current;
    setEditForm((current) => {
      if (!el) return { ...current, stem: `${current.stem ?? ''}${snippet}` };
      const start = el.selectionStart ?? el.value.length;
      const end = el.selectionEnd ?? start;
      const next = `${el.value.slice(0, start)}${snippet}${el.value.slice(end)}`;
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + snippet.length, start + snippet.length);
      });
      return { ...current, stem: next };
    });
  }

  function handleEditTypeChange(questionType) {
    setEditForm((current) => {
      const isChoice = CHOICE_TYPES.includes(questionType);
      const isSingle = questionType === 'true_false_single';
      const keys = isSingle
        ? ['A']
        : isChoice ? (current.correct_keys.length ? current.correct_keys : ['A']) : [];
      const statements = questionType === 'true_false' && current.statements.length === 0
        ? DEFAULT_STATEMENTS.map((statement) => ({ ...statement }))
        : current.statements;
      return {
        ...current,
        question_type: questionType,
        options: isSingle
          ? TRUE_FALSE_SINGLE_OPTIONS.map((option) => ({ ...option }))
          : isChoice ? (current.options.length ? current.options : defaultOptions()) : [],
        statements,
        correct_keys: keys,
        correct_key: keys[0] ?? null
      };
    });
  }

  function toggleCorrectKey(key) {
    setEditForm((current) => {
      if (current.question_type !== 'multiple_answer') {
        return { ...current, correct_keys: [key], correct_key: key };
      }
      const next = current.correct_keys.includes(key)
        ? current.correct_keys.filter((item) => item !== key)
        : [...current.correct_keys, key];
      return { ...current, correct_keys: next, correct_key: next[0] ?? null };
    });
  }

  async function handleSaveEdit(event) {
    event.preventDefault();
    if (!detail || !editForm) return;
    setEditError(''); setDetailNotice(''); setEditSaving(true);
    try {
      if (!editForm.jenjang) { setEditError('Pilih jenjang terlebih dahulu'); return; }
      if (!editForm.mapel) { setEditError('Pilih mapel terlebih dahulu'); return; }
      const isChoice = CHOICE_TYPES.includes(editForm.question_type);
      const isTrueFalse = editForm.question_type === 'true_false';
      const isTrueFalseSingle = editForm.question_type === 'true_false_single';
      let options = [];
      let correctKeys = [];
      let statements = [];
      if (isTrueFalse) {
        statements = editForm.statements.map((statement) => ({ text: statement.text.trim(), is_correct: Boolean(statement.is_correct) }));
        if (statements.length < 1 || statements.length > 5) { setEditError('Jumlah pernyataan harus 1–5'); return; }
        if (statements.some((statement) => !statement.text)) { setEditError('Isi seluruh teks pernyataan'); return; }
        if (!statements.some((statement) => statement.is_correct)) { setEditError('Pilih minimal satu pernyataan yang benar'); return; }
      }
      if (isChoice) {
        options = isTrueFalseSingle
          ? TRUE_FALSE_SINGLE_OPTIONS.map((option) => ({ ...option }))
          : editForm.options.filter((option) => option.content.trim());
        if (options.length < 2) { setEditError('Isi minimal dua opsi jawaban'); return; }
        const availableKeys = options.map((option) => option.key);
        correctKeys = editForm.correct_keys.filter((key) => availableKeys.includes(key));
        if (editForm.question_type === 'multiple_answer') {
          if (correctKeys.length < 1) { setEditError('Pilih minimal satu kunci jawaban benar'); return; }
        } else if (isTrueFalseSingle) {
          if (correctKeys.length !== 1) { setEditError('Pilih tepat satu jawaban Benar atau Salah'); return; }
        } else {
          correctKeys = correctKeys.length ? correctKeys.slice(0, 1) : [availableKeys[0]];
        }
      }
      const payload = {
        stem: editForm.stem,
        jenjang: editForm.jenjang,
        mapel: editForm.mapel,
        question_type: editForm.question_type,
        difficulty: editForm.difficulty,
        topic: editForm.topic?.trim() ? editForm.topic.trim() : null,
        stimulus: editForm.stimulus?.trim() ? editForm.stimulus.trim() : null
      };
      if (isChoice) {
        payload.options = options.map((option) => ({
          key: option.key,
          content: option.content,
          is_correct: correctKeys.includes(option.key)
        }));
        payload.correct_keys = correctKeys;
        payload.answer_text = null;
        payload.explanation = editForm.explanation || null;
      }
      if (isTrueFalse) {
        payload.statements = statements;
      } else if (!isChoice) {
        payload.answer_text = editForm.answer_text || null;
        payload.explanation = editForm.explanation || null;
      }
      await updateQuestion(detail.id, payload, editImage);
      const data = await getQuestion(detail.id);
      setDetail(data);
      setEditForm(toEditForm(data));
      setEditImage(null);
      setEditing(false);
      const mapelChanged = Boolean(filters.mapel) && filters.mapel !== editForm.mapel;
      const jenjangChanged = Boolean(filters.jenjang) && filters.jenjang !== editForm.jenjang;
      const filtersChanged = mapelChanged || jenjangChanged;
      const nextFilters = filtersChanged ? {
        ...filters,
        ...(mapelChanged ? { mapel: editForm.mapel } : {}),
        ...(jenjangChanged ? { jenjang: editForm.jenjang } : {})
      } : filters;
      const nextPage = filtersChanged ? 1 : page;
      if (filtersChanged) {
        setFilters(nextFilters);
        setPage(nextPage);
      }
      const adjustedFilters = [
        mapelChanged ? `mapel ${mapels.find((item) => item.code === editForm.mapel)?.name ?? editForm.mapel}` : null,
        jenjangChanged ? `jenjang ${jenjangs.find((item) => item.kode === editForm.jenjang)?.nama ?? editForm.jenjang}` : null
      ].filter(Boolean);
      setDetailNotice(adjustedFilters.length
        ? `Perubahan soal berhasil disimpan. Filter ${adjustedFilters.join(' dan ')} disesuaikan.`
        : 'Perubahan soal berhasil disimpan.');
      await refreshQuestions(nextFilters, nextPage, pageSize);
    } catch (err) {
      setEditError(err.message);
    } finally {
      setEditSaving(false);
    }
  }

  const total = pagination.total ?? 0;
  const editIsChoice = editForm ? CHOICE_TYPES.includes(editForm.question_type) : false;
  const editIsTrueFalse = editForm?.question_type === 'true_false';
  const editIsTrueFalseSingle = editForm?.question_type === 'true_false_single';
  const editIsMultiple = editForm?.question_type === 'multiple_answer';

  const listContent = (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Daftar Soal</h2>
        <p className="text-sm text-muted-foreground">Kelola bank soal berdasarkan pemakaian, jenjang, mapel, tipe, status, dan kata kunci.</p>
      </div>

      <Tabs
        value={filters.usage}
        onValueChange={(usage) => applyFilter({ usage })}
        tabs={[
          {
            value: 'unused',
            label: 'Belum Dipakai',
            panelId: listPanelId,
            content: (
              <>
                {can('questions.read') && (
        <Card>
          <CardHeader className="pb-4">
            <CardTitle className="text-base">Filter</CardTitle>
            <CardDescription>Persempit daftar soal berdasarkan jenjang, mapel, tipe soal, status, dan kata kunci.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
              <div className="space-y-2"><Label>Jenjang</Label>
                <SelectNative value={filters.jenjang} onChange={(e) => applyFilter({ jenjang: e.target.value })}>
                  <option value="">Semua jenjang</option>
                  {jenjangs.map((jenjang) => <option key={jenjang.id} value={jenjang.kode}>{jenjang.kode}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-2"><Label>Mapel</Label>
                <SelectNative value={filters.mapel} onChange={(e) => applyFilter({ mapel: e.target.value })}>
                  <option value="">Semua mapel</option>
                  {mapels.map((m) => <option key={m.id} value={m.code}>{m.name}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-2"><Label>Tipe soal</Label>
                <SelectNative value={filters.question_type} onChange={(e) => applyFilter({ question_type: e.target.value })}>
                  <option value="">Semua tipe</option>
                  {Object.entries(QUESTION_TYPE_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-2"><Label>Status</Label>
                <SelectNative value={filters.status} onChange={(e) => applyFilter({ status: e.target.value })}>
                  <option value="approved">Disetujui (aktif)</option>
                  <option value="archived">Diarsipkan</option>
                </SelectNative>
              </div>
              <div className="space-y-2"><Label>Cari</Label>
                <div className="relative"><Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input className="pl-8" value={filters.search} placeholder="Kata kunci soal" onChange={(e) => applyFilter({ search: e.target.value })} />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {can('questions.read') && (
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
            <div><CardTitle className="text-base">Bank Soal</CardTitle><CardDescription>{total} soal ditemukan</CardDescription></div>
            <Badge variant="secondary">{total}</Badge>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="space-y-3">{[1,2,3].map((i) => <Skeleton key={i} className="h-20 w-full" />)}</div>
            ) : questions.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-lg border border-dashed py-12 text-center">
                <p className="text-sm font-medium">Belum ada soal</p>
                <p className="text-sm text-muted-foreground">Ubah filter atau buat soal melalui tab Buat Soal.</p>
              </div>
            ) : (
              <ul className="m-0 list-none divide-y rounded-md border p-0">
                {questions.map((question) => (
                  <li key={question.id} className="cursor-pointer p-4 hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    tabIndex={0} onClick={() => openDetail(question)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        openDetail(question);
                      }
                    }}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-xs font-mono text-muted-foreground">#{question.id}</span>
                          <Badge variant="outline">{jenjangLabel(question)}</Badge>
                          <Badge variant="outline">{question.mapel_name ?? question.mapel_code ?? '—'}</Badge>
                          <Badge variant="secondary" className="capitalize">{STATUS_LABELS[question.status] ?? question.status}</Badge>
                        </div>
                        <p className="text-sm leading-snug line-clamp-2"><MathText text={question.stem} /></p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {QUESTION_TYPE_LABELS[question.question_type] ?? question.question_type} · {question.difficulty} · kunci: {question.has_answer_key ? 'ada' : 'belum'} · sumber: {question.source_type ?? 'manual'} · pemakaian: {question.usage_count ?? 0} lembar aktif{question.topic ? ` · topik: ${question.topic}` : ''}
                        </p>
                        {(question.sheets ?? []).length > 0 && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Lembar: {question.sheets.map((sheet) => sheet.code).join(', ')}
                          </p>
                        )}
                      </div>
                      {can('questions.delete') && (
                        <Button variant="ghost" size="icon" className="shrink-0 text-muted-foreground hover:text-destructive"
                          disabled={deletingId === question.id}
                          onClick={(event) => { event.stopPropagation(); handleDelete(question); }}
                          onKeyDown={(event) => event.stopPropagation()}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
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
      )}

      <Dialog open={Boolean(detail)} onClose={closeDetail} title={`${editing ? 'Edit' : 'Detail'} Soal #${detail?.id ?? ''}`}>
        {detailLoading && (
          <div className="space-y-3">{[1, 2, 3].map((i) => <Skeleton key={i} className="h-16 w-full" />)}</div>
        )}

        {detail && !detailLoading && !editing && (
          <div className="space-y-5">
            {can('questions.update') && (
              <div className="flex justify-end">
                <Button variant="outline" size="sm" onClick={() => {
                  setEditForm(toEditForm(detail));
                  setEditImage(null);
                  setEditError('');
                  setEditing(true);
                }}>Edit soal</Button>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline">{jenjangLabel(detail)}</Badge>
              <Badge variant="outline">{detail.mapel_name ?? detail.mapel_code ?? '—'}</Badge>
              <Badge variant="secondary">{STATUS_LABELS[detail.status] ?? detail.status}</Badge>
              <span className="text-xs text-muted-foreground">{QUESTION_TYPE_LABELS[detail.question_type] ?? detail.question_type} · {detail.difficulty}{detail.topic ? ` · topik: ${detail.topic}` : ''}</span>
            </div>
            {detail.stimulus && (
              <div className="rounded-md border bg-muted/40 p-3">
                <div className="mb-1 text-xs font-semibold text-muted-foreground">Stimulus</div>
                <p className="whitespace-pre-wrap text-sm leading-relaxed"><MathText text={detail.stimulus} /></p>
              </div>
            )}
            <div>
              <div className="mb-1 text-xs font-medium text-muted-foreground">Pertanyaan</div>
              <p className="whitespace-pre-wrap text-sm font-normal leading-relaxed"><MathText text={detail.stem} /></p>
            </div>
            {detail.image_url && (
              <img src={detail.image_url} alt="Gambar soal" className="max-h-72 rounded-md border object-contain" />
            )}
            {detail.options?.length > 0 && (
              <div>
                <div className="mb-2 text-xs font-medium text-muted-foreground">Pilihan jawaban</div>
                <ul className="space-y-2">
                  {detail.options.map((option) => (
                    <li key={option.id} className={`flex gap-3 rounded-md border p-3 text-sm ${option.is_correct ? 'border-primary bg-primary/5' : ''}`}>
                      <span className="font-mono text-xs text-muted-foreground">{option.option_key}</span>
                      <span className="whitespace-pre-wrap font-normal"><MathText text={option.content} /></span>
                      {option.is_correct && <Badge variant="secondary" className="ml-auto">Kunci</Badge>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {(detail.answer_key?.answer_text || detail.answer_key?.explanation) && (
              <div className="space-y-2 rounded-md border bg-muted/30 p-3">
                <div className="text-xs font-medium text-muted-foreground">Kunci &amp; pembahasan</div>
                {detail.answer_key.answer_text && (
                  <p className="whitespace-pre-wrap text-sm font-normal"><MathText text={detail.answer_key.answer_text} /></p>
                )}
                {detail.answer_key.explanation && (
                  <p className="whitespace-pre-wrap text-sm font-normal text-muted-foreground"><MathText text={detail.answer_key.explanation} /></p>
                )}
              </div>
            )}
            <div className="border-t pt-3 text-xs text-muted-foreground">
              Sumber: {detail.source_label ?? detail.source_type ?? 'manual'} · Dibuat {formatDate(detail.created_at)} · Diperbarui {formatDate(detail.updated_at)}
            </div>
          </div>
        )}

        {detail && editForm && !detailLoading && editing && (
          <form className="space-y-5" onSubmit={handleSaveEdit}>
            <div className="space-y-2">
              <Label>Pertanyaan</Label>
              <Textarea ref={editStemRef} rows="4" value={editForm.stem}
                onChange={(event) => updateEditForm({ stem: event.target.value })} />
              <div className="flex flex-wrap gap-1.5">
                {[
                  ['Pecahan', '\\frac{}{}'],
                  ['Akar', '\\sqrt{}'],
                  ['Pangkat', '^{}'],
                  ['Indeks', '_{}'],
                  ['Kali', '\\times '],
                  ['≤', '\\le '],
                  ['π', '\\pi '],
                  ['Derajat', '^\\circ ']
                ].map(([label, snippet]) => (
                  <Button key={label} type="button" variant="outline" size="sm"
                    onClick={() => insertIntoEditStem(snippet)}>{label}</Button>
                ))}
                <span className="w-full text-xs text-muted-foreground">Rumus ditulis dengan $…$ (inline) atau $$…$$ (baris penuh).</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Stimulus (opsional, untuk kelompok soal)</Label>
              <Textarea rows="5" value={editForm.stimulus ?? ''}
                placeholder="Tempel teks stimulus yang sama pada soal-soal satu kelompok…"
                onChange={(event) => updateEditForm({ stimulus: event.target.value })} />
            </div>
            <div className="space-y-2">
              <Label>Gambar soal</Label>
              <div className="flex flex-wrap items-center gap-3">
                <Label className="inline-flex cursor-pointer items-center rounded-md border bg-background px-3 py-2 text-xs font-medium shadow-sm hover:bg-accent"
                  htmlFor="edit-question-image">Ganti gambar</Label>
                <input id="edit-question-image" className="sr-only" type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(event) => setEditImage(event.target.files?.[0] ?? null)} />
                <span className="text-xs text-muted-foreground">{editImage ? editImage.name : 'Biarkan kosong untuk mempertahankan gambar lama'}</span>
              </div>
              {detail.image_url && !editImage && (
                <img src={detail.image_url} alt="Gambar soal saat ini" className="max-h-48 rounded-md border object-contain" />
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-2"><Label>Jenjang</Label>
                <SelectNative value={editForm.jenjang} onChange={(event) => updateEditForm({ jenjang: event.target.value })}>
                  <option value="">Pilih jenjang</option>
                  {jenjangs.map((item) => <option key={item.id} value={item.kode}>{item.kode}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-2"><Label>Mapel</Label>
                <SelectNative value={editForm.mapel} onChange={(event) => updateEditForm({ mapel: event.target.value })}>
                  <option value="">Pilih mapel</option>
                  {mapels.map((item) => <option key={item.code} value={item.code}>{item.name}</option>)}
                </SelectNative>
                {mapels.length === 0 && <p className="text-xs text-muted-foreground">Belum ada mapel tersedia di tabel mapel.</p>}
              </div>
              <div className="space-y-2"><Label>Tipe</Label>
                <SelectNative value={editForm.question_type} onChange={(event) => handleEditTypeChange(event.target.value)}>
                  <option value="multiple_choice">Pilihan ganda</option>
                  <option value="true_false">Benar/Salah (Multi Pernyataan)</option>
                  <option value="true_false_single">Benar/Salah (1 Jawaban)</option>
                  <option value="multiple_answer">Pilihan ganda multi-jawaban</option>
                  <option value="short_answer">Jawaban singkat</option>
                  <option value="essay">Esai</option>
                </SelectNative>
              </div>
              <div className="space-y-2"><Label>Kesulitan</Label>
                <SelectNative value={editForm.difficulty} onChange={(event) => updateEditForm({ difficulty: event.target.value })}>
                  <option value="easy">Mudah</option>
                  <option value="medium">Sedang</option>
                  <option value="hard">Sulit</option>
                </SelectNative>
              </div>
              <div className="space-y-2"><Label>Topik (opsional)</Label>
                <Input value={editForm.topic ?? ''} maxLength={128} placeholder="cth: Operasi hitung campuran"
                  onChange={(event) => updateEditForm({ topic: event.target.value })} />
                <p className="text-xs text-muted-foreground">Kosongkan untuk menghapus topik.</p>
              </div>
            </div>
            {editIsChoice && !editIsTrueFalseSingle && (
              <div className="space-y-3 rounded-lg border p-4">
                <Label className="text-sm font-semibold">Opsi Jawaban</Label>
                {editForm.options.map((option, index) => (
                  <div className="flex items-center gap-3" key={option.key}>
                    <label className="flex w-14 items-center gap-2 text-sm font-medium">
                      <input type={editIsMultiple ? 'checkbox' : 'radio'}
                        checked={editIsMultiple ? editForm.correct_keys.includes(option.key) : editForm.correct_key === option.key}
                        onChange={() => toggleCorrectKey(option.key)} className="accent-primary" />{option.key}
                    </label>
                    <Input value={option.content} placeholder={`Isi opsi ${option.key}`}
                      onChange={(event) => setEditForm((current) => ({
                        ...current,
                        options: current.options.map((item, i) => i === index ? { ...item, content: event.target.value } : item)
                      }))} />
                  </div>
                ))}
              </div>
            )}
            {editIsTrueFalseSingle && (
              <div className="space-y-3 rounded-lg border p-4">
                <Label className="text-sm font-semibold">Jawaban Benar/Salah</Label>
                <p className="text-xs text-muted-foreground">Pilih tepat satu jawaban yang benar.</p>
                <div className="flex flex-wrap gap-6">
                  {TRUE_FALSE_SINGLE_OPTIONS.map((option) => (
                    <label key={option.key} className="flex items-center gap-2 text-sm">
                      <input type="radio" name="edit-true-false-single" className="accent-primary"
                        checked={editForm.correct_key === option.key}
                        onChange={() => toggleCorrectKey(option.key)} />{option.content}
                    </label>
                  ))}
                </div>
              </div>
            )}
            {editIsTrueFalse && (
              <div className="space-y-3 rounded-lg border p-4">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-semibold">Pernyataan Benar/Salah</Label>
                  <span className="text-xs text-muted-foreground">{editForm.statements.length}/5 pernyataan</span>
                </div>
                {editForm.statements.map((statement, index) => (
                  <div className="space-y-2 rounded-md border p-3" key={index}>
                    <div className="flex items-center justify-between gap-3">
                      <Label>Pernyataan {index + 1}</Label>
                      <Button type="button" variant="ghost" size="sm"
                        disabled={editForm.statements.length <= 1}
                        onClick={() => updateEditForm({
                          statements: editForm.statements.filter((_, i) => i !== index)
                        })}>Hapus</Button>
                    </div>
                    <Textarea rows="2" value={statement.text}
                      onChange={(event) => updateEditForm({
                        statements: editForm.statements.map((item, i) => i === index ? { ...item, text: event.target.value } : item)
                      })} />
                    <div className="flex gap-4">
                      <label className="flex items-center gap-2 text-sm">
                        <input type="radio" name={`edit-statement-${index}`} className="accent-primary"
                          checked={statement.is_correct}
                          onChange={() => updateEditForm({
                            statements: editForm.statements.map((item, i) => i === index ? { ...item, is_correct: true } : item)
                          })} />Benar
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input type="radio" name={`edit-statement-${index}`} className="accent-primary"
                          checked={!statement.is_correct}
                          onChange={() => updateEditForm({
                            statements: editForm.statements.map((item, i) => i === index ? { ...item, is_correct: false } : item)
                          })} />Salah
                      </label>
                    </div>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm"
                  disabled={editForm.statements.length >= 5}
                  onClick={() => updateEditForm({
                    statements: editForm.statements.length >= 5
                      ? editForm.statements
                      : [...editForm.statements, { text: '', is_correct: true }]
                  })}>Tambah Pernyataan</Button>
              </div>
            )}
            {!editIsChoice && !editIsTrueFalse && (
              <div className="space-y-2"><Label>Kunci / Jawaban Teks</Label>
                <Textarea rows="2" value={editForm.answer_text}
                  onChange={(event) => updateEditForm({ answer_text: event.target.value })} />
              </div>
            )}
            <div className="space-y-2"><Label>Pembahasan (opsional)</Label>
              <Textarea rows="2" value={editForm.explanation}
                onChange={(event) => updateEditForm({ explanation: event.target.value })} />
            </div>
            <div className="flex justify-end gap-2 border-t pt-4">
              <Button type="button" variant="outline" disabled={editSaving}
                onClick={() => { setEditing(false); setEditError(''); }}>Batal</Button>
              <Button type="submit" disabled={editSaving}>{editSaving ? 'Menyimpan…' : 'Simpan Perubahan'}</Button>
            </div>
          </form>
        )}
      </Dialog>
              </>
            )
          },
          { value: 'used', label: 'Sudah Dipakai', panelId: listPanelId }
        ]}
      />
    </div>
  );

  const tabs = [];
  if (can('questions.create')) {
    tabs.push({ value: 'create', label: 'Buat Soal', content: <QuestionInput onCreated={onDraftCreated} /> });
  }
  tabs.push({ value: 'list', label: 'Daftar Soal', content: listContent });

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Manajemen Soal</h1>
        <p className="text-sm text-muted-foreground">Buat draft soal untuk ditinjau, lalu kelola soal yang sudah disetujui.</p>
      </div>
      <Tabs value={tab} onValueChange={onTabChange} tabs={tabs} />
      {confirmDialog}
    </div>
  );
}
