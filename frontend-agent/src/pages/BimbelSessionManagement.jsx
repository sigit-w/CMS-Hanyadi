import { useEffect, useState } from 'react';
import {
  createBimbelSession, deleteBimbelSession, duplicateBimbelSession, generateBimbelSessions,
  getBimbelSessionCalendar, getStudentAttendance, setBimbelAttendance, setBimbelSessionStatus,
  updateBimbelSession
} from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { SelectNative } from '@/components/ui/select-native';
import { Field, SESSION_STATUSES, ATT, useBimbelData } from '../hooks/useBimbelData.jsx';
import { Dialog } from '@/components/ui/dialog';

const EMPTY_SESSION = { program_id: '', schedule_id: '', tutor_id: '', room_id: '', session_date: '', start_time: '08:00', end_time: '10:00', status: 'scheduled', siswa_ids: [], notes: '', meeting_url: '' };
const EMPTY_GENERATE = { program_id: '', schedule_id: '', tutor_id: '', room_id: '', start_date: '', end_date: '' };
const DAY_NAMES = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu'];

function toISODate(d) {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 10);
}
function addDays(iso, n) {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return toISODate(d);
}
function mondayOf(iso) {
  const d = new Date(`${iso}T12:00:00`);
  const offset = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - offset);
  return toISODate(d);
}

export default function BimbelSessionManagement() {
  const { programs, tutors, rooms, siswa, enrollments, sessions, saving, error, setError, notice, run, siswaName, tutorName, roomName, programName } = useBimbelData();
  const [sessionForm, setSessionForm] = useState(EMPTY_SESSION);
  const [attendance, setAttendance] = useState({});
  const [view, setView] = useState('list');
  const [generateForm, setGenerateForm] = useState(EMPTY_GENERATE);
  const [generateResult, setGenerateResult] = useState(null);
  const [weekStart, setWeekStart] = useState(() => mondayOf(toISODate(new Date())));
  const [calendarSessions, setCalendarSessions] = useState([]);
  const [rekapSiswaId, setRekapSiswaId] = useState('');
  const [rekap, setRekap] = useState(null);
  const [rekapLoading, setRekapLoading] = useState(false);
  const [editSession, setEditSession] = useState(null);
  const [editForm, setEditForm] = useState(null);

  async function loadRekap() {
    if (!rekapSiswaId) return;
    setRekapLoading(true);
    try {
      setRekap(await getStudentAttendance(rekapSiswaId));
    } catch (err) {
      setError(err.message);
    } finally {
      setRekapLoading(false);
    }
  }

  function templatesFor(programId) {
    const prog = programs.find((p) => String(p.id) === String(programId));
    return (prog?.sessions ?? []).flatMap((ses) => (ses.schedules ?? []).map((sc) => ({
      ...sc,
      label: `${ses.name} — ${sc.day} ${String(sc.start_time).slice(0, 5)}–${String(sc.end_time).slice(0, 5)}`
    })));
  }

  function handleProgramChange(event) {
    const programId = event.target.value;
    const enrolledIds = enrollments
      .filter((en) => String(en.program_id) === String(programId) && en.status === 'active')
      .map((en) => en.siswa_id);
    const lastTutor = sessions.find((s) => String(s.program_id) === String(programId))?.tutor_id;
    setSessionForm((f) => ({
      ...f,
      program_id: programId,
      schedule_id: '',
      siswa_ids: enrolledIds,
      tutor_id: f.tutor_id || (lastTutor ? String(lastTutor) : f.tutor_id)
    }));
  }

  function handleTemplateChange(event) {
    const scheduleId = event.target.value;
    const tpl = templatesFor(sessionForm.program_id).find((t) => String(t.id) === String(scheduleId));
    setSessionForm((f) => ({
      ...f,
      schedule_id: scheduleId,
      start_time: tpl ? String(tpl.start_time).slice(0, 5) : f.start_time,
      end_time: tpl ? String(tpl.end_time).slice(0, 5) : f.end_time,
      room_id: tpl?.room_id ? String(tpl.room_id) : f.room_id
    }));
  }

  async function handleGenerate() {
    setGenerateResult(null);
    await run(async () => {
      const result = await generateBimbelSessions({
        program_id: Number(generateForm.program_id),
        schedule_id: Number(generateForm.schedule_id),
        tutor_id: Number(generateForm.tutor_id),
        ...(generateForm.room_id ? { room_id: Number(generateForm.room_id) } : {}),
        start_date: generateForm.start_date,
        end_date: generateForm.end_date
      });
      setGenerateResult(result);
    }, 'Generate jadwal selesai');
  }

  useEffect(() => {
    if (view !== 'calendar') return undefined;
    let active = true;
    getBimbelSessionCalendar({ from: weekStart, to: addDays(weekStart, 6) })
      .then((data) => { if (active) setCalendarSessions(data.sessions ?? []); })
      .catch((e) => { if (active) setError(e.message); });
    return () => { active = false; };
  }, [view, weekStart]);

  function jumpToSession(id) {
    setView('list');
    window.setTimeout(() => {
      document.getElementById(`session-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 60);
  }

  const selectedSiswa = sessionForm.siswa_ids;
  const selectedRoom = rooms.find((r) => Number(r.id) === Number(sessionForm.room_id));
  const capacityWarning = selectedRoom && selectedSiswa.length > Number(selectedRoom.capacity)
    ? `Kapasitas ruang ${selectedRoom.capacity}, dipilih ${selectedSiswa.length} siswa`
    : null;

  async function saveAttendance(session) {
    const list = (session.siswa_ids ?? []).map((id) => ({
      siswa_id: id,
      status: attendance[`${session.id}:${id}`]?.status ?? 'present',
      notes: attendance[`${session.id}:${id}`]?.notes ?? ''
    }));
    await run(() => setBimbelAttendance(session.id, {
      tutor_attendance: attendance[`${session.id}:tutor`]?.status ?? 'present',
      siswa: list
    }), 'Kehadiran tersimpan');
  }

  function openEditSession(ses) {
    setEditSession(ses);
    setEditForm({
      program_id: String(ses.program_id ?? ''), schedule_id: ses.schedule_id ? String(ses.schedule_id) : '',
      tutor_id: String(ses.tutor_id ?? ''), room_id: ses.room_id ? String(ses.room_id) : '',
      session_date: String(ses.session_date).slice(0, 10),
      start_time: String(ses.start_time).slice(0, 5), end_time: String(ses.end_time).slice(0, 5),
      status: ses.status ?? 'scheduled', notes: ses.notes ?? '', meeting_url: ses.meeting_url ?? '',
      siswa_ids: (ses.siswa_ids ?? []).map(String)
    });
  }

  async function submitEditSession(event) {
    event.preventDefault(); if (!editSession || !editForm) return;
    const room = rooms.find((r) => Number(r.id) === Number(editForm.room_id));
    if (room && editForm.siswa_ids.length > Number(room.capacity)) {
      setError(`Kapasitas ruang ${room.capacity} terlampaui (${editForm.siswa_ids.length} siswa dipilih)`);
      return;
    }
    await run(() => updateBimbelSession(editSession.id, {
      program_id: Number(editForm.program_id), tutor_id: Number(editForm.tutor_id),
      room_id: Number(editForm.room_id),
      ...(editForm.schedule_id ? { schedule_id: Number(editForm.schedule_id) } : {}),
      session_date: editForm.session_date, start_time: editForm.start_time, end_time: editForm.end_time,
      status: editForm.status, siswa_ids: editForm.siswa_ids.map(Number),
      notes: editForm.notes || null,
      meeting_url: editForm.meeting_url?.trim() ? editForm.meeting_url.trim() : null
    }), 'Sesi diperbarui');
    setEditSession(null);
  }

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-bold tracking-tight">Sesi & Jadwal</h1><p className="text-sm text-muted-foreground">Halaman tersendiri untuk sesi belajar, konflik, kapasitas ruang, dan kehadiran. Sesi aktual dapat dibuat satu per satu atau di-generate dari template jadwal mingguan paket.</p></div>
    {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    {notice && <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
    <div className="flex gap-2 border-b" role="tablist">
      <button type="button" role="tab" aria-selected={view === 'list'} className={`px-4 py-2 text-sm font-medium ${view === 'list' ? 'border-b-2 border-primary' : 'text-muted-foreground'}`} onClick={() => setView('list')}>Daftar Sesi</button>
      <button type="button" role="tab" aria-selected={view === 'calendar'} className={`px-4 py-2 text-sm font-medium ${view === 'calendar' ? 'border-b-2 border-primary' : 'text-muted-foreground'}`} onClick={() => setView('calendar')}>Kalender Mingguan</button>
    </div>
    <Card><CardHeader><CardTitle className="text-base">Buat Sesi / Jadwal</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-xs text-muted-foreground">Satu pengajar per sesi. Konflik pengajar/ruang/siswa, ruang aktif + kapasitas (tanpa overbooking) divalidasi backend.</p>
      <div className="grid gap-2 sm:grid-cols-4">
        <Field label="Paket"><SelectNative value={sessionForm.program_id} onChange={handleProgramChange}>
          <option value="">Pilih paket</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectNative></Field>
        <Field label="Template Jadwal (opsional)"><SelectNative value={sessionForm.schedule_id} onChange={handleTemplateChange} disabled={!sessionForm.program_id}>
          <option value="">Tanpa template</option>{templatesFor(sessionForm.program_id).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </SelectNative></Field>
        <Field label="Tutor (1 per sesi)"><SelectNative value={sessionForm.tutor_id} onChange={(e) => setSessionForm({ ...sessionForm, tutor_id: e.target.value })}>
          <option value="">Pilih tutor</option>{tutors.filter((t) => t.is_active).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </SelectNative></Field>
        <Field label="Ruang"><SelectNative value={sessionForm.room_id} onChange={(e) => setSessionForm({ ...sessionForm, room_id: e.target.value })}>
          <option value="">Pilih ruang</option>{rooms.filter((r) => r.is_active).map((r) => <option key={r.id} value={r.id}>{r.name} (kap. {r.capacity})</option>)}
        </SelectNative></Field>
        <Field label="Tanggal"><Input type="date" value={sessionForm.session_date} onChange={(e) => setSessionForm({ ...sessionForm, session_date: e.target.value })} /></Field>
        <Field label="Mulai"><Input type="time" value={sessionForm.start_time} onChange={(e) => setSessionForm({ ...sessionForm, start_time: e.target.value })} /></Field>
        <Field label="Selesai"><Input type="time" value={sessionForm.end_time} onChange={(e) => setSessionForm({ ...sessionForm, end_time: e.target.value })} /></Field>
        <Field label="Status"><SelectNative value={sessionForm.status} onChange={(e) => setSessionForm({ ...sessionForm, status: e.target.value })}>
          {SESSION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </SelectNative></Field>
      </div>
      <Field label="Tautan meeting (opsional, kelas online)"><Input type="url" value={sessionForm.meeting_url ?? ''} placeholder="https://meet.example.com/kelas"
        onChange={(e) => setSessionForm({ ...sessionForm, meeting_url: e.target.value })} /></Field>
      <Field label={`Siswa (min. 1)${selectedRoom ? ` — kapasitas ${selectedRoom.capacity}` : ''}`}>
        <div className="max-h-32 overflow-y-auto rounded-md border p-2 text-sm">
          {siswa.map((s) => <label key={s.id} className="flex items-center gap-2">
            <input type="checkbox" checked={selectedSiswa.map(String).includes(String(s.id))}
              onChange={(e) => setSessionForm((f) => ({ ...f, siswa_ids: e.target.checked ? [...f.siswa_ids, s.id] : f.siswa_ids.filter((x) => String(x) !== String(s.id)) }))} />
            {s.name ?? s.nama}
          </label>)}
        </div>
      </Field>
      {capacityWarning && <p className="text-sm text-destructive">{capacityWarning}</p>}
      <Button disabled={saving || !sessionForm.program_id || !sessionForm.tutor_id || !sessionForm.room_id || !sessionForm.session_date || selectedSiswa.length === 0 || !!capacityWarning}
        onClick={() => run(() => createBimbelSession({
          program_id: Number(sessionForm.program_id), tutor_id: Number(sessionForm.tutor_id), room_id: Number(sessionForm.room_id),
          ...(sessionForm.schedule_id ? { schedule_id: Number(sessionForm.schedule_id) } : {}),
          session_date: sessionForm.session_date, start_time: sessionForm.start_time, end_time: sessionForm.end_time,
          status: sessionForm.status, siswa_ids: selectedSiswa.map(Number), notes: sessionForm.notes || null, meeting_url: sessionForm.meeting_url?.trim() ? sessionForm.meeting_url.trim() : null
        }), 'Sesi dibuat').then(() => setSessionForm(EMPTY_SESSION))}>Buat Sesi</Button>
    </CardContent></Card>

    <Card><CardHeader><CardTitle className="text-base">Generate Jadwal dari Template</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-xs text-muted-foreground">Buat sesi aktual untuk rentang tanggal dari jadwal mingguan paket. Siswa otomatis dari enrollment aktif paket. Tanggal yang sudah ada dilewati; konflik dilaporkan per tanggal.</p>
      <div className="grid gap-2 sm:grid-cols-3">
        <Field label="Paket"><SelectNative value={generateForm.program_id} onChange={(e) => setGenerateForm({ ...generateForm, program_id: e.target.value, schedule_id: '' })}>
          <option value="">Pilih paket</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectNative></Field>
        <Field label="Template Jadwal"><SelectNative value={generateForm.schedule_id} onChange={(e) => setGenerateForm({ ...generateForm, schedule_id: e.target.value })} disabled={!generateForm.program_id}>
          <option value="">Pilih template</option>{templatesFor(generateForm.program_id).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </SelectNative></Field>
        <Field label="Tutor"><SelectNative value={generateForm.tutor_id} onChange={(e) => setGenerateForm({ ...generateForm, tutor_id: e.target.value })}>
          <option value="">Pilih tutor</option>{tutors.filter((t) => t.is_active).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </SelectNative></Field>
        <Field label="Ruang (opsional)"><SelectNative value={generateForm.room_id} onChange={(e) => setGenerateForm({ ...generateForm, room_id: e.target.value })}>
          <option value="">Sesuai template</option>{rooms.filter((r) => r.is_active).map((r) => <option key={r.id} value={r.id}>{r.name} (kap. {r.capacity})</option>)}
        </SelectNative></Field>
        <Field label="Mulai"><Input type="date" value={generateForm.start_date} onChange={(e) => setGenerateForm({ ...generateForm, start_date: e.target.value })} /></Field>
        <Field label="Sampai"><Input type="date" value={generateForm.end_date} onChange={(e) => setGenerateForm({ ...generateForm, end_date: e.target.value })} /></Field>
      </div>
      <Button disabled={saving || !generateForm.program_id || !generateForm.schedule_id || !generateForm.tutor_id || !generateForm.start_date || !generateForm.end_date} onClick={handleGenerate}>Generate Jadwal</Button>
      {generateResult && (
        <div className="rounded-md border bg-muted/30 p-3 text-sm">
          <div>
            Dibuat: <strong>{generateResult.created}</strong> sesi · Dilewati (sudah ada): <strong>{generateResult.skipped_existing?.length ?? 0}</strong> · Konflik: <strong>{generateResult.skipped_conflicts?.length ?? 0}</strong>
          </div>
          {generateResult.skipped_conflicts?.length > 0 && (
            <ul className="mt-1 list-disc pl-5 text-xs">
              {generateResult.skipped_conflicts.map((item) => <li key={item.date}>{item.date} — {item.message}</li>)}
            </ul>
          )}
        </div>
      )}
    </CardContent></Card>

    {view === 'calendar' && (
      <Card>
        <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-base">Kalender Minggu — {weekStart} s.d. {addDays(weekStart, 6)}</CardTitle>
          <div className="flex gap-1">
            <Button size="sm" variant="outline" onClick={() => setWeekStart(addDays(weekStart, -7))}>‹ Minggu lalu</Button>
            <Button size="sm" variant="outline" onClick={() => setWeekStart(mondayOf(toISODate(new Date())))}>Hari ini</Button>
            <Button size="sm" variant="outline" onClick={() => setWeekStart(addDays(weekStart, 7))}>Minggu depan ›</Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-7">
            {DAY_NAMES.map((dayName, i) => {
              const date = addDays(weekStart, i);
              const daySessions = calendarSessions.filter((s) => String(s.session_date).slice(0, 10) === date);
              return (
                <div key={dayName} className="rounded-md border p-2">
                  <div className="mb-2 text-xs font-semibold">{dayName}<span className="ml-1 font-normal text-muted-foreground">{date.slice(8)}</span></div>
                  <div className="space-y-2">
                    {daySessions.length === 0 && <p className="text-xs text-muted-foreground">—</p>}
                    {daySessions.map((s) => (
                      <button key={s.id} type="button" onClick={() => jumpToSession(s.id)} className="block w-full rounded-md border bg-muted/30 p-2 text-left text-xs hover:bg-muted/60">
                        <div className="font-medium">{String(s.start_time).slice(0, 5)}–{String(s.end_time).slice(0, 5)}</div>
                        <div>{s.program_name}</div>
                        <div className="text-muted-foreground">{s.tutor_name} · {s.room_name}</div>
                        <Badge variant="secondary" className="mt-1">{s.status}</Badge>
                        <div className="mt-1 text-muted-foreground">{s.student_count} siswa</div>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Klik sesi untuk membuka detail dan kehadirannya di Daftar Sesi.</p>
        </CardContent>
      </Card>
    )}

    {view === 'list' && (
    <Card><CardHeader><CardTitle className="text-base">Daftar Sesi + Kehadiran</CardTitle></CardHeader><CardContent className="space-y-4">
      {sessions.map((ses) => (
        <div key={ses.id} id={`session-${ses.id}`} className="scroll-mt-24 rounded-md border p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <strong>#{ses.id}</strong>
            <span>{ses.session_date} {String(ses.start_time).slice(0, 5)}–{String(ses.end_time).slice(0, 5)}</span>
            <span>{programName(ses.program_id)}</span><span>· {tutorName(ses.tutor_id)}</span><span>· {roomName(ses.room_id)}</span>
            <SelectNative className="h-8 w-36" value={ses.status} onChange={(e) => run(() => setBimbelSessionStatus(ses.id, e.target.value), 'Status sesi diubah')}>
              {SESSION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </SelectNative>
            <Button size="sm" variant="outline" disabled={saving} onClick={() => openEditSession(ses)}>Edit</Button>
            <Button size="sm" variant="outline" disabled={saving} onClick={() => run(() => duplicateBimbelSession(ses.id, {}), 'Sesi disalin ke minggu berikutnya')}>Salin +7 hari</Button>
            <Button size="sm" variant="destructive" onClick={() => run(() => deleteBimbelSession(ses.id), 'Sesi dihapus')}>Hapus</Button>
          </div>
          <div className="text-xs text-muted-foreground">Siswa: {(ses.siswa_ids ?? []).map(siswaName).join(', ')}</div>
          <div className="grid gap-1 sm:grid-cols-2 text-xs">
            <label className="flex items-center gap-2">Kehadiran tutor
              <SelectNative className="h-8 w-28" value={attendance[`${ses.id}:tutor`]?.status ?? 'present'}
                onChange={(e) => setAttendance((a) => ({ ...a, [`${ses.id}:tutor`]: { status: e.target.value } }))}>
                {ATT.map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectNative></label>
            {(ses.siswa_ids ?? []).map((id) => <label key={id} className="flex items-center gap-2">{siswaName(id)}
              <SelectNative className="h-8 w-28" value={attendance[`${ses.id}:${id}`]?.status ?? 'present'}
                onChange={(e) => setAttendance((a) => ({ ...a, [`${ses.id}:${id}`]: { status: e.target.value } }))}>
                {ATT.map((s) => <option key={s} value={s}>{s}</option>)}
              </SelectNative></label>)}
          </div>
          <Button size="sm" variant="outline" disabled={saving} onClick={() => saveAttendance(ses)}>Simpan Kehadiran</Button>
        </div>
      ))}
    </CardContent></Card>
    )}

    <Card>
      <CardHeader><CardTitle className="text-base">Rekap Kehadiran Siswa</CardTitle></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-muted-foreground">Siswa</label>
            <SelectNative value={rekapSiswaId} onChange={(e) => setRekapSiswaId(e.target.value)}>
              <option value="">Pilih siswa</option>
              {(siswa ?? []).map((s) => <option key={s.id} value={s.id}>{s.nama}</option>)}
            </SelectNative>
          </div>
          <Button type="button" size="sm" disabled={!rekapSiswaId || rekapLoading} onClick={loadRekap}>
            {rekapLoading ? 'Memuat…' : 'Lihat Rekap'}
          </Button>
        </div>
        {rekap ? (
          <div className="space-y-2 text-sm">
            <p>
              <strong>{rekap.student?.nama}</strong> — Hadir <strong>{rekap.summary.present}</strong> ·
              Alpha {rekap.summary.absent} · Izin {rekap.summary.excused} ·
              Kehadiran {rekap.summary.attendance_pct === null || rekap.summary.attendance_pct === undefined ? '—' : `${rekap.summary.attendance_pct}%`}
              <span className="text-xs text-muted-foreground"> (dari {rekap.summary.total_recorded} sesi tercatat)</span>
            </p>
            {(rekap.by_program ?? []).map((row) => (
              <p key={row.program_id} className="text-xs text-muted-foreground">
                {row.program_name}: hadir {row.present} · alpha {row.absent} · izin {row.excused}
              </p>
            ))}
            {(rekap.recent ?? []).slice(0, 5).map((row, index) => (
              <p key={index} className="text-xs text-muted-foreground">
                {row.session_date} {String(row.start_time).slice(0, 5)} — {row.program_name}: {row.attendance_status}
              </p>
            ))}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Pilih siswa untuk melihat rekap kehadirannya.</p>
        )}
      </CardContent>
    </Card>

    <Dialog open={Boolean(editSession)} onClose={() => setEditSession(null)} title={editSession ? `Edit Sesi #${editSession.id}` : 'Edit Sesi'}>
      {editSession && editForm && <form className="space-y-4" onSubmit={submitEditSession}>
        <p className="text-xs text-muted-foreground">Konflik pengajar/ruang/siswa dan kapasitas ruang divalidasi backend. Bila mengubah tanggal atau jam, kosongkan Template Jadwal.</p>
        <div className="grid gap-2 sm:grid-cols-4">
          <Field label="Paket"><SelectNative required value={editForm.program_id} onChange={(e) => setEditForm({ ...editForm, program_id: e.target.value, schedule_id: '' })}>
            <option value="">Pilih paket</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </SelectNative></Field>
          <Field label="Template Jadwal (opsional)"><SelectNative value={editForm.schedule_id} onChange={(e) => setEditForm({ ...editForm, schedule_id: e.target.value })} disabled={!editForm.program_id}>
            <option value="">Tanpa template</option>{templatesFor(editForm.program_id).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </SelectNative></Field>
          <Field label="Tutor"><SelectNative required value={editForm.tutor_id} onChange={(e) => setEditForm({ ...editForm, tutor_id: e.target.value })}>
            <option value="">Pilih tutor</option>{tutors.filter((t) => t.is_active).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </SelectNative></Field>
          <Field label="Ruang"><SelectNative required value={editForm.room_id} onChange={(e) => setEditForm({ ...editForm, room_id: e.target.value })}>
            <option value="">Pilih ruang</option>{rooms.filter((r) => r.is_active).map((r) => <option key={r.id} value={r.id}>{r.name} (kap. {r.capacity})</option>)}
          </SelectNative></Field>
          <Field label="Tanggal"><Input type="date" required value={editForm.session_date} onChange={(e) => setEditForm({ ...editForm, session_date: e.target.value })} /></Field>
          <Field label="Mulai"><Input type="time" required value={editForm.start_time} onChange={(e) => setEditForm({ ...editForm, start_time: e.target.value })} /></Field>
          <Field label="Selesai"><Input type="time" required value={editForm.end_time} onChange={(e) => setEditForm({ ...editForm, end_time: e.target.value })} /></Field>
          <Field label="Status"><SelectNative value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
            {SESSION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </SelectNative></Field>
        </div>
        <Field label="Tautan meeting (opsional)"><Input type="url" value={editForm.meeting_url ?? ''} placeholder="https://meet.example.com/kelas"
          onChange={(e) => setEditForm({ ...editForm, meeting_url: e.target.value })} /></Field>
        <Field label="Catatan (opsional)"><Input value={editForm.notes ?? ''} maxLength={1000}
          onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} /></Field>
        <Field label="Siswa (min. 1)">
          <div className="max-h-32 overflow-y-auto rounded-md border p-2 text-sm">
            {siswa.map((s) => <label key={s.id} className="flex items-center gap-2">
              <input type="checkbox" checked={editForm.siswa_ids.includes(String(s.id))}
                onChange={(e) => setEditForm((f) => ({ ...f, siswa_ids: e.target.checked ? [...f.siswa_ids, String(s.id)] : f.siswa_ids.filter((x) => x !== String(s.id)) }))} />
              {s.name ?? s.nama}
            </label>)}
          </div>
        </Field>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setEditSession(null)}>Batal</Button>
          <Button type="submit" disabled={saving || !editForm.program_id || !editForm.tutor_id || !editForm.room_id || editForm.siswa_ids.length === 0}>Simpan Perubahan</Button>
        </div>
      </form>}
    </Dialog>
  </div>;
}
