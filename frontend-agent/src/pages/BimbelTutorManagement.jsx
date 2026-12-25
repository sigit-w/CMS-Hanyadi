import { useState } from 'react';
import { createBimbelTutor, deleteBimbelTutor, updateBimbelTutor } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Badge } from '@/components/ui/badge';
import { SelectNative } from '@/components/ui/select-native';
import { Tabs } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Field, FEE_MODES, currency, useBimbelData } from '../hooks/useBimbelData.jsx';
import { Pagination } from '@/components/ui/pagination';
import { usePagination } from '../hooks/usePagination.js';

const EMPTY_TUTOR = { name: '', email: '', phone: '', notes: '', is_active: true, fee_mode: 'flat_monthly', fee_amount: '0', per_session_rate: '0', username: '', password: '' };

export default function BimbelTutorManagement({ tab = 'list', onTabChange = () => {} }) {
  const { tutors, saving, error, notice, run } = useBimbelData();
  const [tutorForm, setTutorForm] = useState(EMPTY_TUTOR);
  const { pagedRows, pagination } = usePagination(tutors, 'vobs:page-size:bimbel-tutors');

  const createContent = (
    <Card><CardHeader><CardTitle className="text-base">Buat Tutor / Pengajar</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-4">
        <Field label="Nama"><Input value={tutorForm.name} onChange={(e) => setTutorForm({ ...tutorForm, name: e.target.value })} /></Field>
        <Field label="Email"><Input value={tutorForm.email} onChange={(e) => setTutorForm({ ...tutorForm, email: e.target.value })} /></Field>
        <Field label="Telepon"><Input value={tutorForm.phone} onChange={(e) => setTutorForm({ ...tutorForm, phone: e.target.value })} /></Field>
        <Field label="Fee mode"><SelectNative value={tutorForm.fee_mode} onChange={(e) => setTutorForm({ ...tutorForm, fee_mode: e.target.value })}>
          {FEE_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
        </SelectNative></Field>
        <Field label="Fee bulanan (flat_monthly)"><Input type="number" min="0" value={tutorForm.fee_amount} onChange={(e) => setTutorForm({ ...tutorForm, fee_amount: e.target.value })} /></Field>
        <Field label="Rate per sesi"><Input type="number" min="0" value={tutorForm.per_session_rate} onChange={(e) => setTutorForm({ ...tutorForm, per_session_rate: e.target.value })} /></Field>
        <Field label="Catatan"><Input value={tutorForm.notes} onChange={(e) => setTutorForm({ ...tutorForm, notes: e.target.value })} /></Field>
        <Field label="Username portal (opsional)"><Input value={tutorForm.username ?? ''} placeholder="cth: siti.mtk" onChange={(e) => setTutorForm({ ...tutorForm, username: e.target.value })} /></Field>
        <Field label="Password portal (min. 8)"><PasswordInput value={tutorForm.password ?? ''} autocomplete="new-password" onChange={(e) => setTutorForm({ ...tutorForm, password: e.target.value })} /></Field>
        <div className="flex items-end"><Button disabled={saving || !tutorForm.name.trim()} onClick={() => run(() => createBimbelTutor({
          ...tutorForm, fee_amount: Number(tutorForm.fee_amount || 0), per_session_rate: Number(tutorForm.per_session_rate || 0)
        }).then(() => setTutorForm(EMPTY_TUTOR)), 'Tutor ditambahkan')}>Tambah Tutor</Button></div>
      </div>
      <p className="text-xs text-muted-foreground">Fee pengajar: <code>flat_monthly</code> default atau <code>per_session</code>; payout bulanan + rekonsiliasi sesi terlaksana.</p>
    </CardContent></Card>
  );

  const listContent = (
    <Card><CardHeader><CardTitle className="text-base">Daftar Tutor / Pengajar</CardTitle></CardHeader><CardContent className="space-y-4">
      <Table><TableHeader><TableRow><TableHead>Nama</TableHead><TableHead>Kontak</TableHead><TableHead>Fee</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{pagedRows.map((t) => <TableRow key={t.id}>
          <TableCell>{t.name}</TableCell>
          <TableCell className="text-xs text-muted-foreground">{[t.email, t.phone, t.username ? `@${t.username}` : null].filter(Boolean).join(' · ')}</TableCell>
          <TableCell className="text-xs">{t.fee_mode} · {currency.format(Number(t.fee_amount ?? 0))} / sesi {currency.format(Number(t.per_session_rate ?? 0))}</TableCell>
          <TableCell><Badge variant={t.is_active ? 'default' : 'secondary'}>{t.is_active ? 'aktif' : 'nonaktif'}</Badge></TableCell>
          <TableCell className="space-x-1">
            <Button size="sm" variant="outline" onClick={() => run(() => updateBimbelTutor(t.id, {
              name: t.name, email: t.email ?? '', phone: t.phone ?? '', notes: t.notes ?? '', is_active: !t.is_active,
              fee_mode: t.fee_mode, fee_amount: Number(t.fee_amount ?? 0), per_session_rate: Number(t.per_session_rate ?? 0)
            }), 'Tutor diubah')}>{t.is_active ? 'Nonaktifkan' : 'Aktifkan'}</Button>
            <Button size="sm" variant="destructive" onClick={() => run(() => deleteBimbelTutor(t.id), 'Tutor dihapus')}>Hapus</Button>
          </TableCell></TableRow>)}</TableBody></Table>
      <Pagination {...pagination} loading={saving} />
    </CardContent></Card>
  );

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-bold tracking-tight">Tutor / Pengajar</h1><p className="text-sm text-muted-foreground">Halaman tersendiri untuk buat tutor dan daftar pengajar.</p></div>
    {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    {notice && <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
    <Tabs value={tab} onValueChange={onTabChange} tabs={[{ value: 'create', label: 'Buat Tutor', content: createContent }, { value: 'list', label: 'Daftar Tutor', content: listContent }]} />
  </div>;
}
