import { useEffect, useState } from 'react';
import { getJenjangs, getMapelBiaya, getMapels, setMapelBiaya } from '../api.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pagination } from '@/components/ui/pagination';
import { useToastedState } from '@/components/ui/toast';
import { usePagination } from '../hooks/usePagination.js';

const cellKey = (mapelId, jenjangId) => `${mapelId}:${jenjangId}`;
const rupiah = new Intl.NumberFormat('id-ID');

export default function BiayaMapelManagement() {
  const [mapels, setMapels] = useState([]);
  const [jenjangs, setJenjangs] = useState([]);
  const [values, setValues] = useState({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');
  const { pagedRows, pagination } = usePagination(mapels, 'vobs:page-size:biaya-mapel');

  async function load() {
    const [mapelData, jenjangData, biayaData] = await Promise.all([
      getMapels(),
      getJenjangs(),
      getMapelBiaya()
    ]);
    setMapels(mapelData.mapels ?? []);
    setJenjangs(jenjangData.jenjangs ?? []);
    const next = {};
    for (const row of biayaData.mapel_biaya ?? []) {
      next[cellKey(row.mapel_id, row.jenjang_id)] = String(Number(row.amount));
    }
    setValues(next);
  }

  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  function updateValue(mapelId, jenjangId, raw) {
    setValues((current) => ({ ...current, [cellKey(mapelId, jenjangId)]: raw.replace(/[^\d.]/g, '') }));
  }

  async function handleSave() {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const items = [];
      for (const mapel of mapels) {
        for (const jenjang of jenjangs) {
          const raw = values[cellKey(mapel.id, jenjang.id)];
          if (raw === undefined || raw === '') continue;
          const amount = Number(raw);
          if (!Number.isFinite(amount) || amount < 0) {
            throw new Error(`Tarif ${mapel.name} / ${jenjang.kode} tidak valid`);
          }
          items.push({ mapel_id: mapel.id, jenjang_id: jenjang.id, amount });
        }
      }
      await setMapelBiaya(items);
      await load();
      setNotice('Tarif mapel per jenjang disimpan');
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Biaya Mapel</h1>
        <p className="text-sm text-muted-foreground">
          Atur tarif bulanan tiap mata pelajaran untuk setiap jenjang. Tarif ini dipakai saat pendaftaran
          siswa pada mode <strong>Bulanan — Tarif per Mapel</strong>, lalu dikunci sebagai snapshot siswa.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Matriks Tarif Bulanan</CardTitle>
          <CardDescription>
            Kosongkan bila mapel tidak ditawarkan untuk jenjang tersebut. Nominal dalam rupiah.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {mapels.length === 0 || jenjangs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Lengkapi data mapel dan jenjang terlebih dahulu.</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kode</TableHead>
                    <TableHead>Mata Pelajaran</TableHead>
                    {jenjangs.map((jenjang) => <TableHead key={jenjang.id}>{jenjang.kode}</TableHead>)}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {pagedRows.map((mapel) => (
                    <TableRow key={mapel.id}>
                      <TableCell className="font-mono text-xs">{mapel.code}</TableCell>
                      <TableCell className="font-medium">{mapel.name}</TableCell>
                      {jenjangs.map((jenjang) => {
                        const value = values[cellKey(mapel.id, jenjang.id)] ?? '';
                        return (
                          <TableCell key={jenjang.id}>
                            <Input
                              aria-label={`Tarif ${mapel.name} ${jenjang.kode}`}
                              type="number" min="0" step="1" inputMode="numeric"
                              className="w-36"
                              placeholder="—"
                              value={value}
                              onChange={(e) => updateValue(mapel.id, jenjang.id, e.target.value)}
                            />
                            {value !== '' && <span className="mt-1 block text-[11px] text-muted-foreground">Rp {rupiah.format(Number(value) || 0)}</span>}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {pagination && <Pagination {...pagination} />}
          <div className="flex justify-end">
            <Button type="button" disabled={saving || !mapels.length || !jenjangs.length} onClick={handleSave}>
              Simpan Tarif
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
