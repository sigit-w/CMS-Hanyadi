import { useEffect, useState } from 'react';
import {
  createProgramBelajar,
  deleteProgramBelajar,
  getJenjangs,
  getProgramsBelajar,
  getMapels,
  getProgramMapels,
  setProgramMapels,
  updateProgramBelajar,
  getBillingModel
} from '../api.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { SelectNative } from '@/components/ui/select-native';
import { useToastedState } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pagination } from '@/components/ui/pagination';
import { usePagination } from '../hooks/usePagination.js';

const DAYS = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];
const EMPTY_SCHEDULE = { day: 'Senin', start_time: '08:00', end_time: '10:00' };
const EMPTY_FORM = {
  name: '', jenjang: '', kelas: '', description: '', biaya: '',
  sessions: [{ name: 'Sesi 1', schedules: [{ ...EMPTY_SCHEDULE }] }],
  billing_mode: 'monthly', monthly_amount: '', monthly_due_day: '', billing_start_date: '', upfront_installments: '1'
};
const currency = new Intl.NumberFormat('id-ID', {
  style: 'currency', currency: 'IDR', maximumFractionDigits: 2
});

function toForm(program) {
  return {
    name: program.name ?? '',
    jenjang: program.jenjang_kode ?? '',
    kelas: String(program.kelas ?? ''),
    description: program.description ?? '',
    biaya: String(Number(program.biaya ?? 0)),
    billing_mode: program.billing_mode ?? 'monthly',
    monthly_amount: program.monthly_amount == null ? '' : String(Number(program.monthly_amount)),
    monthly_due_day: program.monthly_due_day == null ? '' : String(program.monthly_due_day),
    billing_start_date: program.billing_start_date ? String(program.billing_start_date).slice(0, 10) : '',
    upfront_installments: String(program.upfront_installments ?? 1),
    sessions: (program.sessions ?? []).map((session, sessionIndex) => ({
      name: session.name ?? `Sesi ${sessionIndex + 1}`,
      schedules: (session.schedules ?? []).map((schedule) => ({
        day: schedule.day,
        start_time: schedule.start_time,
        end_time: schedule.end_time
      }))
    }))
  };
}

function validateForm(form) {
  if (!form.name.trim()) return 'Nama program wajib diisi';
  if (!form.jenjang) return 'Pilih jenjang terlebih dahulu';
  const kelas = Number(form.kelas);
  if (!Number.isInteger(kelas) || kelas < 1 || kelas > 12) return 'Kelas harus angka bulat 1 sampai 12';
  const biaya = Number(form.biaya || 0);
  if (!Number.isFinite(biaya) || biaya < 0) return 'Biaya harus angka nonnegative';
  if (!['monthly', 'upfront'].includes(form.billing_mode)) return 'Mode tagihan harus monthly atau upfront';
  if (form.monthly_amount !== '' && (!Number.isFinite(Number(form.monthly_amount)) || Number(form.monthly_amount) < 0)) return 'monthly_amount harus angka nonnegative';
  if (form.monthly_due_day !== '' && (!Number.isInteger(Number(form.monthly_due_day)) || Number(form.monthly_due_day) < 1 || Number(form.monthly_due_day) > 28)) return 'monthly_due_day harus 1-28';
  if (!Number.isInteger(Number(form.upfront_installments || 1)) || Number(form.upfront_installments || 1) < 1) return 'Tenor cicilan harus >= 1';
  if (!Array.isArray(form.sessions) || form.sessions.length === 0) return 'Tambahkan minimal satu sesi';
  for (const [sessionIndex, session] of form.sessions.entries()) {
    if (!session.name?.trim()) return `Nama sesi ${sessionIndex + 1} wajib diisi`;
    if (!Array.isArray(session.schedules) || session.schedules.length === 0) return `Sesi ${sessionIndex + 1}: tambahkan minimal satu jadwal`;
    const seen = new Set();
    for (const [index, schedule] of session.schedules.entries()) {
      if (!DAYS.includes(schedule.day)) return `Sesi ${sessionIndex + 1}, jadwal ${index + 1}: hari tidak valid`;
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(schedule.start_time) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(schedule.end_time)) {
        return `Sesi ${sessionIndex + 1}, jadwal ${index + 1}: jam harus berformat HH:MM`;
      }
      if (schedule.end_time <= schedule.start_time) return `Sesi ${sessionIndex + 1}, jadwal ${index + 1}: jam selesai harus setelah jam mulai`;
      const key = `${schedule.day}|${schedule.start_time}|${schedule.end_time}`;
      if (seen.has(key)) return `Sesi ${sessionIndex + 1}: jadwal duplikat ${key.replaceAll('|', ' ')}`;
      seen.add(key);
    }
  }
  return '';
}

export default function ProgramBelajarManagement({ tab = 'create', onTabChange = () => {} }) {
  const [programs, setPrograms] = useState([]);
  const [jenjangs, setJenjangs] = useState([]);
  const { pagedRows, pagination } = usePagination(programs, 'vobs:page-size:program-belajar');
  const [allMapels, setAllMapels] = useState([]);
  const [selectedMapels, setSelectedMapels] = useState([]);
  const [billingModel, setBillingModel] = useState('paket');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  async function load() {
    const data = await getProgramsBelajar();
    setPrograms(data.programs ?? []);
  }

  useEffect(() => {
    let active = true;
    Promise.all([load(), getJenjangs(), getMapels({ include_inactive: true }), getBillingModel()])
      .then(([, jenjangData, mapelData, billingData]) => {
        if (active) {
          setJenjangs(jenjangData.jenjangs ?? []);
          setAllMapels(mapelData.mapels ?? []);
          setBillingModel(billingData.billing_model ?? 'paket');
        }
      })
      .catch((err) => { if (active) setError(err.message); });
    return () => { active = false; };
  }, []);

  async function run(action, message) {
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await action();
      await load();
      setNotice(message);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function resetForm() {
    setForm({ ...EMPTY_FORM, sessions: [{ name: 'Sesi 1', schedules: [{ ...EMPTY_SCHEDULE }] }] });
    setEditingId(null);
  }

  function updateForm(patch) {
    setForm((current) => ({ ...current, ...patch }));
  }

  function updateSchedule(sessionIndex, index, patch) {
    setForm((current) => ({
      ...current,
      sessions: current.sessions.map((session, i) => i === sessionIndex ? {
        ...session,
        schedules: session.schedules.map((schedule, j) => j === index ? { ...schedule, ...patch } : schedule)
      } : session)
    }));
  }

  function updateSession(sessionIndex, patch) {
    setForm((current) => ({
      ...current,
      sessions: current.sessions.map((session, i) => i === sessionIndex ? { ...session, ...patch } : session)
    }));
  }

  function addSession() {
    setForm((current) => ({
      ...current,
      sessions: [...current.sessions, { name: `Sesi ${current.sessions.length + 1}`, schedules: [{ ...EMPTY_SCHEDULE }] }]
    }));
  }

  function removeSession(sessionIndex) {
    setForm((current) => ({ ...current, sessions: current.sessions.filter((_, i) => i !== sessionIndex) }));
  }

  function addSchedule(sessionIndex) {
    setForm((current) => ({
      ...current,
      sessions: current.sessions.map((session, i) => i === sessionIndex
        ? { ...session, schedules: [...session.schedules, { ...EMPTY_SCHEDULE }] } : session)
    }));
  }

  function removeSchedule(sessionIndex, index) {
    setForm((current) => ({
      ...current,
      sessions: current.sessions.map((session, i) => i === sessionIndex
        ? { ...session, schedules: session.schedules.filter((_, j) => j !== index) } : session)
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const validationError = validateForm(form);
    if (validationError) { setError(validationError); return; }
    if (billingModel === 'bulanan' && selectedMapels.length === 0) {
      setError('Mode bulanan: pilih minimal satu mata pelajaran untuk paket ini');
      return;
    }
    const payload = {
      name: form.name.trim(),
      jenjang: form.jenjang,
      kelas: Number(form.kelas),
      description: form.description.trim(),
      biaya: billingModel === 'bulanan' ? 0 : Number(form.biaya || 0),
      sessions: form.sessions.map((session) => ({ ...session, name: session.name.trim() })),
      billing_mode: billingModel === 'bulanan' ? 'monthly' : 'upfront',
      monthly_amount: billingModel === 'bulanan' ? null : (form.monthly_amount === '' ? null : Number(form.monthly_amount)),
      monthly_due_day: form.monthly_due_day === '' ? null : Number(form.monthly_due_day),
      billing_start_date: form.billing_start_date || null,
      upfront_installments: Number(form.upfront_installments || 1)
    };
    const wasEditing = Boolean(editingId);
    await run(async () => {
      let programId = editingId;
      if (wasEditing) await updateProgramBelajar(editingId, payload);
      else { const created = await createProgramBelajar(payload); programId = created.program?.id ?? created.id ?? null; }
      if (programId) await setProgramMapels(programId, selectedMapels);
      resetForm();
      setSelectedMapels([]);
    }, wasEditing ? 'Program belajar diperbarui' : 'Program belajar ditambahkan');
  }

  async function handleDelete(program) {
    const approved = await confirm({
      title: 'Hapus program belajar',
      description: `Hapus program belajar "${program.name}" beserta jadwalnya?`,
      confirmLabel: 'Hapus program',
      destructive: true
    });
    if (!approved) return;
    await run(() => deleteProgramBelajar(program.id), `Program belajar ${program.name} dihapus`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Kelola Program Belajar</h1>
        <p className="text-sm text-muted-foreground">
          Tambah, ubah, atau hapus program belajar. Satu program dapat memiliki beberapa jadwal hari dan jam.
        </p>
      </div>
      <div className="flex gap-2 border-b" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'create'} className={`px-4 py-2 text-sm font-medium ${tab === 'create' ? 'border-b-2 border-primary' : 'text-muted-foreground'}`} onClick={() => onTabChange('create')}>Create</button>
        <button type="button" role="tab" aria-selected={tab === 'list'} className={`px-4 py-2 text-sm font-medium ${tab === 'list' ? 'border-b-2 border-primary' : 'text-muted-foreground'}`} onClick={() => onTabChange('list')}>Data</button>
      </div>
      {tab === 'create' && (
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle>{editingId ? 'Ubah Program Belajar' : 'Program Belajar Baru'}</CardTitle>
            <CardDescription>Kelas 1–12, biaya angka nonnegative, dan minimal satu jadwal.</CardDescription>
          </div>
          <Button type="button" variant="outline" onClick={resetForm}>
            {editingId ? 'Batal Edit' : 'Kosongkan Form'}
          </Button>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="program-name">Nama Program</Label>
                <Input id="program-name" required maxLength={128} placeholder="Contoh: Kelas Intensif Matematika"
                  value={form.name} onChange={(event) => updateForm({ name: event.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="program-jenjang">Jenjang</Label>
                <SelectNative id="program-jenjang" value={form.jenjang}
                  onChange={(event) => updateForm({ jenjang: event.target.value })}>
                  <option value="">Pilih jenjang</option>
                  {jenjangs.map((jenjang) => <option key={jenjang.id} value={jenjang.kode}>{jenjang.kode}</option>)}
                </SelectNative>
              </div>
              <div className="space-y-2">
                <Label htmlFor="program-kelas">Kelas (maks. 2 digit, maks. 12)</Label>
                <Input id="program-kelas" required type="text" inputMode="numeric" pattern="[0-9]{1,2}" maxLength={2}
                  placeholder="Contoh: 03" value={form.kelas}
                  onChange={(event) => updateForm({ kelas: event.target.value.replace(/\D/g, '').slice(0, 2) })} />
              </div>
              <div className="space-y-2">
                <Label>Mode tagihan aktif</Label>
                <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm">
                  {billingModel === 'bulanan'
                    ? 'Bulanan — tarif per mapel. Tagihan dihitung dari mapel yang dipilih di bawah.'
                    : 'Paket — tenor / full upfront. Harga memakai Biaya paket.'}
                </p>
              </div>
              {billingModel === 'paket' ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="program-biaya">Biaya paket</Label>
                    <Input id="program-biaya" type="number" min="0" step="0.01" placeholder="Contoh: 150000"
                      value={form.biaya} onChange={(event) => updateForm({ biaya: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="program-upfront-installments">Tenor default</Label>
                    <Input id="program-upfront-installments" type="number" min="1" value={form.upfront_installments}
                      onChange={(event) => updateForm({ upfront_installments: event.target.value })} />
                    <p className="text-xs text-muted-foreground">Default tenor; pilihan final di Kelola Siswa saat registrasi.</p>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="program-monthly-due-day">Jatuh tempo tanggal (1-28)</Label>
                    <Input id="program-monthly-due-day" type="number" min="1" max="28" value={form.monthly_due_day}
                      onChange={(event) => updateForm({ monthly_due_day: event.target.value })} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="program-billing-start">Mulai tagihan</Label>
                    <Input id="program-billing-start" type="date" value={form.billing_start_date}
                      onChange={(event) => updateForm({ billing_start_date: event.target.value })} />
                  </div>
                </>
              )}
              <div className="space-y-2 md:col-span-2">
                <Label>
                  Mata pelajaran paket {billingModel === 'bulanan' ? '(wajib, menentukan tagihan)' : '(informasi paket)'}
                </Label>
                <div className="max-h-32 overflow-y-auto rounded-md border p-2 text-sm">
                  {allMapels.map((m) => <label key={m.id} className="flex items-center gap-2">
                    <input type="checkbox" checked={selectedMapels.map(String).includes(String(m.id))}
                      onChange={(event) => setSelectedMapels((cur) => event.target.checked ? [...cur, m.id] : cur.filter((x) => String(x) !== String(m.id)))} />
                    {m.name}
                  </label>)}
                  {allMapels.length === 0 && <span className="text-xs text-muted-foreground">Belum ada mapel (#/mapels)</span>}
                </div>
                {billingModel === 'bulanan' && (
                  <p className="text-xs text-muted-foreground">Total bulanan = jumlah tarif mapel terpilih untuk jenjang paket. Atur tarif di menu Biaya Mapel.</p>
                )}
              </div>
              <div className="space-y-2 md:col-span-2">
                <Label htmlFor="program-description">Deskripsi Program</Label>
                <Textarea id="program-description" maxLength={1000} rows={2} placeholder="Opsional"
                  value={form.description} onChange={(event) => updateForm({ description: event.target.value })} />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <Label>Sesi Berulang</Label>
                <Button type="button" size="sm" variant="outline" onClick={addSession}>Tambah Sesi</Button>
              </div>
              {form.sessions.map((session, sessionIndex) => (
                <div key={sessionIndex} className="space-y-3 rounded-md border p-4">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div className="min-w-56 flex-1 space-y-2">
                      <Label htmlFor={`session-name-${sessionIndex}`}>Nama Sesi</Label>
                      <Input id={`session-name-${sessionIndex}`} required maxLength={128} value={session.name}
                        onChange={(event) => updateSession(sessionIndex, { name: event.target.value })} />
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{session.schedules.length} jadwal</Badge>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Hapus sesi ${sessionIndex + 1}`}
                        disabled={form.sessions.length === 1} onClick={() => removeSession(sessionIndex)}>×</Button>
                    </div>
                  </div>
                  {session.schedules.map((schedule, index) => (
                    <div key={index} className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
                      <div className="space-y-2">
                        <Label htmlFor={`schedule-day-${sessionIndex}-${index}`}>Hari</Label>
                        <SelectNative id={`schedule-day-${sessionIndex}-${index}`} value={schedule.day}
                          onChange={(event) => updateSchedule(sessionIndex, index, { day: event.target.value })}>
                          {DAYS.map((day) => <option key={day} value={day}>{day}</option>)}
                        </SelectNative>
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`schedule-start-${sessionIndex}-${index}`}>Jam mulai</Label>
                        <Input id={`schedule-start-${sessionIndex}-${index}`} type="time" required value={schedule.start_time}
                          onChange={(event) => updateSchedule(sessionIndex, index, { start_time: event.target.value })} />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor={`schedule-end-${sessionIndex}-${index}`}>Jam selesai</Label>
                        <Input id={`schedule-end-${sessionIndex}-${index}`} type="time" required value={schedule.end_time}
                          onChange={(event) => updateSchedule(sessionIndex, index, { end_time: event.target.value })} />
                      </div>
                      <Button type="button" variant="ghost" size="icon" aria-label={`Hapus jadwal ${index + 1}`}
                        disabled={session.schedules.length === 1} onClick={() => removeSchedule(sessionIndex, index)}>×</Button>
                    </div>
                  ))}
                  <Button type="button" size="sm" variant="outline" onClick={() => addSchedule(sessionIndex)}>Tambah Jadwal</Button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {editingId ? 'Simpan Perubahan' : 'Tambah Program'}
              </Button>
              {editingId && <Button type="button" variant="outline" onClick={resetForm}>Batal</Button>}
            </div>
          </form>
        </CardContent>
      </Card>
      )}

      {tab === 'list' && (
      <Card>
        <CardHeader>
          <CardTitle>Daftar Program Belajar</CardTitle>
          <CardDescription>{programs.length} program terdaftar.</CardDescription>
        </CardHeader>
        <CardContent>
          {programs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada program belajar.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Program</TableHead>
                  <TableHead>Jenjang</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Jadwal</TableHead>
                  <TableHead>Deskripsi</TableHead>
                  <TableHead>Biaya</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRows.map((program) => (
                  <TableRow key={program.id}>
                    <TableCell className="font-medium">{program.name}</TableCell>
                    <TableCell>{[program.jenjang_kode, program.jenjang_nama].filter(Boolean).join(' — ') || '—'}</TableCell>
                    <TableCell>{program.kelas}</TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        {(program.sessions ?? []).map((session) => (
                          <div key={session.id} className="space-y-1">
                            <div className="font-medium">{session.name}</div>
                            {(session.schedules ?? []).map((schedule) => (
                              <div key={schedule.id ?? `${schedule.day}-${schedule.start_time}`} className="whitespace-nowrap text-xs">
                                {schedule.day} · {schedule.start_time}–{schedule.end_time}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[260px] text-sm text-muted-foreground">{program.description || '—'}</TableCell>
                    <TableCell className="whitespace-nowrap">{currency.format(Number(program.biaya))}</TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" size="sm" variant="outline" onClick={() => {
                          setForm(toForm(program));
                          setEditingId(program.id);
                          getProgramMapels(program.id).then((d) => setSelectedMapels((d.mapels ?? []).map((m) => m.id ?? m.mapel_id))).catch(() => setSelectedMapels([]));
                          setError('');
                          setNotice('');
                        }}>Ubah</Button>
                        <Button type="button" size="sm" variant="destructive" disabled={saving}
                          onClick={() => handleDelete(program)}>Hapus</Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
          <Pagination {...pagination} loading={saving} />
        </CardContent>
      </Card>
      )}
      {confirmDialog}
    </div>
  );
}
