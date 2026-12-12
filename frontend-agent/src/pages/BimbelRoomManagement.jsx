import { useState } from 'react';
import { createBimbelRoom, deleteBimbelRoom, updateBimbelRoom } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Field, useBimbelData } from '../hooks/useBimbelData.jsx';
import { Pagination } from '@/components/ui/pagination';
import { usePagination } from '../hooks/usePagination.js';

const EMPTY_ROOM = { name: '', capacity: '1', notes: '', is_active: true };

export default function BimbelRoomManagement() {
  const { rooms, saving, error, notice, run } = useBimbelData();
  const [roomForm, setRoomForm] = useState(EMPTY_ROOM);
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
      <Table><TableHeader><TableRow><TableHead>Nama</TableHead><TableHead>Kapasitas</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{pagedRows.map((r) => <TableRow key={r.id}>
          <TableCell>{r.name}</TableCell><TableCell>{r.capacity}</TableCell>
          <TableCell><Badge variant={r.is_active ? 'default' : 'secondary'}>{r.is_active ? 'aktif' : 'nonaktif'}</Badge></TableCell>
          <TableCell className="space-x-1">
            <Button size="sm" variant="outline" onClick={() => run(() => updateBimbelRoom(r.id, { name: r.name, capacity: r.capacity, notes: r.notes ?? '', is_active: !r.is_active }), 'Ruang diubah')}>{r.is_active ? 'Nonaktifkan' : 'Aktifkan'}</Button>
            <Button size="sm" variant="destructive" onClick={() => run(() => deleteBimbelRoom(r.id), 'Ruang dihapus')}>Hapus</Button>
          </TableCell></TableRow>)}</TableBody></Table>
      <Pagination {...pagination} loading={saving} />
    </CardContent></Card>
  </div>;
}
