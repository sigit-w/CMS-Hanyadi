import { useEffect, useMemo, useState } from 'react';
import {
  addTryoutParticipants,
  confirmTryoutRegistration,
  createParticipant,
  getJenjangs,
  getParticipantDetail,
  getProspektus,
  getSiswa,
  getTryout,
  getTryoutParticipants,
  getTryoutRegistrations,
  rejectTryoutRegistration,
  removeTryoutParticipant
} from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Trash2 } from 'lucide-react';
import { Dialog } from '@/components/ui/dialog';
import { useToastedState } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { SelectNative } from '@/components/ui/select-native';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pagination } from '@/components/ui/pagination';
import { usePagination } from '../hooks/usePagination.js';
import CredentialCopy from '@/components/CredentialCopy';

const emptyUmum = () => ({ nama: '', sekolah: '', jenjang_id: '', wa_orang_tua: '' });

function firstSessionUrl(tryout) {
  const session = (tryout?.sessions ?? []).find((item) => item.slug);
  return session ? `https://tryout.hanyadi.web.id/${session.slug}` : '';
}

function waDigits(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : '';
}

function jenjangText(row) {
  if (!row?.jenjang_kode) return '-';
  return `${row.jenjang_kode} — ${row.jenjang_nama || ''}`.trim();
}

function participantType(row) {
  return row?.jenis === 'umum' ? 'Peserta Umum' : 'Peserta Didik';
}

function paymentBadgeVariant(status) {
  if (status === 'confirmed') return 'default';
  if (status === 'rejected') return 'destructive';
  if (status === 'pending') return 'secondary';
  return 'outline';
}

function paymentLabel(status) {
  if (status === 'confirmed') return 'Dikonfirmasi';
  if (status === 'rejected') return 'Ditolak';
  if (status === 'pending') return 'Menunggu konfirmasi';
  return 'Belum daftar';
}

function sourceSubtitle(row, sourceLabel) {
  if (sourceLabel === 'Prospektus') {
    return `${sourceLabel} · ${row.sekolah || '—'} · WA ${row.wa_orang_tua || '—'}`;
  }
  return `${sourceLabel} · ${row.email || '—'} · Kelas ${row.kelas || '—'} · ${row.sekolah || '—'}`;
}

function mergeParticipants(participants, siswaRows, prospektusRows) {
  const byId = new Map([...(siswaRows ?? []), ...(prospektusRows ?? [])]
    .map((row) => [String(row.id), row]));
  return (participants ?? []).map((row) => ({ ...(byId.get(String(row.id)) ?? {}), ...row }));
}

export default function TryoutParticipantsPage({ tryoutId, onBack }) {
  const [tryout, setTryout] = useState(null);
  const [rows, setRows] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [siswa, setSiswa] = useState([]);
  const [prospektus, setProspektus] = useState([]);
  const [jenjangs, setJenjangs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');
  const [confirmingId, setConfirmingId] = useState(null);
  const [rejectingId, setRejectingId] = useState(null);
  const [search, setSearch] = useState('');
  const [jenjangFilter, setJenjangFilter] = useState('');
  const [addMode, setAddMode] = useState(null);
  const [umumTab, setUmumTab] = useState('manual');
  const [sourceSearch, setSourceSearch] = useState('');
  const [sourceJenjangFilter, setSourceJenjangFilter] = useState('');
  const [umumForm, setUmumForm] = useState(emptyUmum);
  const [umumError, setUmumError] = useToastedState('error');
  const [saving, setSaving] = useState(false);
  const [detail, setDetail] = useState(null);
  const [confirm, confirmDialog] = useConfirm();

  async function loadParticipants() {
    const [participantData, regData, siswaData, prospektusData] = await Promise.all([
      getTryoutParticipants(tryoutId),
      getTryoutRegistrations(tryoutId),
      getSiswa(),
      getProspektus()
    ]);
    setRows(mergeParticipants(participantData.participants, siswaData.siswa, prospektusData.prospektus));
    setRegistrations(regData.registrations ?? []);
  }

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        setLoading(true);
        setError('');
        const [tryoutData, participantData, regData, siswaData, prospektusData, jenjangData] = await Promise.all([
          getTryout(tryoutId),
          getTryoutParticipants(tryoutId),
          getTryoutRegistrations(tryoutId),
          getSiswa(),
          getProspektus(),
          getJenjangs()
        ]);
        if (!active) return;
        setTryout(tryoutData.tryout);
        setSiswa((siswaData.siswa ?? []).filter((row) => row.is_active));
        setProspektus(prospektusData.prospektus ?? []);
        setJenjangs(jenjangData.jenjangs ?? []);
        setRows(mergeParticipants(participantData.participants, siswaData.siswa, prospektusData.prospektus));
        setRegistrations(regData.registrations ?? []);
      } catch (err) {
        if (active) setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [tryoutId]);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (jenjangFilter && String(row.jenjang_id) !== String(jenjangFilter)) return false;
      if (!term) return true;
      return [row.nama, row.username, row.jenjang_kode, row.sekolah, row.email]
        .some((value) => String(value ?? '').toLowerCase().includes(term));
    });
  }, [rows, search, jenjangFilter]);

  const { pagedRows: pagedVisible, pagination: visiblePagination } = usePagination(visible, 'vobs:page-size:tryout-participants');
  const { pagedRows: pagedRegistrations, pagination: registrationPagination } = usePagination(registrations, 'vobs:page-size:tryout-registrations');

  const sourceRows = addMode === 'siswa' || (addMode === 'umum' && umumTab === 'siswa')
    ? siswa
    : addMode === 'umum' && umumTab === 'prospektus' ? prospektus : [];
  const sourceLabel = addMode === 'umum' && umumTab === 'prospektus' ? 'Prospektus' : 'Siswa';
  const filteredSourceRows = sourceRows.filter((row) => {
    if (sourceJenjangFilter && String(row.jenjang_id) !== String(sourceJenjangFilter)) return false;
    const term = sourceSearch.trim().toLowerCase();
    if (!term) return true;
    return [row.nama, row.username, row.jenjang_kode, row.email, row.kelas, row.sekolah]
      .some((value) => String(value ?? '').toLowerCase().includes(term));
  });

  function isAlreadySelected(row) {
    return rows.some((item) => String(item.id) === String(row.id));
  }

  function openAdd(mode) {
    setError('');
    setNotice('');
    setUmumError('');
    setAddMode(mode);
    setSourceSearch('');
    setSourceJenjangFilter('');
    if (mode === 'umum') {
      setUmumForm(emptyUmum());
      setUmumTab('manual');
    }
  }

  async function openDetail(row) {
    setError('');
    setNotice('');
    setDetail(row);
    try {
      const data = await getParticipantDetail(row.id);
      setDetail({ ...row, ...data.participant });
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleAttach(row) {
    if (isAlreadySelected(row)) return;
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await addTryoutParticipants(tryoutId, [row.id]);
      await loadParticipants();
      setNotice(`${sourceLabel} "${row.nama}" ditambahkan ke tryout ini.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleCreateUmum(event) {
    event.preventDefault();
    setUmumError('');
    if (!umumForm.nama.trim() || !umumForm.sekolah.trim() || !umumForm.jenjang_id
      || !waDigits(umumForm.wa_orang_tua)) {
      setUmumError('Lengkapi Nama, Sekolah, Jenjang, dan Nomor WA Orang Tua 8–15 digit.');
      return;
    }
    setError('');
    setNotice('');
    setSaving(true);
    try {
      const created = await createParticipant({
        jenis: 'umum',
        nama: umumForm.nama.trim(),
        sekolah: umumForm.sekolah.trim(),
        jenjang_id: Number(umumForm.jenjang_id),
        wa_orang_tua: umumForm.wa_orang_tua.trim()
      });
      const participant = created.participant;
      await addTryoutParticipants(tryoutId, [participant.id]);
      await loadParticipants();
      setNotice(`Peserta Umum "${participant.nama}" ditambahkan. PIN: ${participant.pin_plain || waDigits(umumForm.wa_orang_tua)}`);
      setUmumForm(emptyUmum());
      setAddMode(null);
    } catch (err) {
      setUmumError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(row) {
    const isUmum = row.jenis === 'umum';
    const message = isUmum
      ? `Keluarkan Peserta Umum "${row.nama}" dari tryout ini? Datanya akan disimpan di Prospektus.`
      : `Keluarkan Siswa "${row.nama}" dari tryout ini? Data siswa tidak akan dihapus.`;
    const approved = await confirm({
      title: 'Keluarkan peserta',
      description: message,
      confirmLabel: 'Keluarkan',
      destructive: true
    });
    if (!approved) return;
    setError('');
    setNotice('');
    try {
      await removeTryoutParticipant(tryoutId, row.id);
      await loadParticipants();
      setNotice(isUmum
        ? `Peserta Umum "${row.nama}" dipindahkan ke Prospektus.`
        : `Siswa "${row.nama}" dikeluarkan dari tryout. Data siswa tetap tersimpan.`);
    } catch (err) {
      setError(err.message);
    }
  }

  async function handleConfirmPayment(reg) {
    if (!reg?.id || reg.payment_status === 'confirmed') return;
    const approved = await confirm({
      title: 'Konfirmasi pembayaran',
      description: `Konfirmasi pembayaran "${reg.nama}"? Akun peserta baru akan dibuat, dilampirkan ke semua sesi, dan kredensial dapat dibagikan.`,
      confirmLabel: 'Konfirmasi'
    });
    if (!approved) return;
    setError(''); setNotice(''); setConfirmingId(reg.id);
    try {
      await confirmTryoutRegistration(tryoutId, reg.id);
      await loadParticipants();
      setNotice(`Pembayaran "${reg.nama}" dikonfirmasi. Kredensial dapat disalin.`);
    } catch (err) { setError(err.message); }
    finally { setConfirmingId(null); }
  }

  async function handleRejectPayment(reg) {
    if (!reg?.id || reg.payment_status !== 'pending') return;
    const reason = window.prompt(`Alasan tolak pendaftaran "${reg.nama}" (opsional):`, '') ?? '';
    if (reason === null) return;
    setError(''); setNotice(''); setRejectingId(reg.id);
    try {
      await rejectTryoutRegistration(tryoutId, reg.id, reason.trim());
      await loadParticipants();
      setNotice(`Pendaftaran "${reg.nama}" ditolak.`);
    } catch (err) { setError(err.message); }
    finally { setRejectingId(null); }
  }

  function renderSourcePicker(label) {
    return (
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <SelectNative className="max-w-[180px]" value={sourceJenjangFilter}
            onChange={(event) => setSourceJenjangFilter(event.target.value)}>
            <option value="">Semua jenjang</option>
            {jenjangs.map((jenjang) => (
              <option key={jenjang.id} value={jenjang.id}>{jenjang.kode}</option>
            ))}
          </SelectNative>
          <Input className="flex-1" value={sourceSearch}
            placeholder={`Cari nama, email, kelas, atau sekolah ${label.toLowerCase()}`}
            onChange={(event) => setSourceSearch(event.target.value)} />
          <Button type="button" variant="outline" size="sm" onClick={() => {
            setSourceSearch('');
            setSourceJenjangFilter('');
          }}>
            Bersihkan
          </Button>
        </div>
        <div className="max-h-64 space-y-2 overflow-y-auto">
          {filteredSourceRows.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {sourceRows.length === 0
                ? `Belum ada ${label.toLowerCase()} yang tersedia.`
                : `Tidak ada ${label.toLowerCase()} yang cocok dengan pencarian.`}
            </p>
          ) : filteredSourceRows.map((row) => (
            <div key={`${label}-${row.id}`} className="flex items-center justify-between gap-3 rounded-md border p-2 text-sm">
              <span className="min-w-0">
                <strong className="block truncate">{row.nama}</strong>
                <span className="block truncate text-xs text-muted-foreground">{sourceSubtitle(row, label)}</span>
              </span>
              <Button type="button" size="sm" disabled={saving || isAlreadySelected(row)}
                onClick={() => handleAttach(row)}>
                {isAlreadySelected(row) ? 'Dipilih' : saving ? 'Menambahkan…' : 'Pilih'}
              </Button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Kelola Peserta</h1>
          <p className="text-sm text-muted-foreground">
            {tryout?.name ?? `Tryout #${tryoutId}`} · daftar peserta memakai tampilan Peserta Umum.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={onBack}>Kembali ke Daftar Tryout</Button>
      </div>
      {loading && <Alert>Memuat peserta tryout…</Alert>}

      <Card>
        <CardHeader><CardTitle className="text-base">Daftar Peserta</CardTitle></CardHeader>
        <CardContent className="pt-6">
          <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Input className="w-full sm:max-w-sm" value={search} placeholder="Cari nama, username, atau sekolah"
              aria-label="Cari peserta tryout" onChange={(event) => setSearch(event.target.value)} />
            <SelectNative id="tryout-peserta-jenjang" aria-label="Filter jenjang peserta"
              className="w-full sm:w-36" value={jenjangFilter}
              onChange={(event) => setJenjangFilter(event.target.value)}>
              <option value="">Semua jenjang</option>
              {jenjangs.map((jenjang) => (
                <option key={jenjang.id} value={jenjang.id}>{jenjang.kode}</option>
              ))}
            </SelectNative>
            <Badge variant="secondary" className="h-9 shrink-0 px-3 sm:ml-auto">{visible.length} data</Badge>
          </div>
          {visible.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada peserta pada tryout ini.</p>
          ) : (
            <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>Status Bayar</TableHead>
                  <TableHead>Username / Kredensial</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead>WA / Kontak</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedVisible.map((row) => {
                  const reg = row.registration;
                  const confirmed = reg?.payment_status === 'confirmed';
                  const showCredential = confirmed || !reg;
                  return (
                    <TableRow key={row.id} role="button" tabIndex={0} className="cursor-pointer hover:bg-muted/40"
                      onClick={() => openDetail(row)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          openDetail(row);
                        }
                      }}>
                      <TableCell className="font-medium">
                        <div>{row.nama}</div>
                        <div className="text-xs text-muted-foreground">{row.sekolah || '—'}</div>
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <Badge variant={paymentBadgeVariant(reg?.payment_status)}>{paymentLabel(reg?.payment_status)}</Badge>
                          {reg?.payment_proof_url ? (
                            <a href={reg.payment_proof_url} target="_blank" rel="noreferrer"
                              className="block text-xs text-primary underline" onClick={(e) => e.stopPropagation()}>
                              Lihat bukti
                            </a>
                          ) : reg ? <div className="text-xs text-muted-foreground">Tanpa bukti</div> : null}
                        </div>
                      </TableCell>
                      <TableCell>
                        {showCredential ? (
                          <CredentialCopy name={row.nama} username={row.username}
                            secret={row.jenis === 'umum' ? row.pin_plain : row.password_plain}
                            label={row.jenis === 'umum' ? 'PIN' : 'Password'}
                            url={firstSessionUrl(tryout)} />
                        ) : (
                          <span className="text-xs text-muted-foreground">Muncul setelah konfirmasi</span>
                        )}
                      </TableCell>
                      <TableCell><Badge variant={row.jenis === 'umum' ? 'secondary' : 'outline'}>{participantType(row)}</Badge></TableCell>
                      <TableCell className="text-xs">
                        {row.jenis === 'umum' ? (row.wa_orang_tua || '—') : `${row.email || '—'} · Kelas ${row.kelas || '—'}`}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <Button type="button" variant="ghost" size="icon"
                            aria-label={`Hapus ${row.nama} dari tryout`}
                            onClick={() => handleRemove(row)}>
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Pagination {...visiblePagination} />
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Pendaftaran Mandiri</CardTitle></CardHeader>
        <CardContent className="pt-6">
          {registrations.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada pendaftaran mandiri.</p>
          ) : (
            <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama</TableHead>
                  <TableHead>Jenis</TableHead>
                  <TableHead>Status Bayar</TableHead>
                  <TableHead>Bukti</TableHead>
                  <TableHead>Kredensial</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRegistrations.map((reg) => {
                  const confirmed = reg.payment_status === 'confirmed';
                  return (
                    <TableRow key={reg.id}>
                      <TableCell className="font-medium">
                        <div>{reg.nama}</div>
                        <div className="text-xs text-muted-foreground">{reg.sekolah || '—'} · {reg.wa_orang_tua || reg.email || '—'}</div>
                        {reg.is_bimbel_student && (
                          <div className={`text-xs ${reg.matched_siswa_id ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {reg.matched_siswa_id
                              ? `Siswa bimbel terverifikasi (${reg.bimbel_identifier})`
                              : `Mengaku siswa bimbel — pengenal tidak cocok (${reg.bimbel_identifier})`}
                          </div>
                        )}
                      </TableCell>
                      <TableCell><Badge variant={reg.jenis === 'umum' ? 'secondary' : 'outline'}>{reg.jenis === 'umum' ? 'Umum' : 'Didik'}</Badge></TableCell>
                      <TableCell>
                        <Badge variant={paymentBadgeVariant(reg.payment_status)}>{paymentLabel(reg.payment_status)}</Badge>
                        <div className="text-xs text-muted-foreground">{Number(reg.fee_amount) > 0 ? `Rp ${Number(reg.fee_amount).toLocaleString('id-ID')}` : 'Gratis'}</div>
                      </TableCell>
                      <TableCell>
                        {reg.payment_proof_url ? (
                          <a href={reg.payment_proof_url} target="_blank" rel="noreferrer" className="text-xs text-primary underline">Lihat bukti</a>
                        ) : <span className="text-xs text-muted-foreground">—</span>}
                      </TableCell>
                      <TableCell>
                        {confirmed && reg.username ? (
                          <CredentialCopy name={reg.nama} username={reg.username}
                            secret={reg.pin_plain ?? reg.password_plain}
                            label={reg.pin_plain ? 'PIN' : 'Password'}
                            url={firstSessionUrl(tryout)} />
                        ) : <span className="text-xs text-muted-foreground">{reg.payment_status === 'rejected' ? 'Ditolak' : 'Belum dikonfirmasi'}</span>}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          {reg.payment_status === 'pending' && (
                            <>
                              <Button type="button" size="sm" disabled={confirmingId === reg.id}
                                onClick={() => handleConfirmPayment(reg)}>
                                {confirmingId === reg.id ? 'Memproses…' : 'Konfirmasi'}
                              </Button>
                              <Button type="button" size="sm" variant="outline" disabled={rejectingId === reg.id}
                                onClick={() => handleRejectPayment(reg)}>
                                {rejectingId === reg.id ? 'Memproses…' : 'Tolak'}
                              </Button>
                            </>
                          )}
                          {confirmed && <span className="text-xs text-muted-foreground">Akun dibuat</span>}
                          {reg.payment_status === 'rejected' && <span className="text-xs text-muted-foreground">—</span>}
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Pagination {...registrationPagination} />
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-base">Tambah Peserta ke Tryout Ini</CardTitle></CardHeader>
        <CardContent className="pt-6">
          {!addMode && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Button type="button" variant="outline" className="h-auto flex-col items-start p-4 text-left"
                onClick={() => openAdd('siswa')}>
                <span className="font-semibold">A. Peserta Didik</span>
                <span className="text-xs text-muted-foreground">Pilih siswa dari Kelola Siswa</span>
              </Button>
              <Button type="button" variant="outline" className="h-auto flex-col items-start p-4 text-left"
                onClick={() => openAdd('umum')}>
                <span className="font-semibold">B. Peserta Umum</span>
                <span className="text-xs text-muted-foreground">Isi data baru atau pilih siswa/prospektus</span>
              </Button>
            </div>
          )}

          {addMode === 'siswa' && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">Pilih siswa dari data Kelola Siswa untuk dilampirkan ke tryout ini.</p>
              {renderSourcePicker('Siswa')}
              <div className="flex justify-end">
                <Button type="button" variant="ghost" onClick={() => setAddMode(null)}>Selesai</Button>
              </div>
            </div>
          )}

          {addMode === 'umum' && (
            <div className="space-y-4">
              <div className="grid gap-2 sm:grid-cols-3">
                {[
                  { key: 'manual', label: 'Form Manual' },
                  { key: 'siswa', label: 'Dari Siswa' },
                  { key: 'prospektus', label: 'Dari Prospektus' }
                ].map((tab) => (
                  <Button key={tab.key} type="button"
                    variant={umumTab === tab.key ? 'default' : 'outline'} size="sm"
                    role="tab" aria-selected={umumTab === tab.key}
                    onClick={() => { setUmumTab(tab.key); setSourceSearch(''); setSourceJenjangFilter(''); }}>
                    {tab.label}
                  </Button>
                ))}
              </div>
              {umumTab === 'manual' && (
                <>
                  <form className="grid gap-4 sm:grid-cols-2" onSubmit={handleCreateUmum}>
                    <div className="space-y-1.5">
                      <Label>Nama</Label>
                      <Input value={umumForm.nama} maxLength={128}
                        onChange={(event) => setUmumForm({ ...umumForm, nama: event.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Sekolah</Label>
                      <Input value={umumForm.sekolah} maxLength={255}
                        onChange={(event) => setUmumForm({ ...umumForm, sekolah: event.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Jenjang</Label>
                      <SelectNative required value={umumForm.jenjang_id}
                        onChange={(event) => setUmumForm({ ...umumForm, jenjang_id: event.target.value })}>
                        <option value="">Pilih jenjang</option>
                        {jenjangs.map((jenjang) => (
                          <option key={jenjang.id} value={jenjang.id}>{jenjang.kode}</option>
                        ))}
                      </SelectNative>
                    </div>
                    <div className="space-y-1.5">
                      <Label>Nomor WA Orang Tua</Label>
                      <Input value={umumForm.wa_orang_tua} maxLength={20} placeholder="08xxxxxxxxxx"
                        onChange={(event) => setUmumForm({ ...umumForm, wa_orang_tua: event.target.value })} />
                      <p className="text-xs text-muted-foreground">Username dibuat dari nomor WA ini; PIN acak dibuat otomatis dan wajib diganti saat login pertama.</p>
                    </div>
                    <div className="flex justify-end gap-2 sm:col-span-2">
                      <Button type="button" variant="ghost" onClick={() => setAddMode(null)}>Batal</Button>
                      <Button type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan Peserta'}</Button>
                    </div>
                  </form>
                </>
              )}
              {(umumTab === 'siswa' || umumTab === 'prospektus') && renderSourcePicker(sourceLabel)}
              {(umumTab === 'siswa' || umumTab === 'prospektus') && (
                <div className="flex justify-end">
                  <Button type="button" variant="ghost" onClick={() => setAddMode(null)}>Selesai</Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={Boolean(detail)} onClose={() => setDetail(null)} title="Detail Peserta Umum">
        {detail && (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Nama</span><strong>{detail.nama}</strong></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Kredensial</span><CredentialCopy name={detail.nama} username={detail.username} secret={detail.pin_plain || detail.password_plain} label="PIN/password" url={firstSessionUrl(tryout)} /></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Jenjang</span><span>{jenjangText(detail)}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Jenis</span><span>{participantType(detail)}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Sekolah</span><span>{detail.sekolah || '—'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Kelas</span><span>{detail.jenis === 'umum' ? '—' : detail.kelas || '—'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Program Belajar</span><span>{detail.program_belajar_name || '—'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Email</span><span>{detail.email || '—'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">WA Orang Tua</span><span>{detail.wa_orang_tua || '—'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Submission</span><span>{detail.submission_count ?? 0}</span></div>
          </div>
        )}
      </Dialog>
      {confirmDialog}
    </>
  );
}
