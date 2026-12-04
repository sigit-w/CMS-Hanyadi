import { useState } from 'react';
import { createBimbelEnrollment, updateBimbelEnrollment } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SelectNative } from '@/components/ui/select-native';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Field, useBimbelData } from '../hooks/useBimbelData.jsx';

const EMPTY_ENROLL = { siswa_id: '', program_id: '', tutor_id: '', started_at: '', notes: '', admin_override: false };

export default function BimbelEnrollmentManagement() {
  const { siswa, programs, tutors, enrollments, saving, error, notice, run, siswaName, programName, tutorName } = useBimbelData();
  const [enrollForm, setEnrollForm] = useState(EMPTY_ENROLL);

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-bold tracking-tight">Enrolment</h1><p className="text-sm text-muted-foreground">Halaman tersendiri untuk pendaftaran siswa ke paket belajar. Reuse Kelola Siswa + Kelola Program Belajar.</p></div>
    {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    {notice && <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
    <Card><CardHeader><CardTitle className="text-base">Buat Enrolment</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-xs text-muted-foreground">1 siswa = 1 paket aktif; multi-paket hanya admin override. Paket harus sesuai jenjang siswa.</p>
      <div className="grid gap-2 sm:grid-cols-4">
        <Field label="Siswa"><SelectNative value={enrollForm.siswa_id} onChange={(e) => setEnrollForm({ ...enrollForm, siswa_id: e.target.value })}>
          <option value="">Pilih siswa</option>{siswa.map((s) => <option key={s.id} value={s.id}>{s.name ?? s.nama}</option>)}
        </SelectNative></Field>
        <Field label="Paket (program belajar)"><SelectNative value={enrollForm.program_id} onChange={(e) => setEnrollForm({ ...enrollForm, program_id: e.target.value })}>
          <option value="">Pilih paket</option>{programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </SelectNative></Field>
        <Field label="Tutor"><SelectNative value={enrollForm.tutor_id} onChange={(e) => setEnrollForm({ ...enrollForm, tutor_id: e.target.value })}>
          <option value="">—</option>{tutors.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </SelectNative></Field>
        <Field label="Mulai"><Input type="date" value={enrollForm.started_at} onChange={(e) => setEnrollForm({ ...enrollForm, started_at: e.target.value })} /></Field>
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enrollForm.admin_override} onChange={(e) => setEnrollForm({ ...enrollForm, admin_override: e.target.checked })} />Admin override (multi-paket, hanya admin)</label>
      <Button disabled={saving || !enrollForm.siswa_id || !enrollForm.program_id} onClick={() => run(() => createBimbelEnrollment({
        siswa_id: Number(enrollForm.siswa_id), program_id: Number(enrollForm.program_id),
        tutor_id: enrollForm.tutor_id ? Number(enrollForm.tutor_id) : null,
        started_at: enrollForm.started_at || null, admin_override: enrollForm.admin_override
      }), 'Enrollment dibuat')}>Enroll</Button>
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="text-base">Daftar Enrolment</CardTitle></CardHeader><CardContent className="space-y-4">
      <Table><TableHeader><TableRow><TableHead>Siswa</TableHead><TableHead>Paket</TableHead><TableHead>Tutor</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{enrollments.map((e) => <TableRow key={e.id}>
          <TableCell>{siswaName(e.siswa_id)}</TableCell><TableCell>{programName(e.program_id)}</TableCell><TableCell>{e.tutor_id ? tutorName(e.tutor_id) : '—'}</TableCell>
          <TableCell><Badge variant="secondary">{e.status}</Badge>{e.admin_override && <Badge className="ml-1" variant="outline">override</Badge>}</TableCell>
          <TableCell className="space-x-1">
            <SelectNative className="h-8 w-32" value={e.status} onChange={(ev) => run(() => updateBimbelEnrollment(e.id, { status: ev.target.value, tutor_id: e.tutor_id ?? null }), 'Enrollment diubah')}>
              {['active', 'paused', 'cancelled', 'completed'].map((s) => <option key={s} value={s}>{s}</option>)}
            </SelectNative>
          </TableCell></TableRow>)}</TableBody></Table>
    </CardContent></Card>
  </div>;
}
