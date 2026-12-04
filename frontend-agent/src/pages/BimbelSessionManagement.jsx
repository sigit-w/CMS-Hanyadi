import { useState } from 'react';
import { createBimbelSession, deleteBimbelSession, setBimbelAttendance, setBimbelSessionStatus } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SelectNative } from '@/components/ui/select-native';
import { Field, SESSION_STATUSES, ATT, useBimbelData } from '../hooks/useBimbelData.jsx';

const EMPTY_SESSION = { program_id: '', tutor_id: '', room_id: '', session_date: '', start_time: '08:00', end_time: '10:00', status: 'scheduled', siswa_ids: [], notes: '' };

export default function BimbelSessionManagement() {
  const { programs, tutors, rooms, siswa, sessions, saving, error, notice, run, siswaName, tutorName, roomName, programName } = useBimbelData();
  const [sessionForm, setSessionForm] = useState(EMPTY_SESSION);
  const [attendance, setAttendance] = useState({});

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

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-bold tracking-tight">Sesi & Jadwal</h1><p className="text-sm text-muted-foreground">Halaman tersendiri untuk sesi belajar, konflik, kapasitas ruang, dan kehadiran.</p></div>
    {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    {notice && <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
    <Card><CardHeader><CardTitle className="text-base">Buat Sesi / Jadwal</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-xs text-muted-foreground">Satu pengajar per sesi. Konflik pengajar/ruang/siswa, ruang aktif + kapasitas (tanpa overbooking) divalidasi backend.</p>
      <div className="grid gap-2 sm:grid-cols-4">
        <Field label="Paket"><SelectNative value={sessionForm.program_id} onChange={(e) => setSessionForm({ ...sessionForm, program_id: e.target.value })}>
          <option value="">Pilih paket</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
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
          session_date: sessionForm.session_date, start_time: sessionForm.start_time, end_time: sessionForm.end_time,
          status: sessionForm.status, siswa_ids: selectedSiswa.map(Number), notes: sessionForm.notes || null
        }), 'Sesi dibuat').then(() => setSessionForm(EMPTY_SESSION))}>Buat Sesi</Button>
    </CardContent></Card>

    <Card><CardHeader><CardTitle className="text-base">Daftar Sesi + Kehadiran</CardTitle></CardHeader><CardContent className="space-y-4">
      {sessions.map((ses) => (
        <div key={ses.id} className="rounded-md border p-3 space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <strong>#{ses.id}</strong>
            <span>{ses.session_date} {String(ses.start_time).slice(0, 5)}–{String(ses.end_time).slice(0, 5)}</span>
            <span>{programName(ses.program_id)}</span><span>· {tutorName(ses.tutor_id)}</span><span>· {roomName(ses.room_id)}</span>
            <SelectNative className="h-8 w-36" value={ses.status} onChange={(e) => run(() => setBimbelSessionStatus(ses.id, e.target.value), 'Status sesi diubah')}>
              {SESSION_STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
            </SelectNative>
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
  </div>;
}
