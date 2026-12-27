import { useState } from 'react';
import { createBimbelRoom, deleteBimbelRoom, getBimbelRoomAvailability, updateBimbelRoom } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Field, useBimbelData } from '../hooks/useBimbelData.jsx';
import { Pagination } from '@/components/ui/pagination';
import { Dialog } from '@/components/ui/dialog';
import { SelectNative } from '@/components/ui/select-native';
import { usePagination } from '../hooks/usePagination.js';

const EMPTY_ROOM = { name: '', capacity: '1', notes: '', is_active: true };

export default function BimbelRoomManagement() {
  const { rooms, saving, error, notice, run } = useBimbelData();
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM);
  const [editRoom, setEditRoom] = useState(null);
  const [editForm, setEditForm] = useState(null);
  const [availRoom, setAvailRoom] = useState(null);
  const [availForm, setAvailForm] = useState({ from: '', to: '' });
  const [availResult, setAvailResult] = useState(null);

  function openEditRoom(r) {
    setEditRoom(r);
    setEditForm({ name: r.name ?? '', capacity: String(r.capacity ?? 1), notes: r.notes ?? '', is_active: Boolean(r.is_active) });
  }

  async function submitEditRoom(event) {
    event.preventDefault(); if (!editRoom || !editForm) return;
    await run(() => updateBimbelRoom(editRoom.id, {
      name: editForm.name, capacity: Number(editForm.capacity || 1), notes: editForm.notes, is_active: editForm.is_active
    }), 'Ruang diperbarui');
    setEditRoom(null);
  }

  async function loadAvailability(room, from, to) {
    setAvailResult(await getBimbelRoomAvailability(room.id, { from, to }));
  }

  async function openAvailability(r) {
    const today = new Date();
    const from = today.toISOString().slice(0, 10);
    const to = new Date(today.getTime() + 30 * 86400000).toISOString().slice(0, 10);
    setAvailRoom(r);
    setAvailForm({ from, to });
    setAvailResult(null);
    try { await loadAvailability(r, from, to); } catch (e) { /* error ditampilkan handler global */ }
  }
  const { pagedRows, pagination } = usePagination(rooms, 'vobs:page-size:bimbel-rooms');

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-bold tracking-tight">Ruang Kelas</h1><p className="text-sm text-muted-foreground">Halaman tersendiri untuk ruang kelas + kapasitas dan cek ketersediaan.</p></div>
    {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    {notice && <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
    <Card><CardHeader><CardTitle className="text-base">Buat Ruang Kelas</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="grid gap-2 sm:grid-cols-4">
        <Field label="Nama ruang"><Input value={roomForm.name} onChange={(e) => setRoomForm({ ...roomForm, name: e.target.value })} /></Field>
        <Field label="Kapasitas"><Input type="number" min="1" value={roomForm.capacity} onChange={(e) => setRoomForm({ ...roomForm, capacity: e.target.value })} /></Field>
        <Field label="Catatan"><Input value={roomForm.notes} onChange={(e) => setRoomForm({ ...roomForm, notes: e.target.value })} /></Field>
        <div className="flex items-end"><Button disabled={saving || !roomForm.name.trim()} onClick={() => run(() => createBimbelRoom({
          name: roomForm.name, capacity: Number(roomForm.capacity || 1), notes: roomForm.notes
        }).then(() => setRoomForm(EMPTY_ROOM)), 'Ruang ditambahkan')}>Tambah Ruang</Button></div>
      </div>
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="text-base">Daftar Ruang Kelas</CardTitle></CardHeader><CardContent className="space-y-4">
      <Table><TableHeader><TableRow><TableHead>Nama</TableHead><TableHead>Kapasitas</TableHead><TableHead>Catatan</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{pagedRows.map((r) => <TableRow key={r.id}>
          <TableCell>{r.name}</TableCell><TableCell>{r.capacity}</TableCell><TableCell className="text-xs">{r.notes || '—'}</TableCell>
          <TableCell><Badge variant={r.is_active ? 'default' : 'secondary'}>{r.is_active ? 'aktif' : 'nonaktif'}</Badge></TableCell>
          <TableCell className="space-x-1">
            <Button size="sm" variant="outline" onClick={() => openEditRoom(r)}>Edit</Button>
            <Button size="sm" variant="outline" onClick={() => openAvailability(r)}>Ketersediaan</Button>
            <Button size="sm" variant="outline" onClick={() => run(() => updateBimbelRoom(r.id, { name: r.name, capacity: r.capacity, notes: r.notes ?? '', is_active: !r.is_active }), 'Ruang diubah')}>{r.is_active ? 'Nonaktifkan' : 'Aktifkan'}</Button>
            <Button size="sm" variant="destructive" onClick={() => run(() => deleteBimbelRoom(r.id), 'Ruang dihapus')}>Hapus</Button>
          </TableCell></TableRow>)}</TableBody></Table>
      <Pagination {...pagination} loading={saving} />
    </CardContent></Card>

    <Dialog open={Boolean(editRoom)} onClose={() => setEditRoom(null)} title={editRoom ? `Edit Ruang — ${editRoom.name}` : 'Edit Ruang'}>
      {editRoom && editForm && <form className="space-y-4" onSubmit={submitEditRoom}>
        <div className="grid gap-2 sm:grid-cols-2">
          <Field label="Nama ruang"><Input value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} /></Field>
          <Field label="Kapasitas"><Input type="number" min="1" value={editForm.capacity} onChange={(e) => setEditForm({ ...editForm, capacity: e.target.value })} /></Field>
          <Field label="Catatan"><Input value={editForm.notes} onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })} /></Field>
          <Field label="Status"><SelectNative value={editForm.is_active ? 'aktif' : 'nonaktif'} onChange={(e) => setEditForm({ ...editForm, is_active: e.target.value === 'aktif' })}>
            <option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option>
          </SelectNative></Field>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setEditRoom(null)}>Batal</Button>
          <Button type="submit" disabled={saving || !editForm.name.trim()}>Simpan Perubahan</Button>
        </div>
      </form>}
    </Dialog>

    <Dialog open={Boolean(availRoom)} onClose={() => setAvailRoom(null)} title={availRoom ? `Ketersediaan — ${availRoom.name}` : 'Ketersediaan Ruang'} size="lg">
      {availRoom && <div className="space-y-4">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Dari"><Input type="date" value={availForm.from} onChange={(e) => setAvailForm({ ...availForm, from: e.target.value })} /></Field>
          <Field label="Sampai"><Input type="date" value={availForm.to} onChange={(e) => setAvailForm({ ...availForm, to: e.target.value })} /></Field>
          <Button size="sm" disabled={saving || !availForm.from || !availForm.to} onClick={() => run(() => loadAvailability(availRoom, availForm.from, availForm.to), 'Ketersediaan dimuat')}>Periksa</Button>
        </div>
        {availResult ? (
          availResult.sessions?.length ? (
            <Table><TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Jam</TableHead><TableHead>Status</TableHead><TableHead>Siswa</TableHead></TableRow></TableHeader>
            <TableBody>{availResult.sessions.map((ses) => <TableRow key={ses.id}>
              <TableCell className="text-xs">{ses.session_date}</TableCell>
              <TableCell className="text-xs">{String(ses.start_time).slice(0, 5)}–{String(ses.end_time).slice(0, 5)}</TableCell>
              <TableCell>{ses.status}</TableCell>
              <TableCell>{ses.student_count} / {availResult.capacity}</TableCell>
            </TableRow>)}</TableBody></Table>
          ) : <p className="text-sm text-muted-foreground">Tidak ada sesi terjadwal pada rentang ini — ruang tersedia penuh.</p>
        ) : <p className="text-sm text-muted-foreground">Memuat ketersediaan…</p>}
        <div className="flex justify-end"><Button type="button" variant="outline" onClick={() => setAvailRoom(null)}>Tutup</Button></div>
      </div>}
    </Dialog>
  </div>;
}
