import { useEffect, useRef, useState } from 'react';
import {
  createJenjang, createMapel, deleteJenjang, deleteMapel,
  getBankAccountSetting, getBillingModel, getJenjangs, getMapels,
  updateBankAccountSetting, updateBillingModel, updateJenjang, updateMapel,
  getBranding, updateBranding, uploadBrandingLogo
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

const EMPTY_FORM = { code: '', name: '', description: '' };
const EMPTY_EDIT = { code: '', name: '', description: '', is_active: true };
const EMPTY_JENJANG_FORM = { kode: '', nama: '', deskripsi: '' };
const EMPTY_JENJANG_EDIT = { kode: '', nama: '', deskripsi: '', is_active: true };
const EMPTY_BANK = { bank_name: '', account_name: '', account_number: '' };

export default function MapelManagement({ can } = {}) {
  const [mapels, setMapels] = useState([]);
  const { pagedRows, pagination } = usePagination(mapels, 'vobs:page-size:mapels');
  const [form, setForm] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState(EMPTY_EDIT);
  const [jenjangs, setJenjangs] = useState([]);
  const [jenjangForm, setJenjangForm] = useState(EMPTY_JENJANG_FORM);
  const [editingJenjangId, setEditingJenjangId] = useState(null);
  const [jenjangEdit, setJenjangEdit] = useState(EMPTY_JENJANG_EDIT);
  const [bankAccount, setBankAccount] = useState(EMPTY_BANK);
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');
  const [saving, setSaving] = useState(false);
  const [billingModel, setBillingModel] = useState('paket');
  const [billingModelSaving, setBillingModelSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();

  async function load() {
    const [data, jenjangData, bankData, billingData] = await Promise.all([
      getMapels({ include_inactive: true }),
      getJenjangs({ include_inactive: true }),
      getBankAccountSetting(),
      getBillingModel()
    ]);
    setMapels(data.mapels);
    setJenjangs(jenjangData.jenjangs);
    setBillingModel(billingData.billing_model ?? 'paket');
    setBankAccount({
      bank_name: bankData.bank_account?.bank_name ?? '',
      account_name: bankData.bank_account?.account_name ?? '',
      account_number: bankData.bank_account?.account_number ?? ''
    });
  }

  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  async function run(action, message) {
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await action();
      await load();
      setNotice(message);
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreate(event) {
    event.preventDefault();
    await run(async () => {
      await createMapel({ ...form, is_active: true });
      setForm(EMPTY_FORM);
    }, `Mapel ${form.name} berhasil ditambahkan`);
  }

  async function handleUpdate(mapel) {
    await run(async () => {
      await updateMapel(mapel.id, editValues);
      setEditingId(null);
    }, `Data ${editValues.name} diperbarui`);
  }

  async function handleDelete(mapel) {
    const approved = await confirm({
      title: 'Hapus mapel',
      description: `Hapus mapel "${mapel.name}"? Aksi ini permanen bila mapel belum dipakai.`,
      confirmLabel: 'Hapus mapel',
      destructive: true
    });
    if (!approved) return;
    await run(() => deleteMapel(mapel.id), `Mapel ${mapel.name} dihapus`);
  }

  async function handleJenjangCreate(event) {
    event.preventDefault();
    const kode = jenjangForm.kode.trim().toUpperCase();
    await run(async () => {
      await createJenjang({ ...jenjangForm, kode, is_active: true });
      setJenjangForm(EMPTY_JENJANG_FORM);
    }, `Jenjang ${kode} berhasil ditambahkan`);
  }

  async function handleJenjangUpdate(jenjang) {
    await run(async () => {
      await updateJenjang(jenjang.id, {
        ...jenjangEdit,
        kode: jenjangEdit.kode.trim().toUpperCase()
      });
      setEditingJenjangId(null);
    }, `Data ${jenjangEdit.nama} diperbarui`);
  }

  async function handleJenjangDelete(jenjang) {
    const approved = await confirm({
      title: 'Hapus jenjang',
      description: `Hapus jenjang "${jenjang.nama}"?`,
      confirmLabel: 'Hapus jenjang',
      destructive: true
    });
    if (!approved) return;
    await run(() => deleteJenjang(jenjang.id), `Jenjang ${jenjang.nama} dihapus`);
  }

  async function handleBankSave(event) {
    event.preventDefault();
    await run(async () => {
      const data = await updateBankAccountSetting(bankAccount);
      setBankAccount({
        bank_name: data.bank_account?.bank_name ?? '',
        account_name: data.bank_account?.account_name ?? '',
        account_number: data.bank_account?.account_number ?? ''
      });
    }, 'Pengaturan rekening bank disimpan');
  }

  async function handleBillingModelChange(next) {
    if (next === billingModel) return;
    const approved = await confirm({
      title: 'Ubah metode tagihan Bimbel',
      description: next === 'bulanan'
        ? 'Mode bulanan menagih siswa berdasarkan jumlah tarif mapel di paket. Pastikan tarif mapel sudah diisi. Data lama tetap berjalan sebagai legacy.'
        : 'Mode paket menagih dengan tenor atau full upfront memakai harga paket. Data bulanan lama tetap berjalan sebagai legacy.',
      confirmLabel: 'Ubah metode'
    });
    if (!approved) return;
    setBillingModelSaving(true);
    setError('');
    try {
      const data = await updateBillingModel(next);
      setBillingModel(data.billing_model);
      setNotice(next === 'bulanan' ? 'Metode tagihan diubah ke bulanan per mapel' : 'Metode tagihan diubah ke paket (tenor/upfront)');
    } catch (e) {
      setError(e.message);
    } finally {
      setBillingModelSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Pengaturan Umum</h1>
        <p className="text-sm text-muted-foreground">
          Kelola pengaturan umum sistem, termasuk rekening pembayaran, mata pelajaran, dan jenjang.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Metode Tagihan Bimbel</CardTitle>
          <CardDescription>Pilih satu metode untuk seluruh sistem. Data lama tetap berjalan sebagai legacy.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 md:grid-cols-2">
            <button type="button" onClick={() => handleBillingModelChange('paket')} disabled={billingModelSaving}
              className={`rounded-lg border p-4 text-left transition ${billingModel === 'paket' ? 'border-primary bg-primary/5' : 'hover:bg-muted/40'}`}>
              <div className="font-medium">Paket — Tenor / Full Upfront</div>
              <p className="mt-1 text-xs text-muted-foreground">Harga dari paket Program Belajar. Cocok untuk paket dengan harga tetap.</p>
            </button>
            <button type="button" onClick={() => handleBillingModelChange('bulanan')} disabled={billingModelSaving}
              className={`rounded-lg border p-4 text-left transition ${billingModel === 'bulanan' ? 'border-primary bg-primary/5' : 'hover:bg-muted/40'}`}>
              <div className="font-medium">Bulanan — Tarif per Mapel</div>
              <p className="mt-1 text-xs text-muted-foreground">Tagihan = jumlah tarif mapel dalam paket. Atur tarif di menu Biaya Mapel.</p>
            </button>
          </div>
          <p className="text-xs text-muted-foreground">Metode aktif: <strong>{billingModel === 'bulanan' ? 'Bulanan per mapel' : 'Paket (tenor/upfront)'}</strong>. Mengubah metode hanya memengaruhi pendaftaran baru; enrollment lama memakai snapshot masing-masing.</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Rekening Pembayaran Tryout</CardTitle>
          <CardDescription>Informasi ini ditampilkan di halaman pendaftaran publik tryout berbayar.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-3 md:items-end" onSubmit={handleBankSave}>
            <div className="space-y-2">
              <Label htmlFor="bank-name">Nama Bank</Label>
              <Input id="bank-name" maxLength={64} placeholder="contoh: BCA"
                value={bankAccount.bank_name}
                onChange={(e) => setBankAccount({ ...bankAccount, bank_name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank-account-name">Nama Rekening</Label>
              <Input id="bank-account-name" maxLength={128} placeholder="Nama pemilik rekening"
                value={bankAccount.account_name}
                onChange={(e) => setBankAccount({ ...bankAccount, account_name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="bank-account-number">Nomor Rekening</Label>
              <Input id="bank-account-number" maxLength={64} placeholder="Nomor rekening"
                value={bankAccount.account_number}
                onChange={(e) => setBankAccount({ ...bankAccount, account_number: e.target.value })} />
            </div>
            <div className="md:col-span-3">
              <Button type="submit" disabled={saving}>Simpan Rekening</Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Kelola Mapel</CardTitle>
          <CardDescription>Kode unik tepat 4 karakter A-Z atau 0-9; huruf kecil akan diubah ke kapital. Dipakai filter soal, import, tryout, dan prefix kode lembar soal.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-[180px_1fr_2fr_auto] md:items-end" onSubmit={handleCreate}>
            <div className="space-y-2">
              <Label htmlFor="mapel-code">Kode</Label>
              <Input id="mapel-code" required maxLength={4} pattern="[A-Z0-9]{4}"
                placeholder="contoh: MTKA" value={form.code}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mapel-name">Nama</Label>
              <Input id="mapel-name" required maxLength={64} placeholder="Nama mata pelajaran"
                value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="mapel-description">Deskripsi</Label>
              <Input id="mapel-description" maxLength={1000} placeholder="Opsional"
                value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            <Button type="submit" disabled={saving}>Tambah Mapel</Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daftar Mapel</CardTitle>
          <CardDescription>{mapels.length} mapel terdaftar, termasuk yang nonaktif.</CardDescription>
        </CardHeader>
        <CardContent>
          {mapels.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada mapel.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kode</TableHead>
                  <TableHead>Nama</TableHead>
                  <TableHead>Deskripsi</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRows.map((mapel) => (
                  <TableRow key={mapel.id}>
                    <TableCell className="font-mono text-xs">
                      {editingId === mapel.id ? (
                        <Input maxLength={4} pattern="[A-Z0-9]{4}" value={editValues.code}
                          onChange={(e) => setEditValues({ ...editValues, code: e.target.value.toUpperCase() })} />
                      ) : mapel.code}
                    </TableCell>
                    <TableCell>
                      {editingId === mapel.id ? (
                        <Input maxLength={64} value={editValues.name}
                          onChange={(e) => setEditValues({ ...editValues, name: e.target.value })} />
                      ) : mapel.name}
                    </TableCell>
                    <TableCell>
                      {editingId === mapel.id ? (
                        <Textarea maxLength={1000} value={editValues.description}
                          onChange={(e) => setEditValues({ ...editValues, description: e.target.value })} />
                      ) : (mapel.description || '—')}
                    </TableCell>
                    <TableCell>
                      {editingId === mapel.id ? (
                        <SelectNative value={String(editValues.is_active)}
                          onChange={(e) => setEditValues({ ...editValues, is_active: e.target.value === 'true' })}>
                          <option value="true">Aktif</option>
                          <option value="false">Nonaktif</option>
                        </SelectNative>
                      ) : (
                        <Badge variant={mapel.is_active ? 'default' : 'secondary'}>
                          {mapel.is_active ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-2">
                        {editingId === mapel.id ? (
                          <>
                            <Button type="button" size="sm" disabled={saving}
                              onClick={() => handleUpdate(mapel)}>Simpan</Button>
                            <Button type="button" size="sm" variant="outline"
                              onClick={() => setEditingId(null)}>Batal</Button>
                          </>
                        ) : (
                          <>
                            <Button type="button" size="sm" variant="outline"
                              onClick={() => {
                                setEditingId(mapel.id);
                                setEditValues({
                                  code: mapel.code,
                                  name: mapel.name,
                                  description: mapel.description ?? '',
                                  is_active: mapel.is_active
                                });
                              }}>Ubah</Button>
                            <Button type="button" size="sm" variant="destructive" disabled={saving || mapel.question_count > 0 || mapel.tryout_count > 0}
                              title={mapel.question_count > 0 || mapel.tryout_count > 0
                                ? 'Mapel masih dipakai soal atau tryout' : undefined}
                              onClick={() => handleDelete(mapel)}>Hapus</Button>
                          </>
                        )}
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

      <Card>
        <CardHeader>
          <CardTitle>Jenjang Pendidikan</CardTitle>
          <CardDescription>Kode jenjang dipakai sebagai awalan username peserta. Data awal: SD, SMP, SMA.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-[140px_1fr_2fr_auto] md:items-end" onSubmit={handleJenjangCreate}>
            <div className="space-y-2">
              <Label htmlFor="jenjang-kode">Kode</Label>
              <Input id="jenjang-kode" required maxLength={8} placeholder="contoh: SD"
                value={jenjangForm.kode}
                onChange={(e) => setJenjangForm({ ...jenjangForm, kode: e.target.value.toUpperCase() })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="jenjang-nama">Nama</Label>
              <Input id="jenjang-nama" required maxLength={64} placeholder="Nama jenjang"
                value={jenjangForm.nama}
                onChange={(e) => setJenjangForm({ ...jenjangForm, nama: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="jenjang-deskripsi">Deskripsi</Label>
              <Input id="jenjang-deskripsi" maxLength={1000} placeholder="Opsional"
                value={jenjangForm.deskripsi}
                onChange={(e) => setJenjangForm({ ...jenjangForm, deskripsi: e.target.value })} />
            </div>
            <Button type="submit" disabled={saving}>Tambah Jenjang</Button>
          </form>

          <div className="mt-6">
            {jenjangs.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada jenjang.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Kode</TableHead>
                    <TableHead>Nama</TableHead>
                    <TableHead>Deskripsi</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {jenjangs.map((jenjang) => (
                    <TableRow key={jenjang.id}>
                      <TableCell className="font-mono text-xs">
                        {editingJenjangId === jenjang.id ? (
                          <Input maxLength={8} value={jenjangEdit.kode}
                            onChange={(e) => setJenjangEdit({ ...jenjangEdit, kode: e.target.value.toUpperCase() })} />
                        ) : jenjang.kode}
                      </TableCell>
                      <TableCell>
                        {editingJenjangId === jenjang.id ? (
                          <Input maxLength={64} value={jenjangEdit.nama}
                            onChange={(e) => setJenjangEdit({ ...jenjangEdit, nama: e.target.value })} />
                        ) : jenjang.nama}
                      </TableCell>
                      <TableCell>
                        {editingJenjangId === jenjang.id ? (
                          <Textarea maxLength={1000} value={jenjangEdit.deskripsi}
                            onChange={(e) => setJenjangEdit({ ...jenjangEdit, deskripsi: e.target.value })} />
                        ) : (jenjang.deskripsi || '—')}
                      </TableCell>
                      <TableCell>
                        {editingJenjangId === jenjang.id ? (
                          <SelectNative value={String(jenjangEdit.is_active)}
                            onChange={(e) => setJenjangEdit({ ...jenjangEdit, is_active: e.target.value === 'true' })}>
                            <option value="true">Aktif</option>
                            <option value="false">Nonaktif</option>
                          </SelectNative>
                        ) : (
                          <Badge variant={jenjang.is_active ? 'default' : 'secondary'}>
                            {jenjang.is_active ? 'Aktif' : 'Nonaktif'}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          {editingJenjangId === jenjang.id ? (
                            <>
                              <Button type="button" size="sm" disabled={saving}
                                onClick={() => handleJenjangUpdate(jenjang)}>Simpan</Button>
                              <Button type="button" size="sm" variant="outline"
                                onClick={() => setEditingJenjangId(null)}>Batal</Button>
                            </>
                          ) : (
                            <>
                              <Button type="button" size="sm" variant="outline"
                                onClick={() => {
                                  setEditingJenjangId(jenjang.id);
                                  setJenjangEdit({
                                    kode: jenjang.kode,
                                    nama: jenjang.nama,
                                    deskripsi: jenjang.deskripsi ?? '',
                                    is_active: jenjang.is_active
                                  });
                                }}>Ubah</Button>
                              <Button type="button" size="sm" variant="destructive"
                                disabled={saving || jenjang.participant_count > 0}
                                title={jenjang.participant_count > 0 ? 'Jenjang masih dipakai peserta' : undefined}
                                onClick={() => handleJenjangDelete(jenjang)}>Hapus</Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </CardContent>
      </Card>
      {confirmDialog}
      <BrandingSection />

      {can?.('docs.read') && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dokumentasi</CardTitle>
            <CardDescription>Dokumen acuan API dan panduan penggunaan dashboard. Khusus admin (permission docs.read).</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex flex-wrap gap-2">
              <a href="/api/v1/docs/openapi.pdf" target="_blank" rel="noreferrer"
                className="inline-flex items-center rounded-md border bg-background px-3 py-2 text-sm font-medium shadow-sm hover:bg-accent">
                Download Dok API
              </a>
              <a href="/api/v1/docs/panduan-cms.pdf" target="_blank" rel="noreferrer"
                className="inline-flex items-center rounded-md border bg-background px-3 py-2 text-sm font-medium shadow-sm hover:bg-accent">
                Download Panduan Dashboard
              </a>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const LOGO_MAX_BYTES = 2 * 1024 * 1024; // maksimum 2 MB
const LOGO_DIMENSION = 300;
const DEFAULT_LOGO_FALLBACK = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300" viewBox="0 0 300 300"><rect width="300" height="300" rx="48" fill="#4f46e5"/><text x="150" y="185" font-family="sans-serif" font-size="120" font-weight="700" fill="#fff" text-anchor="middle">BS</text></svg>');

function BrandingScope({ scope, title }) {
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState(null);
  const [logoSize, setLogoSize] = useState(null);
  const [pendingFile, setPendingFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [removePending, setRemovePending] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const objectUrlRef = useRef(null);
  const selectionRef = useRef(0);
  const mountedRef = useRef(true);
  const [confirm, confirmDialog] = useConfirm();

  function revokePreviewUrl() {
    if (!objectUrlRef.current) return;
    URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = null;
  }

  function resetPendingLogo() {
    selectionRef.current += 1;
    revokePreviewUrl();
    setPreviewUrl(null);
    setPendingFile(null);
  }

  function applyBranding(b) {
    setName(b.name ?? '');
    setLogoUrl(b.logo_url ?? null);
    setLogoSize(b.logo_width || b.logo_height ? `${b.logo_width ?? '?'}x${b.logo_height ?? '?'}` : null);
  }

  async function syncFromServer() {
    const d = await getBranding(scope);
    applyBranding(d.branding ?? {});
  }

  // Bebaskan object URL milik preview lokal saat komponen diganti/unmount.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      selectionRef.current += 1;
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  useEffect(() => { setLogoFailed(false); }, [logoUrl, previewUrl, removePending]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    resetPendingLogo();
    setRemovePending(false);
    getBranding(scope)
      .then((d) => { if (active) applyBranding(d.branding ?? {}); })
      .catch((e) => { if (active) setError(e.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [scope]);

  async function save() {
    const trimmedName = name.trim();
    if (!trimmedName) { setError('Nama wajib diisi'); return; }
    setSaving(true); setError(''); setMessage('');
    let logoUploaded = false;
    try {
      // Upload logo pending lebih dulu. Bila gagal, nama tidak boleh tersimpan.
      if (pendingFile) {
        try {
          await uploadBrandingLogo(scope, pendingFile);
          logoUploaded = true;
        } catch (e) {
          setError(`Upload logo gagal: ${e.message}. Nama belum disimpan; preview logo tetap tersedia, silakan coba lagi.`);
          return;
        }
      }
      const payload = { name: trimmedName };
      if (removePending) payload.logo_url = null;
      const updated = await updateBranding(scope, payload);
      if (updated?.branding) applyBranding(updated.branding);
      resetPendingLogo();
      setRemovePending(false);
      try {
        await syncFromServer();
        setMessage('Tersimpan');
      } catch (e) {
        setMessage('Tersimpan');
        setError(`Tersimpan, tetapi gagal memuat ulang dari server: ${e.message}`);
      }
    } catch (e) {
      if (logoUploaded) {
        resetPendingLogo();
        try { await syncFromServer(); } catch { /* biarkan pesan error utama tampil */ }
      }
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  async function onFile(file) {
    if (!file) return;
    const selection = ++selectionRef.current;
    setError(''); setMessage('');
    const mime = String(file.type || '').toLowerCase();
    if (mime === 'image/svg+xml' || /\.svg$/i.test(file.name || '')) {
      setError('Logo tidak boleh SVG. Gunakan PNG, JPG, atau WebP.');
      return;
    }
    if (!LOGO_TYPES.includes(mime)) {
      setError('Logo harus PNG, JPG, atau WebP (tanpa SVG).');
      return;
    }
    if (file.size === 0) {
      setError('File logo kosong atau tidak dapat dibaca.');
      return;
    }
    if (file.size > LOGO_MAX_BYTES) {
      setError(`Ukuran logo maksimum ${LOGO_MAX_BYTES / (1024 * 1024)} MB (terbaca ${(file.size / (1024 * 1024)).toFixed(2)} MB).`);
      return;
    }

    // Hanya baca dimensi & buat preview lokal; tidak ada upload/tulis sebelum Simpan.
    const url = URL.createObjectURL(file);
    const dims = await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => resolve(null);
      img.src = url;
    });
    // File sudah diganti/unmount saat pembacaan berlangsung: jangan simpan URL.
    if (!mountedRef.current || selection !== selectionRef.current) {
      URL.revokeObjectURL(url);
      return;
    }
    if (!dims) {
      URL.revokeObjectURL(url);
      setError('File gambar tidak dapat dibaca (korup atau bukan gambar valid).');
      return;
    }
    if (dims.width !== LOGO_DIMENSION || dims.height !== LOGO_DIMENSION) {
      URL.revokeObjectURL(url);
      setError(`Logo harus tepat ${LOGO_DIMENSION}x${LOGO_DIMENSION} px (terbaca ${dims.width}x${dims.height}).`);
      return;
    }

    revokePreviewUrl();
    objectUrlRef.current = url;
    setPreviewUrl(url);
    setPendingFile(file);
    setRemovePending(false);
    setLogoSize(`${dims.width}x${dims.height}`);
  }

  async function handleRemoveLogo() {
    if (!pendingFile && !logoUrl) return;
    const approved = await confirm({
      title: `Hapus logo ${title}`,
      description: 'Logo akan dikembalikan ke fallback default. Perubahan logo disimpan saat Anda menekan Simpan.',
      confirmLabel: 'Hapus logo',
      destructive: true
    });
    if (!approved) return;
    setError(''); setMessage('');
    resetPendingLogo();
    if (logoUrl) {
      setRemovePending(true);
      setLogoSize(null);
      setMessage('Logo akan dihapus dari server setelah klik Simpan.');
    } else {
      setMessage('Pilihan logo dibatalkan. Belum ada perubahan tersimpan.');
    }
  }

  const preview = logoFailed
    ? DEFAULT_LOGO_FALLBACK
    : (previewUrl || (!removePending ? logoUrl : null) || DEFAULT_LOGO_FALLBACK);

  return (
    <Card>
      <CardContent className="space-y-3 pt-6">
        <h3 className="text-sm font-semibold">{title}</h3>
        <div className="flex items-start gap-4">
          <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
            <img src={preview} alt={`${title} logo`} className="h-full w-full object-contain"
              onError={() => setLogoFailed(true)} />
          </div>
          <div className="flex-1 space-y-2">
            <Label htmlFor={`branding-${scope}-name`}>Nama</Label>
            <Input id={`branding-${scope}-name`} value={name} maxLength={128} disabled={loading || saving}
              onChange={(e) => setName(e.target.value)} />
            <Label htmlFor={`branding-${scope}-logo`}>Logo (PNG/JPG/WebP, 300x300 px)</Label>
            <Input id={`branding-${scope}-logo`} type="file" accept="image/png,image/jpeg,image/webp" disabled={loading || saving}
              onChange={(e) => { const file = e.target.files?.[0]; e.target.value = ''; onFile(file); }} />
            <p className="text-xs text-muted-foreground">
              Preview di atas; fallback default bila logo kosong atau gagal dimuat.{logoSize ? ` (${logoSize})` : ''}
            </p>
            {pendingFile && (
              <p className="text-xs text-amber-700">
                Preview lokal: {pendingFile.name} — belum diupload. Klik Simpan untuk menyimpan.
              </p>
            )}
            {removePending && (
              <p className="text-xs text-amber-700">Logo akan dihapus dan kembali ke fallback setelah klik Simpan.</p>
            )}
            {!logoUrl && !pendingFile && !removePending && (
              <p className="text-xs text-muted-foreground">Belum ada logo custom — memakai fallback.</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button type="button" size="sm" variant="outline"
                disabled={saving || loading || removePending || (!logoUrl && !pendingFile)}
                onClick={handleRemoveLogo}>Hapus logo</Button>
              {removePending && (
                <Button type="button" size="sm" variant="ghost" disabled={saving}
                  onClick={() => { setRemovePending(false); setMessage(''); }}>Batalkan hapus</Button>
              )}
            </div>
          </div>
        </div>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <div className="flex items-center gap-3">
          <Button size="sm" disabled={saving || loading || !name.trim()} onClick={save}>
            {saving ? 'Menyimpan…' : 'Simpan'}
          </Button>
          {message && <p className="text-sm text-emerald-700">{message}</p>}
        </div>
        {confirmDialog}
      </CardContent>
    </Card>
  );
}

function BrandingSection() {
  return (
    <Card>
      <CardHeader><CardTitle className="text-base">Branding</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <p className="text-xs text-muted-foreground">
          Satu section Branding. CMS: nama + logo (sidebar/login/title/CMS). Tryout: nama + logo terpisah. Rekening tidak terpengaruh.
          Permission: hanya admin (backend adminOnly). Kontrak publik: GET /api/v1/public/branding/cms.
        </p>
        <BrandingScope scope="cms" title="CMS" />
        <BrandingScope scope="tryout" title="Tryout" />
      </CardContent>
    </Card>
  );
}
