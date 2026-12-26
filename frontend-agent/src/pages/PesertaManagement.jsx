import { useEffect, useState } from 'react';
import {
  createParticipant,
  createBimbelEnrollment,
  deleteParticipant,
  getJenjangs,
  getParticipantDetail,
  getProgramsBelajar,
  getSiswa,
  updateParticipant,
  updateParticipantPassword,
  getBillingModel
} from '../api.js';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { Label } from '@/components/ui/label';
import { SelectNative } from '@/components/ui/select-native';
import { Badge } from '@/components/ui/badge';
import { Dialog } from '@/components/ui/dialog';
import { useToastedState } from '@/components/ui/toast';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import CredentialCopy from '@/components/CredentialCopy';
import { Pagination } from '@/components/ui/pagination';
import { usePagination } from '../hooks/usePagination.js';
import { createSiswaBilling, getBimbelEnrollments, getBimbelInvoices, setBimbelEnrollmentDiscount, updateBimbelEnrollment } from '../api.js';

const EMPTY_FORM = { payment_type: 'upfront', tenor: '1', first_amount_override: '', started_at: '', discount_amount: '', discount_note: '',
  nama: '', email: '', kelas: '', sekolah: '',
  program_belajar_session_id: '', jenjang_id: '', wa_orang_tua: '', password: ''
};
const EMPTY_PASSWORD_FORM = { password: '', confirm: '' };
const currency = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 2 });
const WA_PATTERN = /^\+?[0-9][0-9 -]{6,18}$/;
const EMPTY_EDIT_VALUES = {
  nama: '', email: '', kelas: '', sekolah: '', program_belajar_id: '', jenjang_id: '', wa_orang_tua: ''
};

function waDigits(value) {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.length >= 8 && digits.length <= 15 ? digits : '';
}

function defaultParticipantPassword(wa) {
  return waDigits(wa);
}

function programsForJenjang(programs, jenjangId) {
  if (!jenjangId) return programs;
  return programs.filter((program) => String(program.jenjang_id) === String(jenjangId));
}

function sessionRowsForJenjang(programs, jenjangId) {
  return programsForJenjang(programs, jenjangId).flatMap((program) => (
    (program.sessions ?? []).map((session) => ({ program, session }))
  ));
}

function findProgramForSession(programs, jenjangId, sessionId) {
  return sessionRowsForJenjang(programs, jenjangId).find(({ session }) => String(session.id) === String(sessionId))?.program;
}

function nominalFor(paymentType, program, tenor = 1) {
  const total = Number(program?.biaya ?? 0); const count = Math.max(1, Number(tenor) || 1);
  if (paymentType === 'bulanan') return String(Number(program?.monthly_amount ?? 0));
  if (paymentType === 'tenor') return String(Math.floor(total / count));
  return String(total);
}

function monthlyTotalFor(program) {
  const mapels = program?.mapels ?? [];
  if (!mapels.length) return null;
  if (mapels.some((m) => m.monthly_amount === null || m.monthly_amount === undefined)) return null;
  return mapels.reduce((sum, m) => sum + Number(m.monthly_amount ?? 0), 0);
}

function scheduleSummary(session) {
  return (session.schedules ?? []).map((schedule) => (
    `${schedule.day} ${schedule.start_time}–${schedule.end_time}`
  )).join('; ') || '—';
}

function programName(programs, id) {
  return programs.find((program) => String(program.id) === String(id))?.name ?? '—';
}

export default function PesertaManagement({ tab = 'list', onTabChange = () => {} }) {
  const [participants, setParticipants] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [jenjangs, setJenjangs] = useState([]);
  const [billingModel, setBillingModel] = useState('paket');
  const [unpaidStudentIds, setUnpaidStudentIds] = useState(new Set());
  const [invoices, setInvoices] = useState([]);
  const [createBilling, setCreateBilling] = useState(null);
  const [jenjangFilter, setJenjangFilter] = useState('');
  const [nameFilter, setNameFilter] = useState('');
  const [programFilter, setProgramFilter] = useState('');
  const [form, setForm] = useState(EMPTY_FORM);
  const [passwordEdited, setPasswordEdited] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editValues, setEditValues] = useState(EMPTY_EDIT_VALUES);
  const [passwordId, setPasswordId] = useState(null);
  const [passwordForm, setPasswordForm] = useState(EMPTY_PASSWORD_FORM);
  const [detailParticipant, setDetailParticipant] = useState(null);
  const [detailEnrollments, setDetailEnrollments] = useState([]);
  const [enrollDrafts, setEnrollDrafts] = useState({});
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');
  const [saving, setSaving] = useState(false);
  const [confirm, confirmDialog] = useConfirm();
  const editingParticipant = participants.find((participant) => participant.id === editingId);
  const filteredParticipants = participants.filter((participant) => {
    const nameMatch = (participant.nama ?? '').toLowerCase().includes(nameFilter.toLowerCase());
    const programMatch = !programFilter
      || String(participant.program_belajar_id ?? '') === String(programFilter)
      || (participant.program_belajar_name ?? programName(programs, participant.program_belajar_id)).toLowerCase().includes(programName(programs, programFilter).toLowerCase());
    return nameMatch && programMatch;
  });
  const { pagedRows, pagination, setPage } = usePagination(filteredParticipants, 'vobs:page-size:bimbel-siswa');

  async function load() {
    const [participantData, programData, jenjangData, invoiceData, billingData] = await Promise.all([
      getSiswa({ jenjang_id: jenjangFilter || null }),
      getProgramsBelajar(),
      getJenjangs(),
      getBimbelInvoices().catch(() => ({ invoices: [] })),
      getBillingModel()
    ]);
    setParticipants(participantData.siswa ?? []);
    setPrograms(programData.programs ?? []);
    setJenjangs(jenjangData.jenjangs ?? []);
    setBillingModel(billingData.billing_model ?? 'paket');
    setInvoices(invoiceData.invoices ?? []);
    setUnpaidStudentIds(new Set((invoiceData.invoices ?? [])
      .filter((i) => i.status === 'unpaid' || i.status === 'partial').map((i) => String(i.siswa_id))));
  }

  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, [jenjangFilter]);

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

  function validateWa(wa) {
    if (!wa || !WA_PATTERN.test(wa.trim()) || wa.trim().length > 20) {
      setError('Nomor WA orang tua wajib diisi dengan format angka (maksimal 20 karakter)');
      return false;
    }
    return true;
  }

  function openCreateBilling(participant) {
    const ownInvoices = invoicesStateFor(participant.id);
    const upfront = ownInvoices.filter((i) => i.kind === 'upfront_installment');
    const monthly = ownInvoices.filter((i) => i.kind === 'monthly');
    const payment_type = upfront.length ? (upfront.some((i) => Number(i.installment_total ?? 1) === 1) ? 'upfront' : 'tenor') : monthly.length ? 'bulanan' : 'upfront';
    const current = ownInvoices.find((i) => i.status === 'unpaid' || i.status === 'partial');
    const packageName = participant.program_belajar_name ?? programName(programs, participant.program_belajar_id);
    setCreateBilling({
      participant, payment_type, programName: packageName,
      nominal: Number(current?.amount ?? 0), unpaid_count: ownInvoices.filter((i) => i.status === 'unpaid' || i.status === 'partial').length,
      cicilan: current?.installment_no && current?.installment_total ? `${current.installment_no}/${current.installment_total}` : '—'
    });
  }

  function invoicesStateFor(siswaId) { return invoices.filter((i) => Number(i.siswa_id) === Number(siswaId)); }

  async function handleCreate(event) {
    event.preventDefault();
    if (!validateWa(form.wa_orang_tua)) return;
    if (!form.program_belajar_session_id) { setError('Pilih program belajar dan sesi'); return; }
    const paymentType = billingModel === 'bulanan' ? 'bulanan' : form.payment_type;
    if (!paymentType) { setError('Metode pembayaran wajib dipilih'); return; }
    if (billingModel !== 'bulanan' && (form.first_amount_override === '' || Number(form.first_amount_override) < 0)) { setError('Nominal billing wajib diisi'); return; }
    if (paymentType === 'tenor' && (!Number.isInteger(Number(form.tenor)) || Number(form.tenor) < 1)) { setError('Jumlah tenor minimal 1'); return; }
    const discountAmount = Number(form.discount_amount || 0);
    if (!Number.isFinite(discountAmount) || discountAmount < 0) { setError('Diskon harus angka nonnegative'); return; }
    if (discountAmount > 0 && !form.discount_note.trim()) { setError('Alasan diskon wajib diisi'); return; }
    await run(async () => {
      const { payment_type, tenor, first_amount_override, started_at, discount_amount, discount_note, ...participant } = form;
      const created = await createParticipant(participant);
      await createBimbelEnrollment({
        siswa_id: created.participant.id,
        program_id: created.participant.program_belajar_id,
        payment_type: paymentType,
        ...(paymentType === 'tenor' ? { tenor: Number(tenor) } : {}),
        ...(billingModel === 'bulanan' ? {} : { first_amount_override: Number(first_amount_override) }),
        ...(discountAmount > 0 ? { discount_amount: discountAmount, discount_note: discount_note.trim() } : {}),
        ...(started_at ? { started_at } : {})
      });
      setForm({ ...EMPTY_FORM });
      setPasswordEdited(false);
    }, `Siswa ${form.nama} berhasil ditambahkan`);
  }

  async function handleUpdate(participant) {
    if (!validateWa(editValues.wa_orang_tua)) return;
    await run(async () => {
      await updateParticipant(participant.id, editValues);
      setEditingId(null);
      setPasswordId(null);
      setPasswordForm(EMPTY_PASSWORD_FORM);
    }, `Data ${editValues.nama} diperbarui`);
  }

  async function openDetail(participant) {
    setError('');
    try {
      const data = await getParticipantDetail(participant.id);
      setDetailParticipant(data.participant);
      const enr = await getBimbelEnrollments({ siswa_id: participant.id });
      setDetailEnrollments(enr.enrollments ?? []);
      setEnrollDrafts({});
    } catch (err) {
      setError(err.message);
    }
  }

  async function reloadDetailEnrollments(siswaId) {
    const enr = await getBimbelEnrollments({ siswa_id: siswaId });
    setDetailEnrollments(enr.enrollments ?? []);
  }

  async function handleEnrollmentStatus(enrollment, status) {
    await run(async () => {
      await updateBimbelEnrollment(enrollment.id, { status });
      await reloadDetailEnrollments(enrollment.siswa_id);
    }, 'Status enrollment diperbarui');
  }

  async function handleEnrollmentDiscount(enrollment) {
    const draft = enrollDrafts[enrollment.id] ?? {};
    const amount = Number(draft.amount ?? enrollment.discount_amount ?? 0);
    if (!Number.isFinite(amount) || amount < 0) { setError('Diskon harus angka tidak negatif'); return; }
    const note = amount > 0 ? String(draft.note ?? enrollment.discount_note ?? '').trim() : '';
    if (amount > 0 && !note) { setError('Alasan diskon enrollment wajib diisi'); return; }
    await run(async () => {
      await setBimbelEnrollmentDiscount(enrollment.id, { discount_amount: amount, discount_note: note });
      await reloadDetailEnrollments(enrollment.siswa_id);
    }, 'Diskon enrollment diperbarui');
  }

  async function handleDelete(participant) {
    const approved = await confirm({
      title: 'Nonaktifkan siswa',
      description: `Nonaktifkan siswa "${participant.nama}"? Sesi login akan dicabut.`,
      confirmLabel: 'Nonaktifkan',
      destructive: true
    });
    if (!approved) return;
    await run(() => deleteParticipant(participant.id), `Siswa ${participant.nama} dinonaktifkan`);
    setPasswordId((current) => (current === participant.id ? null : current));
  }

  async function handlePasswordChange(participant) {
    if (!passwordForm.password || !passwordForm.confirm) {
      setError('Password baru dan konfirmasi wajib diisi');
      return;
    }
    if (passwordForm.password.length < 6) {
      setError('Password minimal 6 karakter');
      return;
    }
    if (passwordForm.password !== passwordForm.confirm) {
      setError('Konfirmasi password tidak cocok');
      return;
    }
    await run(async () => {
      await updateParticipantPassword(participant.id, passwordForm.password, passwordForm.confirm);
      setPasswordId(null);
      setPasswordForm(EMPTY_PASSWORD_FORM);
    }, `Password ${participant.nama} diperbarui. Sesi lama dicabut.`);
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Kelola Siswa</h1>
        <p className="text-sm text-muted-foreground">
          Buat, ubah, dan nonaktifkan siswa tryout lengkap dengan jenjang, username, program belajar, kelas, sekolah, dan nomor WA orang tua. Siswa login memakai username dan password yang dibuat di sini; email lama tetap diterima.
        </p>
      </div>
      <div className="flex gap-2 border-b" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'create'} className={`px-4 py-2 text-sm font-medium ${tab === 'create' ? 'border-b-2 border-primary' : 'text-muted-foreground'}`} onClick={() => onTabChange('create')}>Create</button>
        <button type="button" role="tab" aria-selected={tab === 'list'} className={`px-4 py-2 text-sm font-medium ${tab === 'list' ? 'border-b-2 border-primary' : 'text-muted-foreground'}`} onClick={() => onTabChange('list')}>Data</button>
      </div>
      {tab === 'create' && (
      <Card>
        <CardHeader>
          <CardTitle>Tambah Siswa</CardTitle>
          <CardDescription>
            Password awal dibuat acak bila dikosongkan dan wajib diganti saat login pertama. Password isian admin juga wajib diganti saat login pertama (min. 6 karakter).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleCreate}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="siswa-nama">Nama Siswa</Label>
                <Input id="siswa-nama" required maxLength={128} value={form.nama}
                  placeholder="Nama lengkap siswa"
                  onChange={(e) => setForm({ ...form, nama: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="siswa-jenjang">Jenjang</Label>
                <SelectNative id="siswa-jenjang" required value={form.jenjang_id}
                  onChange={(e) => setForm({ ...form, jenjang_id: e.target.value, program_belajar_session_id: '' })}>
                  <option value="">Pilih jenjang</option>
                  {jenjangs.map((jenjang) => (
                    <option key={jenjang.id} value={jenjang.id}>{jenjang.kode}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-2">
                <Label htmlFor="siswa-kelas">Kelas</Label>
                <Input id="siswa-kelas" required type="number" min={1} max={100} value={form.kelas}
                  placeholder="Contoh: 12"
                  onChange={(e) => setForm({ ...form, kelas: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="siswa-sekolah">Sekolah</Label>
                <Input id="siswa-sekolah" required maxLength={255} value={form.sekolah}
                  placeholder="Nama sekolah"
                  onChange={(e) => setForm({ ...form, sekolah: e.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="siswa-wa">No. WA Orang Tua</Label>
                <Input id="siswa-wa" required type="tel" maxLength={20} pattern={WA_PATTERN.source}
                  value={form.wa_orang_tua} placeholder="Contoh: 081234567890"
                  onChange={(e) => {
                    const wa_orang_tua = e.target.value;
                    setForm((current) => ({
                      ...current,
                      wa_orang_tua,
                      password: passwordEdited ? current.password : defaultParticipantPassword(wa_orang_tua)
                    }));
                  }} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="siswa-email">Email Siswa</Label>
                <Input id="siswa-email" required type="email" value={form.email}
                  placeholder="siswa@contoh.id"
                  onChange={(e) => setForm({ ...form, email: e.target.value.toLowerCase() })} />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="siswa-password">Password (optional)</Label>
                <PasswordInput id="siswa-password" minLength={6}
                  autoComplete="new-password" value={form.password}
                  onChange={(e) => {
                    setPasswordEdited(true);
                    setForm({ ...form, password: e.target.value });
                  }} />
                <p className="text-xs text-muted-foreground">
                  Default: angka WA orang tua — bisa diganti.
                </p>
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="siswa-program">Program Belajar</Label>
                {form.jenjang_id ? (
                  <div id="siswa-program" className="overflow-x-auto rounded-md border">
                    <table className="w-full text-sm">
                      <thead><tr className="border-b text-left">
                        <th className="p-2"><span className="sr-only">Pilih</span></th>
                        <th className="p-2">Program Belajar</th><th className="p-2">Sesi</th>
                        <th className="p-2">Jadwal</th><th className="p-2">Biaya</th>
                      </tr></thead>
                      <tbody>
                        {sessionRowsForJenjang(programs, form.jenjang_id).map(({ program, session }) => {
                          const checked = String(form.program_belajar_session_id) === String(session.id);
                          return <tr key={session.id} className="border-b last:border-b-0">
                            <td className="p-2"><input type="checkbox" aria-label={`${program.name} ${session.name}`}
                              checked={checked} onChange={(e) => setForm((current) => {
                                const program_belajar_session_id = e.target.checked ? session.id : '';
                                if (billingModel === 'bulanan') {
                                  return {
                                    ...current, program_belajar_session_id,
                                    payment_type: 'bulanan', tenor: '1',
                                    first_amount_override: e.target.checked ? String(monthlyTotalFor(program) ?? '') : current.first_amount_override
                                  };
                                }
                                return {
                                  ...current, program_belajar_session_id,
                                  first_amount_override: e.target.checked
                                    ? nominalFor(current.payment_type, program, current.tenor || program.upfront_installments || 1) : current.first_amount_override,
                                  tenor: current.tenor || String(program.upfront_installments ?? 1)
                                };
                              })} /></td>
                            <td className="p-2 font-medium">{program.name}</td><td className="p-2">{session.name}</td>
                            <td className="p-2 min-w-72">{scheduleSummary(session)}</td>
                            <td className="p-2 whitespace-nowrap">
                              {billingModel === 'bulanan'
                                ? (monthlyTotalFor(program) === null
                                  ? <span className="text-amber-700">Tarif mapel belum lengkap</span>
                                  : <span>{currency.format(monthlyTotalFor(program))} / bulan</span>)
                                : currency.format(Number(program.biaya ?? 0))}
                            </td>
                          </tr>;
                        })}
                      </tbody>
                    </table>
                    {sessionRowsForJenjang(programs, form.jenjang_id).length === 0 ? (
                      <p className="p-3 text-sm text-muted-foreground">Belum ada program belajar untuk jenjang ini.</p>
                    ) : null}
                  </div>
                ) : <p className="rounded-md border p-3 text-sm text-muted-foreground">Pilih jenjang terlebih dahulu.</p>}
              </div>
              {form.program_belajar_session_id ? (
                <>
                  {billingModel === 'bulanan' ? (
                    <div className="space-y-2">
                      <Label>Metode Pembayaran</Label>
                      <p className="rounded-md border bg-muted/30 px-3 py-2 text-sm">Bulanan — tagihan = jumlah tarif mapel paket</p>
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="siswa-payment">Metode Pembayaran</Label>
                        <SelectNative id="siswa-payment" required value={form.payment_type}
                          onChange={(e) => {
                            const payment_type = e.target.value;
                            setForm((current) => {
                              const program = findProgramForSession(programs, current.jenjang_id, current.program_belajar_session_id);
                              const tenor = current.tenor || String(program?.upfront_installments ?? 1);
                              return { ...current, payment_type, tenor, first_amount_override: nominalFor(payment_type, program, tenor) };
                            });
                          }}>
                          <option value="upfront">Full upfront</option>
                          <option value="tenor">Tenor</option>
                        </SelectNative>
                      </div>
                      {form.payment_type === 'tenor' ? (
                        <div className="space-y-2">
                          <Label htmlFor="siswa-tenor">Jumlah Tenor (bulan)</Label>
                          <Input id="siswa-tenor" type="number" min="1" max="360" value={form.tenor}
                            onChange={(e) => {
                              const tenor = e.target.value.replace(/\D/g, '');
                              setForm((current) => {
                                const program = findProgramForSession(programs, current.jenjang_id, current.program_belajar_session_id);
                                return { ...current, tenor, first_amount_override: nominalFor('tenor', program, tenor || 1) };
                              });
                            }} />
                        </div>
                      ) : null}
                      <div className="space-y-2">
                        <Label htmlFor="siswa-first-amount">Nominal Billing (Rupiah)</Label>
                        <Input id="siswa-first-amount" type="number" min="0" step="1" required value={form.first_amount_override}
                          onChange={(e) => setForm({ ...form, first_amount_override: e.target.value })} />
                        <p className="text-xs text-muted-foreground">Diisi otomatis dari paket; admin kantor boleh mengubah.</p>
                      </div>
                    </>
                  )}
                  <div className="space-y-2">
                    <Label htmlFor="siswa-discount">Diskon (Rupiah)</Label>
                    <Input id="siswa-discount" type="number" min="0" step="1" value={form.discount_amount}
                      placeholder="0" onChange={(e) => setForm({ ...form, discount_amount: e.target.value })} />
                    <p className="text-xs text-muted-foreground">Diskon terpisah dari nominal; disalin ke setiap tagihan baru.</p>
                  </div>
                  {Number(form.discount_amount || 0) > 0 ? (
                    <div className="space-y-2">
                      <Label htmlFor="siswa-discount-note">Alasan Diskon</Label>
                      <Input id="siswa-discount-note" maxLength={255} value={form.discount_note}
                        placeholder="Contoh: siswa berprestasi" onChange={(e) => setForm({ ...form, discount_note: e.target.value })} />
                    </div>
                  ) : null}
                  <div className="space-y-2">
                    <Label htmlFor="siswa-start">Tanggal Mulai / Jatuh Tempo</Label>
                    <Input id="siswa-start" type="date" value={form.started_at}
                      onChange={(e) => setForm({ ...form, started_at: e.target.value })} />
                  </div>
                </>
              ) : null}
            </div>
            <Button type="submit" disabled={saving}>Tambah Siswa</Button>
          </form>
        </CardContent>
      </Card>
      )}

      {tab === 'list' && (
      <Card>
        <CardHeader>
          <CardTitle>Daftar Siswa</CardTitle>
          <CardDescription>
            {filteredParticipants.length} siswa terdaftar. Gunakan Ubah untuk data atau Password untuk mereset kunci login.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <Label htmlFor="siswa-filter-nama">Filter nama</Label>
            <Input id="siswa-filter-nama" className="max-w-xs" placeholder="Nama siswa" value={nameFilter} onChange={(e) => { setNameFilter(e.target.value); setPage(1); }} />
            <Label htmlFor="siswa-filter-jenjang">Jenjang</Label>
            <SelectNative id="siswa-filter-jenjang" className="max-w-xs" value={jenjangFilter}
              onChange={(e) => { setJenjangFilter(e.target.value); setProgramFilter(''); setPage(1); }}>
              <option value="">Semua jenjang</option>
              {jenjangs.map((jenjang) => (
                <option key={jenjang.id} value={jenjang.id}>{jenjang.kode}</option>
              ))}
            </SelectNative>
            <Label htmlFor="siswa-filter-program">Filter program</Label>
            <SelectNative id="siswa-filter-program" className="max-w-xs" value={programFilter} onChange={(e) => { setProgramFilter(e.target.value); setPage(1); }}>
              <option value="">Semua program</option>
              {programsForJenjang(programs, jenjangFilter).map((program) => (
                <option key={program.id} value={program.id}>{program.name}</option>
              ))}
            </SelectNative>
            <Badge variant="secondary">{filteredParticipants.length} data</Badge>
          </div>
          {filteredParticipants.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada siswa.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Tgl Pendaftaran</TableHead>
                  <TableHead>Nama Siswa</TableHead>
                  <TableHead>Username / Password</TableHead>
                  <TableHead>Jenjang</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Program Belajar</TableHead>
                  <TableHead>WA Orang Tua</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Sekolah</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {pagedRows.map((participant) => (
                  <TableRow key={participant.id}>
                    <TableCell>{String(participant.created_at ?? participant.registered_at ?? '').slice(0, 10) || '-'}</TableCell>
                    <TableCell>{participant.nama}</TableCell>
                    <TableCell>
                      <CredentialCopy name={participant.nama} username={participant.username} secret={participant.password_plain || participant.pin_plain} label="Password" />
                    </TableCell>
                    <TableCell>
                      {participant.jenjang_kode
                        ? `${participant.jenjang_kode} — ${participant.jenjang_nama || ''}`.trim()
                        : '-'}
                    </TableCell>
                    <TableCell>{participant.email}</TableCell>
                    <TableCell>
                      {participant.program_belajar_name ?? programName(programs, participant.program_belajar_id)}
                    </TableCell>
                    <TableCell>{participant.wa_orang_tua || '—'}</TableCell>
                    <TableCell>{participant.kelas || '—'}</TableCell>
                    <TableCell>{participant.sekolah || '—'}</TableCell>
                    <TableCell>
                      <Badge variant={participant.is_active ? 'default' : 'secondary'}>
                        {participant.is_active ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </TableCell>
                    <TableCell className="w-72">
                      <div className="flex flex-wrap gap-2">
                        {passwordId === participant.id ? (
                          <div className="w-full space-y-2">
                            <PasswordInput minLength={6} autoComplete="new-password"
                              placeholder="Password baru (min. 6 karakter)"
                              value={passwordForm.password}
                              onChange={(e) => setPasswordForm({ ...passwordForm, password: e.target.value })} />
                            <PasswordInput minLength={6} autoComplete="new-password"
                              placeholder="Konfirmasi password"
                              value={passwordForm.confirm}
                              onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })} />
                            <div className="flex gap-2">
                              <Button type="button" size="sm" disabled={saving}
                                onClick={() => handlePasswordChange(participant)}>Simpan Password</Button>
                              <Button type="button" size="sm" variant="outline"
                                onClick={() => {
                                  setPasswordId(null);
                                  setPasswordForm(EMPTY_PASSWORD_FORM);
                                }}>Batal</Button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <Button type="button" size="sm" variant="outline"
                              onClick={() => openDetail(participant)}>Detail</Button>
                            {unpaidStudentIds.has(String(participant.id)) && (
                              <Button type="button" size="sm" variant="outline" disabled={saving}
                                onClick={() => openCreateBilling(participant)}>Create Billing</Button>
                            )}
                            <Button type="button" size="sm" variant="outline"
                              onClick={() => {
                                setEditingId(participant.id);
                                setPasswordId(null);
                                setPasswordForm(EMPTY_PASSWORD_FORM);
                                setEditValues({
                                  nama: participant.nama,
                                  email: participant.email,
                                  kelas: participant.kelas || '',
                                  sekolah: participant.sekolah || '',
                                  program_belajar_id: participant.program_belajar_id ?? '',
                                  jenjang_id: participant.jenjang_id ?? '',
                                  wa_orang_tua: participant.wa_orang_tua || ''
                                });
                              }}>Ubah</Button>
                            <Button type="button" size="sm" variant="outline"
                              disabled={!participant.is_active || saving}
                              onClick={() => {
                                setEditingId(null);
                                setPasswordId(participant.id);
                                setPasswordForm(EMPTY_PASSWORD_FORM);
                              }}>Password</Button>
                            <Button type="button" size="sm" variant="destructive"
                              onClick={() => handleDelete(participant)}>Hapus</Button>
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
      )}

      <Dialog open={Boolean(editingParticipant)} onClose={() => setEditingId(null)}
        title={`Ubah Siswa ${editingParticipant?.nama ?? ''}`}>
        {editingParticipant && (
          <form className="space-y-4" onSubmit={(event) => {
            event.preventDefault();
            handleUpdate(editingParticipant);
          }}>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="edit-siswa-nama">Nama</Label>
                <Input id="edit-siswa-nama" maxLength={128} value={editValues.nama}
                  onChange={(e) => setEditValues({ ...editValues, nama: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-siswa-email">Email / Username</Label>
                <Input id="edit-siswa-email" type="email" value={editValues.email}
                  onChange={(e) => setEditValues({ ...editValues, email: e.target.value.toLowerCase() })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-siswa-jenjang">Jenjang</Label>
                <SelectNative id="edit-siswa-jenjang" value={editValues.jenjang_id}
                  onChange={(e) => setEditValues({ ...editValues, jenjang_id: e.target.value })}>
                  <option value="">Tanpa jenjang</option>
                  {jenjangs.map((jenjang) => (
                    <option key={jenjang.id} value={jenjang.id}>{jenjang.kode}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-siswa-program">Program Belajar</Label>
                <SelectNative id="edit-siswa-program" value={editValues.program_belajar_id}
                  onChange={(e) => setEditValues({ ...editValues, program_belajar_id: e.target.value })}>
                  <option value="">Tanpa program</option>
                  {programs.map((program) => (
                    <option key={program.id} value={program.id}>{program.name} — Kelas {program.kelas}</option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-siswa-wa">No. WA Orang Tua</Label>
                <Input id="edit-siswa-wa" type="tel" maxLength={20} placeholder="081234567890"
                  value={editValues.wa_orang_tua}
                  onChange={(e) => setEditValues({ ...editValues, wa_orang_tua: e.target.value })} />
                <p className="text-xs text-muted-foreground">Password default akan mengikuti nomor ini.</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-siswa-kelas">Kelas</Label>
                <Input id="edit-siswa-kelas" type="number" min={1} max={100} value={editValues.kelas}
                  onChange={(e) => setEditValues({ ...editValues, kelas: e.target.value })} />
              </div>
              <div className="space-y-1.5 md:col-span-2">
                <Label htmlFor="edit-siswa-sekolah">Sekolah</Label>
                <Input id="edit-siswa-sekolah" maxLength={255} value={editValues.sekolah}
                  onChange={(e) => setEditValues({ ...editValues, sekolah: e.target.value })} />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setEditingId(null)}>Batal</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Menyimpan…' : 'Simpan Perubahan'}</Button>
            </div>
          </form>
        )}
      </Dialog>
      <Dialog open={Boolean(detailParticipant)} onClose={() => setDetailParticipant(null)} title="Detail Siswa">
        {detailParticipant && (
          <div className="space-y-2 text-sm">
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Nama</span><strong>{detailParticipant.nama}</strong></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Username / Password</span><CredentialCopy name={detailParticipant.nama} username={detailParticipant.username} secret={detailParticipant.password_plain || detailParticipant.pin_plain} label="Password" /></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Jenjang</span><span>{detailParticipant.jenjang_kode ? `${detailParticipant.jenjang_kode} — ${detailParticipant.jenjang_nama || ''}`.trim() : '-'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Email</span><span>{detailParticipant.email || '—'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Kelas</span><span>{detailParticipant.kelas || '—'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Sekolah</span><span>{detailParticipant.sekolah || '—'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">Program Belajar</span><span>{detailParticipant.program_belajar_name || '—'}</span></div>
            <div className="flex justify-between gap-4"><span className="text-muted-foreground">WA Orang Tua</span><span>{detailParticipant.wa_orang_tua || '—'}</span></div>
            <div className="border-t pt-3 space-y-2">
              <div className="font-medium">Enrollment Program</div>
              {detailEnrollments.length === 0 && <p className="text-muted-foreground">Belum ada enrollment.</p>}
              {detailEnrollments.map((enr) => (
                <div key={enr.id} className="rounded-md border p-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>{programName(programs, enr.program_id)} · sejak {enr.started_at ? String(enr.started_at).slice(0, 10) : '—'}</span>
                    <SelectNative className="h-8 w-36" value={enr.status} onChange={(e) => handleEnrollmentStatus(enr, e.target.value)}>
                      {['active', 'paused', 'cancelled', 'completed'].map((st) => <option key={st} value={st}>{st}</option>)}
                    </SelectNative>
                  </div>
                  <div className="text-xs text-muted-foreground">Diskon saat ini: {Number(enr.discount_amount ?? 0) > 0 ? `${currency.format(Number(enr.discount_amount))}${enr.discount_note ? ` — ${enr.discount_note}` : ''}` : '—'}</div>
                  <div className="flex flex-wrap items-end gap-2">
                    <Input className="h-8 w-28" type="number" min="0" step="1" placeholder="Diskon Rp" value={enrollDrafts[enr.id]?.amount ?? ''}
                      onChange={(e) => setEnrollDrafts((d) => ({ ...d, [enr.id]: { ...d[enr.id], amount: e.target.value } }))} />
                    <Input className="h-8 w-44" placeholder="Alasan diskon" maxLength={255} value={enrollDrafts[enr.id]?.note ?? ''}
                      onChange={(e) => setEnrollDrafts((d) => ({ ...d, [enr.id]: { ...d[enr.id], note: e.target.value } }))} />
                    <Button size="sm" variant="outline" disabled={saving} onClick={() => handleEnrollmentDiscount(enr)}>Simpan Diskon</Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Dialog>
      <Dialog open={Boolean(createBilling)} onClose={() => setCreateBilling(null)} title="Create Billing">
        {createBilling && <div className="space-y-4">
          <div className="grid gap-2 text-sm sm:grid-cols-2">
            <div>Nama Siswa<br /><strong>{createBilling.participant.nama}</strong></div>
            <div>Program Belajar<br /><strong>{createBilling.programName}</strong></div>
            <div>Metode Pembayaran<br /><strong>{{ upfront: 'Full upfront', bulanan: 'Bulanan', tenor: 'Tenor' }[createBilling.payment_type]}</strong></div>
            <div>Nominal Billing<br /><strong>Rp {Number(createBilling.nominal ?? 0).toLocaleString('id-ID')}</strong></div>
            <div>Cicilan<br /><strong>{createBilling.cicilan}</strong></div>
            <div>Billing unpaid<br /><strong>{createBilling.unpaid_count}</strong></div>
          </div>
          <p className="text-xs text-muted-foreground">Sistem akan membuat billing berikutnya jika tersedia; billing lama tidak dihapus. Data mengikuti paket siswa.</p>
          <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setCreateBilling(null)}>Cancel</Button><Button type="button" disabled={saving} onClick={async () => { const id = createBilling.participant.id; setCreateBilling(null); await run(() => createSiswaBilling(id), 'Billing dibuat'); }}>OK</Button></div>
        </div>}
      </Dialog>
      {confirmDialog}
    </div>
  );
}
