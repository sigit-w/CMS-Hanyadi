import { useEffect, useRef, useState } from 'react';
import { createQuestionDraft, getJenjangs, getMapels, importFile } from '../api.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { SelectNative } from '@/components/ui/select-native';
import { Separator } from '@/components/ui/separator';
import MathText from '@/components/MathText.jsx';
import { useToastedState } from '@/components/ui/toast';

const CHOICE_TYPES = ['multiple_choice', 'multiple_answer', 'true_false_single'];
const TRUE_FALSE_SINGLE_OPTIONS = [
  { key: 'A', content: 'Benar' },
  { key: 'B', content: 'Salah' }
];
const DEFAULT_STATEMENTS = [
  { text: '', is_correct: true },
  { text: '', is_correct: false }
];
const EMPTY_FORM = {
  stem: '', jenjang: '', mapel: '', question_type: 'multiple_choice', difficulty: 'medium',
  options: [{ key: 'A', content: '' }, { key: 'B', content: '' }, { key: 'C', content: '' }, { key: 'D', content: '' }],
  statements: DEFAULT_STATEMENTS.map((statement) => ({ ...statement })),
  correct_keys: ['A'], correct_key: 'A', answer_text: '', explanation: '', topic: '', stimulus: ''
};

export default function QuestionInput({ onCreated }) {
  const [mapels, setMapels] = useState([]);
  const [jenjangs, setJenjangs] = useState([]);
  const [form, setForm] = useState(EMPTY_FORM);
  const stemRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState('');
  const [sourceType, setSourceType] = useState('file_upload');
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');

  useEffect(() => {
    Promise.all([getMapels(), getJenjangs()])
      .then(([mapelData, jenjangData]) => {
        setMapels(mapelData.mapels ?? []);
        setJenjangs(jenjangData.jenjangs ?? []);
      })
      .catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (!imageFile) { setImagePreview(''); return undefined; }
    const preview = URL.createObjectURL(imageFile);
    setImagePreview(preview);
    return () => URL.revokeObjectURL(preview);
  }, [imageFile]);

  const updateForm = (patch) => setForm((p) => ({ ...p, ...patch }));

  function insertIntoStem(snippet) {
    const el = stemRef.current;
    if (!el) { updateForm({ stem: `${form.stem}${snippet}` }); return; }
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    const next = `${el.value.slice(0, start)}${snippet}${el.value.slice(end)}`;
    updateForm({ stem: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + snippet.length, start + snippet.length);
    });
  }
  const updateOption = (index, content) => setForm((p) => ({ ...p, options: p.options.map((o, i) => i === index ? { ...o, content } : o) }));
  const updateStatement = (index, patch) => setForm((p) => ({
    ...p, statements: p.statements.map((s, i) => i === index ? { ...s, ...patch } : s)
  }));
  const addStatement = () => setForm((p) => p.statements.length >= 5
    ? p
    : { ...p, statements: [...p.statements, { text: '', is_correct: true }] });
  const removeStatement = (index) => setForm((p) => p.statements.length <= 1
    ? p
    : { ...p, statements: p.statements.filter((_, i) => i !== index) });
  const isMultipleAnswer = form.question_type === 'multiple_answer';
  const isTrueFalse = form.question_type === 'true_false';
  const isTrueFalseSingle = form.question_type === 'true_false_single';
  const withOptions = CHOICE_TYPES.includes(form.question_type);

  function handleTypeChange(questionType) {
    setForm((p) => {
      const current = p.correct_keys.length ? p.correct_keys : [p.correct_key].filter(Boolean);
      const nextKeys = questionType === 'true_false_single'
        ? ['A']
        : questionType === 'multiple_answer'
          ? [...new Set([...current, ...p.options.map((option) => option.key)])].slice(0, 1)
          : current.slice(0, 1);
      const statements = questionType === 'true_false' && p.statements.length === 0
        ? DEFAULT_STATEMENTS.map((statement) => ({ ...statement }))
        : p.statements;
      return {
        ...p,
        question_type: questionType,
        options: questionType === 'true_false_single'
          ? TRUE_FALSE_SINGLE_OPTIONS.map((option) => ({ ...option }))
          : p.options,
        statements,
        correct_keys: nextKeys,
        correct_key: nextKeys[0] ?? null
      };
    });
  }

  function toggleCorrectKey(key) {
    setForm((p) => {
      if (p.question_type !== 'multiple_answer') {
        return { ...p, correct_keys: [key], correct_key: key };
      }
      const next = p.correct_keys.includes(key)
        ? p.correct_keys.filter((item) => item !== key)
        : [...p.correct_keys, key];
      return { ...p, correct_keys: next, correct_key: next[0] ?? null };
    });
  }

  async function handleCreate(event) {
    event.preventDefault(); setError(''); setNotice('');
    try {
      if (imageFile) { setError('Draft manual belum mendukung gambar. Tulis pertanyaan dalam bentuk teks tanpa gambar.'); return; }
      if (!form.stem.trim()) { setError('Isi teks pertanyaan terlebih dahulu'); return; }
      if (!form.jenjang) { setError('Pilih jenjang terlebih dahulu'); return; }
      if (!form.mapel) { setError('Pilih mapel terlebih dahulu'); return; }
      let options = []; let correctKeys = []; let statements = [];
      if (isTrueFalse) {
        statements = form.statements.map((s) => ({ text: s.text.trim(), is_correct: Boolean(s.is_correct) }));
        if (statements.length < 1 || statements.length > 5) { setError('Jumlah pernyataan harus 1–5'); return; }
        if (statements.some((s) => !s.text)) { setError('Isi seluruh teks pernyataan'); return; }
        if (!statements.some((s) => s.is_correct)) { setError('Pilih minimal satu pernyataan yang benar'); return; }
      }
      if (withOptions) {
        options = form.options.filter((o) => o.content.trim());
        if (options.length < 2) { setError('Isi minimal dua opsi jawaban'); return; }
        const availableKeys = options.map((o) => o.key);
        correctKeys = form.correct_keys.filter((key) => availableKeys.includes(key));
        if (isMultipleAnswer) {
          if (correctKeys.length < 1) { setError('Pilih minimal satu kunci jawaban benar'); return; }
        } else if (isTrueFalseSingle) {
          if (options.length !== 2 || correctKeys.length !== 1) { setError('Pilih tepat satu jawaban Benar atau Salah'); return; }
        } else {
          correctKeys = correctKeys.length ? correctKeys.slice(0, 1) : [availableKeys[0]];
        }
      }
      const payload = {
        stem: form.stem,
        jenjang: form.jenjang,
        mapel: form.mapel,
        question_type: form.question_type,
        difficulty: form.difficulty,
        topic: form.topic.trim() || null,
        stimulus: form.stimulus.trim() || null
      };
      if (withOptions) {
        payload.options = options.map((o) => ({ key: o.key, content: o.content, is_correct: correctKeys.includes(o.key) }));
        payload.correct_keys = correctKeys;
        payload.correct_key = correctKeys[0] ?? null;
        payload.answer_text = null;
        payload.explanation = form.explanation || null;
      } else if (!isTrueFalse) {
        payload.answer_text = form.answer_text || null;
        payload.explanation = form.explanation || null;
      }
      if (isTrueFalse) payload.statements = statements;
      const data = await createQuestionDraft(payload, imageFile);
      event.target.reset();
      setForm(EMPTY_FORM);
      setImageFile(null);
      onCreated?.();
      const draftId = data?.draft?.id ?? data?.submission?.id ?? data?.id;
      setNotice(draftId
        ? `Draft manual #${draftId} berhasil dikirim ke antrean Need Review.`
        : 'Draft manual berhasil dikirim ke antrean Need Review.');
    } catch (err) {
      if (imageFile && err.status === 400) {
        setError(`Draft manual belum mendukung gambar. Hapus gambar terlebih dahulu lalu kirim kembali. Detail: ${err.message}`);
      } else {
        setError(err.message);
      }
    }
  }

  async function handleImport(event) {
    event.preventDefault(); setError(''); setNotice('');
    if (!selectedFile) { setError('Pilih file CSV atau XLSX dengan kolom jenjang terlebih dahulu'); return; }
    if (!/\.(csv|xlsx)$/i.test(selectedFile.name)) {
      setError('Impor soal hanya menerima file CSV atau XLSX yang memuat kolom jenjang');
      return;
    }
    try {
      const data = await importFile(selectedFile, sourceType);
      setNotice(`Import berhasil: ${data.created} soal dari sumber #${data.source_id} dengan kolom jenjang SD/SMP/SMA sesuai template. Soal impor langsung masuk bank soal.`);
      setSelectedFile(null);
      onCreated?.();
    } catch (err) {
      setError(`Impor soal gagal. Periksa kolom jenjang (SD/SMP/SMA) setelah mapel: ${err.message}`);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold tracking-tight">Buat Soal</h2>
        <p className="text-sm text-muted-foreground">Draft manual masuk antrean Need Review; impor CSV/XLSX langsung masuk bank soal. Daftar soal dengan filter jenjang diperbarui otomatis di bawah halaman ini.</p>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card>
          <CardHeader><CardTitle>Soal Manual</CardTitle><CardDescription>Tulis pertanyaan dalam bentuk teks. Draft menunggu tinjauan sebelum dipakai; gambar belum didukung.</CardDescription></CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={handleCreate}>
              <div className="space-y-2">
                <Label>Pertanyaan</Label>
                <Textarea ref={stemRef} rows="4" value={form.stem} placeholder="Tuliskan pertanyaan…"
                  onChange={(e) => updateForm({ stem: e.target.value })} />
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
                      onClick={() => insertIntoStem(snippet)}>{label}</Button>
                  ))}
                  <span className="w-full text-xs text-muted-foreground">Rumus ditulis dengan $…$ (inline) atau $$…$$ (baris penuh). Hindari pasangan $ liar di luar rumus.</span>
                </div>
                <div className="space-y-2">
                  <Label>Stimulus (opsional, untuk kelompok soal)</Label>
                  <Textarea rows="5" value={form.stimulus} placeholder="Tempel teks stimulus yang sama pada soal-soal satu kelompok…"
                    onChange={(e) => updateForm({ stimulus: e.target.value })} />
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="inline-flex cursor-not-allowed items-center rounded-md border bg-muted px-3 py-2 text-xs font-medium text-muted-foreground opacity-70">Unggah gambar (belum tersedia)</span>
                  <input id="question-image" className="sr-only" type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} />
                  <span className="text-xs text-muted-foreground">Gambar belum didukung untuk draft manual. Tulis pertanyaan dalam bentuk teks.</span>
                </div>
                {imagePreview && (
                  <div className="flex items-center gap-3 rounded-md border border-dashed p-3">
                    <img src={imagePreview} alt="Pratinjau" className="h-20 w-28 rounded bg-muted object-contain" />
                    <div><div className="text-xs text-muted-foreground mb-2">{imageFile?.name}</div>
                      <Button type="button" variant="outline" size="sm" onClick={() => setImageFile(null)}>Hapus gambar</Button></div>
                  </div>
                )}
              </div>
              <Separator />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="space-y-2"><Label>Jenjang</Label>
                  <SelectNative value={form.jenjang} onChange={(e) => updateForm({ jenjang: e.target.value })}>
                    <option value="">Pilih jenjang</option>
                    {jenjangs.map((jenjang) => <option key={jenjang.id} value={jenjang.kode}>{jenjang.kode}</option>)}
                  </SelectNative>
                  {jenjangs.length === 0 && <p className="text-xs text-muted-foreground">Belum ada jenjang tersedia.</p>}</div>
                <div className="space-y-2"><Label>Mapel</Label>
                  <SelectNative value={form.mapel} onChange={(e) => updateForm({ mapel: e.target.value })}>
                    <option value="">Pilih mapel</option>
                    {mapels.map((m) => <option key={m.id} value={m.code}>{m.name}</option>)}
                  </SelectNative>
                  {mapels.length === 0 && <p className="text-xs text-muted-foreground">Belum ada mapel tersedia. Tambahkan mapel di Kelola Mapel.</p>}</div>
                <div className="space-y-2"><Label>Tipe</Label>
                  <SelectNative value={form.question_type} onChange={(e) => handleTypeChange(e.target.value)}>
                    <option value="multiple_choice">Pilihan ganda</option>
                    <option value="true_false">Benar/Salah (Multi Pernyataan)</option>
                    <option value="true_false_single">Benar/Salah (1 Jawaban)</option>
                    <option value="multiple_answer">Pilihan ganda multi-jawaban</option>
                    <option value="short_answer">Jawaban singkat</option>
                    <option value="essay">Esai</option>
                  </SelectNative></div>
                <div className="space-y-2"><Label>Kesulitan</Label>
                  <SelectNative value={form.difficulty} onChange={(e) => updateForm({ difficulty: e.target.value })}>
                    <option value="easy">Mudah</option><option value="medium">Sedang</option><option value="hard">Sulit</option>
                  </SelectNative></div>
                <div className="space-y-2"><Label>Topik (opsional)</Label>
                  <Input value={form.topic} maxLength={128} placeholder="cth: Operasi hitung campuran"
                    onChange={(e) => updateForm({ topic: e.target.value })} /></div>
              </div>

              {withOptions && !isTrueFalseSingle && (
                <div className="space-y-3 rounded-lg border p-4">
                  <Label className="text-sm font-semibold">Opsi Jawaban</Label>
                  {form.options.map((option, index) => (
                    <div className="flex items-center gap-3" key={option.key}>
                      <label className="flex w-14 items-center gap-2 text-sm font-medium">
                        <input
                          type={isMultipleAnswer ? 'checkbox' : 'radio'}
                          name={isMultipleAnswer ? 'correct_keys' : 'correct_key'}
                          className="accent-primary"
                          checked={isMultipleAnswer ? form.correct_keys.includes(option.key) : form.correct_key === option.key}
                          onChange={() => toggleCorrectKey(option.key)}
                        />{option.key}
                      </label>
                      <Input value={option.content} placeholder={`Isi opsi ${option.key}`} onChange={(e) => updateOption(index, e.target.value)} />
                    </div>
                  ))}
                  <p className="text-xs text-muted-foreground">{isMultipleAnswer ? 'Centang semua opsi yang benar (minimal satu).' : 'Pilih radio untuk menandai kunci jawaban benar.'}</p>
                </div>
              )}

              {isTrueFalseSingle && (
                <div className="space-y-3 rounded-lg border p-4">
                  <Label className="text-sm font-semibold">Jawaban Benar/Salah</Label>
                  <p className="text-xs text-muted-foreground">Dua opsi tetap, pilih tepat satu jawaban yang benar.</p>
                  <div className="flex flex-wrap gap-6">
                    {TRUE_FALSE_SINGLE_OPTIONS.map((option) => (
                      <label key={option.key} className="flex items-center gap-2 text-sm">
                        <input type="radio" name="correct_key" className="accent-primary"
                          checked={form.correct_key === option.key}
                          onChange={() => toggleCorrectKey(option.key)} />{option.content}
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {isTrueFalse && (
                <div className="space-y-3 rounded-lg border p-4">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm font-semibold">Pernyataan Benar/Salah</Label>
                    <span className="text-xs text-muted-foreground">{form.statements.length}/5 pernyataan</span>
                  </div>
                  {form.statements.map((statement, index) => (
                    <div className="space-y-2 rounded-md border p-3" key={index}>
                      <div className="flex items-center justify-between gap-3">
                        <Label>Pernyataan {index + 1}</Label>
                        <Button type="button" variant="ghost" size="sm" onClick={() => removeStatement(index)} disabled={form.statements.length <= 1}>Hapus</Button>
                      </div>
                      <Textarea rows="2" value={statement.text} placeholder="Contoh: Dari cerita tersebut, apakah tindakannya baik?"
                        onChange={(e) => updateStatement(index, { text: e.target.value })} />
                      <div className="flex gap-4">
                        <label className="flex items-center gap-2 text-sm">
                          <input type="radio" name={`statement-${index}`} className="accent-primary"
                            checked={statement.is_correct} onChange={() => updateStatement(index, { is_correct: true })} />Benar
                        </label>
                        <label className="flex items-center gap-2 text-sm">
                          <input type="radio" name={`statement-${index}`} className="accent-primary"
                            checked={!statement.is_correct} onChange={() => updateStatement(index, { is_correct: false })} />Salah
                        </label>
                      </div>
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="sm" onClick={addStatement} disabled={form.statements.length >= 5}>Tambah Pernyataan</Button>
                  <p className="text-xs text-muted-foreground">Cerita/ringkasan ditulis di kolom Pertanyaan. Soal benar bila semua pernyataan benar.</p>
                </div>
              )}

              {!withOptions && !isTrueFalse && (
                <div className="space-y-2"><Label>Kunci / Jawaban Teks</Label>
                  <Textarea required rows="2" value={form.answer_text} onChange={(e) => updateForm({ answer_text: e.target.value })} /></div>
              )}

              <div className="space-y-2"><Label>Pembahasan (opsional)</Label>
                <Textarea rows="2" value={form.explanation} onChange={(e) => updateForm({ explanation: e.target.value })} /></div>
              {(form.stem.trim() || form.stimulus.trim() || form.options.some((o) => o.content.trim())) && (
                <div className="space-y-2 rounded-lg border p-4">
                  <Label className="text-sm font-semibold">Pratinjau</Label>
                  {form.stimulus.trim() && (
                    <div className="rounded-md border bg-muted/40 p-3 text-sm">
                      <div className="mb-1 text-xs font-semibold text-muted-foreground">Stimulus</div>
                      <MathText text={form.stimulus} />
                    </div>
                  )}
                  {form.stem.trim() && (
                    <p className="whitespace-pre-wrap text-sm leading-relaxed"><MathText text={form.stem} /></p>
                  )}
                  {withOptions && form.options.filter((o) => o.content.trim()).map((o) => (
                    <p key={o.key} className="text-sm"><span className="font-medium">{o.key}.</span>{' '}<MathText text={o.content} /></p>
                  ))}
                </div>
              )}
              <Button type="submit">Kirim Draft ke Need Review</Button>
            </form>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader><CardTitle>Impor Soal</CardTitle><CardDescription>Unggah file CSV atau XLSX dengan kolom jenjang setelah mapel. Payload tidak diterima.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-md border p-3 text-xs">
              <p className="font-medium">Template impor</p>
              <div className="mt-1 flex flex-wrap gap-3">
                <a className="text-primary underline" href="/templates/template-soal.csv" download>Unduh template CSV</a>
                <a className="text-primary underline" href="/templates/template-soal.xlsx" download>Unduh template XLSX</a>
              </div>
            </div>
            <form className="space-y-4" onSubmit={handleImport}>
              <div className="space-y-2"><Label>Jenis sumber</Label>
                <SelectNative value={sourceType} onChange={(e) => setSourceType(e.target.value)}>
                  <option value="file_upload">Upload file</option><option value="external_collection">Pengumpulan eksternal</option><option value="manual">Input manual</option>
                </SelectNative></div>
              <div className="space-y-2"><Label>File CSV / XLSX</Label>
                <Input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} /></div>
              <Button type="submit" className="w-full">Impor Soal</Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
