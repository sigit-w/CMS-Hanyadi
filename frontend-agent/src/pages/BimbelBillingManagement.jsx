import { useEffect, useMemo, useState } from 'react';
import { downloadBimbelInvoices, generateBimbelBilling, generateBimbelUpfront, getBimbelEnrollments, getBimbelInvoicePayments, getBimbelInvoices, getProgramsBelajar, getSiswa, payBimbelInvoice, setBimbelInvoiceDiscount } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SelectNative } from '@/components/ui/select-native';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog } from '@/components/ui/dialog';
import { Pagination, usePageSize } from '@/components/ui/pagination';
import { currency } from '../hooks/useBimbelData.jsx';

const STATUSES = ['unpaid', 'partial', 'paid', 'cancelled'];
const statusClass = {
  unpaid: 'bg-red-100 text-red-800',
  partial: 'bg-amber-100 text-amber-800',
  paid: 'bg-emerald-100 text-emerald-800',
  cancelled: 'bg-slate-200 text-slate-700'
};

export default function BimbelBillingManagement() {
  const [invoices, setInvoices] = useState([]);
  const [siswa, setSiswa] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [statusFilter, setStatusFilter] = useState('unpaid');
  const [nameFilter, setNameFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePageSize('vobs:page-size:bimbel-billing');
  const [payment, setPayment] = useState(null);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [discountInvoice, setDiscountInvoice] = useState(null);
  const [discountAmount, setDiscountAmount] = useState('');
  const [discountNote, setDiscountNote] = useState('');
  const [downloadOpen, setDownloadOpen] = useState(false);
  const [enrollments, setEnrollments] = useState([]);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [genPeriod, setGenPeriod] = useState(() => { const d = new Date(); return { year: String(d.getFullYear()), month: String(d.getMonth() + 1).padStart(2, '0') }; });
  const [upfrontOpen, setUpfrontOpen] = useState(false);
  const [upfrontForm, setUpfrontForm] = useState({ enrollment_id: '', installments: '' });
  const [historyInvoice, setHistoryInvoice] = useState(null);
  const [historyPayments, setHistoryPayments] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [downloadFilters, setDownloadFilters] = useState({ from: '', to: '', status: 'all' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const studentName = (id) => siswa.find((x) => Number(x.id) === Number(id))?.name
    ?? siswa.find((x) => Number(x.id) === Number(id))?.nama ?? `#${id}`;
  const programName = (id) => programs.find((x) => Number(x.id) === Number(id))?.name ?? `#${id}`;
  const jenjang = (id) => {
    const s = siswa.find((x) => Number(x.id) === Number(id));
    return s?.jenjang_kode ? [s.jenjang_kode, s.jenjang_nama].filter(Boolean).join(' — ') : '—';
  };

  async function load() {
    const [inv, s, p, enr] = await Promise.all([getBimbelInvoices(), getSiswa(), getProgramsBelajar(), getBimbelEnrollments()]);
    setInvoices(inv.invoices ?? []); setSiswa(s.siswa ?? []); setPrograms(p.programs ?? []); setEnrollments(enr.enrollments ?? []);
  }
  useEffect(() => { load().catch((e) => setError(e.message)); }, []);

  async function run(action, message) {
    setSaving(true); setError(''); setNotice('');
    try { await action(); await load(); setNotice(message); }
    catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  const filtered = useMemo(() => invoices.filter((i) => {
    const statusMatch = statusFilter === 'all' || i.status === statusFilter;
    const nameMatch = studentName(i.siswa_id).toLowerCase().includes(nameFilter.toLowerCase());
    return statusMatch && nameMatch;
  }), [invoices, statusFilter, nameFilter, siswa]);
  const safePage = Math.min(page, Math.max(1, Math.ceil(filtered.length / pageSize)));
  const visible = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  function openPayment(invoice) {
    setPayment(invoice); setPaymentAmount(String(Number(invoice.remaining ?? invoice.amount ?? 0))); setError('');
  }

  async function submitPayment(event) {
    event.preventDefault(); if (!payment) return;
    const invoice = payment;
    await run(() => payBimbelInvoice(invoice.id, {
      amount: Number(paymentAmount), method: 'cash', reference: null, paid_at: new Date().toISOString()
    }), 'Pembayaran dicatat'); setPayment(null);
  }

  function openDiscount(invoice) {
    setDiscountInvoice(invoice);
    setDiscountAmount(String(Number(invoice.discount_amount ?? 0)));
    setDiscountNote(invoice.discount_note ?? '');
    setError('');
  }

  async function submitDiscount(event) {
    event.preventDefault(); if (!discountInvoice) return;
    const invoice = discountInvoice;
    const amount = Number(discountAmount || 0);
    if (amount > 0 && !discountNote.trim()) { setError('Alasan diskon wajib diisi'); return; }
    await run(() => setBimbelInvoiceDiscount(invoice.id, {
      discount_amount: amount, discount_note: amount > 0 ? discountNote.trim() : ''
    }), 'Diskon tagihan diperbarui'); setDiscountInvoice(null);
  }

  async function openHistory(invoice) {
    setHistoryInvoice(invoice);
    setHistoryLoading(true);
    setHistoryPayments([]);
    setError('');
    try {
      const d = await getBimbelInvoicePayments(invoice.id);
      setHistoryPayments(d.payments ?? []);
    } catch (e) { setError(e.message); }
    finally { setHistoryLoading(false); }
  }

  async function submitGenerateBulanan(event) {
    event.preventDefault();
    setSaving(true); setError(''); setNotice('');
    try {
      const r = await generateBimbelBilling({ year: Number(genPeriod.year), month: Number(genPeriod.month) });
      await load();
      setNotice(`Generate bulanan selesai: ${r.created ?? 0} tagihan baru dibuat`);
      setGenerateOpen(false);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  async function submitGenerateUpfront(event) {
    event.preventDefault();
    if (!upfrontForm.enrollment_id) return;
    setSaving(true); setError(''); setNotice('');
    try {
      const payload = upfrontForm.installments ? { installments: Number(upfrontForm.installments) } : {};
      const r = await generateBimbelUpfront(upfrontForm.enrollment_id, payload);
      await load();
      setNotice(`Generate upfront selesai: ${r.created ?? 0} tagihan dibuat`);
      setUpfrontOpen(false);
    } catch (e) { setError(e.message); }
    finally { setSaving(false); }
  }

  return <div className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h1 className="text-2xl font-bold tracking-tight">Keuangan</h1><p className="text-sm text-muted-foreground">Billing siswa, pembayaran, cicilan, dan pemasukan per paket.</p></div>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setGenerateOpen(true)}>Generate Bulanan</Button>
        <Button variant="outline" onClick={() => setUpfrontOpen(true)}>Generate Upfront</Button>
        <Button variant="outline" onClick={() => setDownloadOpen(true)}>Download Billing</Button>
      </div>
    </div>
    {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    {notice && <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
    <Card><CardHeader><CardTitle className="text-base">Daftar Billing</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1"><label className="text-xs">Filter status</label><SelectNative className="w-40" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
          <option value="unpaid">Unpaid</option><option value="partial">Partial</option><option value="paid">Paid</option><option value="cancelled">Cancelled</option><option value="all">Semua</option>
        </SelectNative></div>
        <div className="space-y-1"><label className="text-xs">Filter nama</label><Input className="w-52" placeholder="Nama siswa" value={nameFilter} onChange={(e) => { setNameFilter(e.target.value); setPage(1); }} /></div>
      </div>
      <Table><TableHeader><TableRow>
        <TableHead>Nama Siswa</TableHead><TableHead>Jenjang</TableHead><TableHead>Program Belajar / Paket</TableHead><TableHead>Jenis Billing</TableHead><TableHead>Periode</TableHead><TableHead>Cicilan</TableHead><TableHead>Jumlah</TableHead><TableHead>Diskon</TableHead><TableHead>Total</TableHead><TableHead>Dibayar</TableHead><TableHead>Status</TableHead><TableHead>Aksi</TableHead>
      </TableRow></TableHeader><TableBody>{visible.map((i) => <TableRow key={i.id}>
        <TableCell className="font-medium">{studentName(i.siswa_id)}</TableCell><TableCell>{jenjang(i.siswa_id)}</TableCell><TableCell>{programName(i.program_id)}</TableCell><TableCell>{i.kind}</TableCell>
        <TableCell className="text-xs">{i.period_month ?? ''} {i.due_date ?? ''}</TableCell><TableCell>{i.installment_no ? `${i.installment_no}/${i.installment_total}` : '—'}</TableCell>
        <TableCell>{currency.format(Number(i.amount))}</TableCell>
        <TableCell>{Number(i.discount_amount ?? 0) > 0 ? currency.format(Number(i.discount_amount)) : '—'}</TableCell>
        <TableCell>{currency.format(Number(i.total_amount ?? (Number(i.amount) - Number(i.discount_amount ?? 0))))}</TableCell>
        <TableCell>{currency.format(Number(i.paid_total ?? 0))}</TableCell>
        <TableCell><Badge className={statusClass[i.status] ?? ''}>{i.status}</Badge></TableCell>
        <TableCell className="space-x-1 whitespace-nowrap">
          <Button size="sm" variant="outline" onClick={() => openHistory(i)}>Riwayat</Button>
          {i.status !== 'cancelled' && <Button size="sm" variant="outline" onClick={() => openDiscount(i)}>Diskon</Button>}
          {i.status !== 'cancelled' && Number(i.remaining ?? i.amount) > 0 && <Button size="sm" variant="outline" onClick={() => openPayment(i)}>Bayar</Button>}
        </TableCell>
      </TableRow>)}</TableBody></Table>
      {filtered.length === 0 && <p className="text-sm text-muted-foreground">Belum ada billing.</p>}
      <Pagination total={filtered.length} page={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={(n) => { setPageSize(n); setPage(1); }} loading={saving} />
    </CardContent></Card>

    <Dialog open={Boolean(payment)} onClose={() => setPayment(null)} title={payment ? `Catat Pembayaran #${payment.id}` : 'Catat Pembayaran'}>
      {payment && <form className="space-y-4" onSubmit={submitPayment}>
        <div className="grid gap-2 text-sm sm:grid-cols-3"><div>Jumlah<br /><strong>{currency.format(Number(payment.amount))}</strong></div><div>Dibayar<br /><strong>{currency.format(Number(payment.paid_total ?? 0))}</strong></div><div>Sisa<br /><strong>{currency.format(Number(payment.remaining ?? payment.amount))}</strong></div></div>
        <div className="space-y-1"><label className="text-xs font-medium">Nominal billing yang dibayar</label><Input type="number" min="1" max={Number(payment.remaining ?? payment.amount)} step="1" required value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} /></div>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setPayment(null)}>Batal</Button><Button type="submit" disabled={saving || !paymentAmount}>Bayar</Button></div>
      </form>}
    </Dialog>

    <Dialog open={Boolean(discountInvoice)} onClose={() => setDiscountInvoice(null)} title={discountInvoice ? `Diskon Tagihan #${discountInvoice.id}` : 'Diskon Tagihan'}>
      {discountInvoice && <form className="space-y-4" onSubmit={submitDiscount}>
        <div className="grid gap-2 text-sm sm:grid-cols-3"><div>Jumlah<br /><strong>{currency.format(Number(discountInvoice.amount))}</strong></div><div>Diskon saat ini<br /><strong>{currency.format(Number(discountInvoice.discount_amount ?? 0))}</strong></div><div>Total<br /><strong>{currency.format(Number(discountInvoice.total_amount ?? (Number(discountInvoice.amount) - Number(discountInvoice.discount_amount ?? 0))))}</strong></div></div>
        <div className="space-y-1"><label className="text-xs font-medium">Nominal diskon (Rupiah)</label><Input type="number" min="0" max={Number(discountInvoice.amount)} step="1" required value={discountAmount} onChange={(e) => setDiscountAmount(e.target.value)} /></div>
        {Number(discountAmount || 0) > 0 && <div className="space-y-1"><label className="text-xs font-medium">Alasan diskon (wajib)</label><Input maxLength={255} value={discountNote} onChange={(e) => setDiscountNote(e.target.value)} placeholder="Contoh: siswa berprestasi" /></div>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setDiscountInvoice(null)}>Batal</Button><Button type="submit" disabled={saving}>Simpan Diskon</Button></div>
      </form>}
    </Dialog>

    <Dialog open={generateOpen} onClose={() => setGenerateOpen(false)} title="Generate Tagihan Bulanan">
      <form className="space-y-4" onSubmit={submitGenerateBulanan}>
        <p className="text-xs text-muted-foreground">Membuat tagihan bulanan untuk semua enrollment aktif berpola bulanan pada periode terpilih. Periode yang sudah ada dilewati (tidak dobel).</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><label className="text-xs font-medium">Tahun</label><Input type="number" min="2000" max="2100" required value={genPeriod.year} onChange={(e) => setGenPeriod({ ...genPeriod, year: e.target.value })} /></div>
          <div className="space-y-1"><label className="text-xs font-medium">Bulan</label><Input type="number" min="1" max="12" required value={genPeriod.month} onChange={(e) => setGenPeriod({ ...genPeriod, month: e.target.value })} /></div>
        </div>
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setGenerateOpen(false)}>Batal</Button><Button type="submit" disabled={saving}>Generate</Button></div>
      </form>
    </Dialog>

    <Dialog open={upfrontOpen} onClose={() => setUpfrontOpen(false)} title="Generate Tagihan Upfront">
      <form className="space-y-4" onSubmit={submitGenerateUpfront}>
        <p className="text-xs text-muted-foreground">Membuat tagihan upfront/cicilan dari total biaya paket untuk satu enrollment. Bila tagihan upfront sudah pernah dibuat, enrollment dilewati. Kosongkan jumlah cicilan untuk memakai tenor dari paket.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1"><label className="text-xs font-medium">Enrollment</label><SelectNative required value={upfrontForm.enrollment_id} onChange={(e) => setUpfrontForm({ ...upfrontForm, enrollment_id: e.target.value })}>
            <option value="">Pilih enrollment</option>{enrollments.map((en) => <option key={en.id} value={en.id}>#{en.id} — {studentName(en.siswa_id)} · {programName(en.program_id)} ({en.status})</option>)}
          </SelectNative></div>
          <div className="space-y-1"><label className="text-xs font-medium">Jumlah cicilan (opsional)</label><Input type="number" min="1" max="360" value={upfrontForm.installments} onChange={(e) => setUpfrontForm({ ...upfrontForm, installments: e.target.value })} placeholder="Sesuai paket" /></div>
        </div>
        {enrollments.length === 0 && <p className="text-xs text-muted-foreground">Belum ada enrollment. Buat enrollment lewat Kelola Siswa terlebih dahulu.</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setUpfrontOpen(false)}>Batal</Button><Button type="submit" disabled={saving || !upfrontForm.enrollment_id}>Generate</Button></div>
      </form>
    </Dialog>

    <Dialog open={Boolean(historyInvoice)} onClose={() => setHistoryInvoice(null)} title={historyInvoice ? `Riwayat Pembayaran Tagihan #${historyInvoice.id}` : 'Riwayat Pembayaran'}>
      {historyInvoice && <div className="space-y-3">
        <div className="grid gap-2 text-sm sm:grid-cols-3"><div>Siswa<br /><strong>{studentName(historyInvoice.siswa_id)}</strong></div><div>Total tagihan<br /><strong>{currency.format(Number(historyInvoice.total_amount ?? historyInvoice.amount))}</strong></div><div>Terbayar<br /><strong>{currency.format(Number(historyInvoice.paid_total ?? 0))}</strong></div></div>
        {historyLoading ? <p className="text-sm text-muted-foreground">Memuat riwayat…</p> : historyPayments.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada pembayaran tercatat.</p> : (
          <Table><TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Nominal</TableHead><TableHead>Metode</TableHead><TableHead>Referensi</TableHead></TableRow></TableHeader>
          <TableBody>{historyPayments.map((pay) => <TableRow key={pay.id}>
            <TableCell className="text-xs">{String(pay.paid_at ?? pay.created_at ?? '').slice(0, 10)}</TableCell>
            <TableCell>{currency.format(Number(pay.amount))}</TableCell>
            <TableCell>{pay.method ?? '—'}</TableCell>
            <TableCell className="text-xs">{pay.reference ?? '—'}</TableCell>
          </TableRow>)}</TableBody></Table>
        )}
        <div className="flex justify-end"><Button type="button" variant="outline" onClick={() => setHistoryInvoice(null)}>Tutup</Button></div>
      </div>}
    </Dialog>

    <Dialog open={downloadOpen} onClose={() => setDownloadOpen(false)} title="Download Billing">
      <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><div className="space-y-1"><label className="text-xs">Dari tanggal</label><Input type="date" value={downloadFilters.from} onChange={(e) => setDownloadFilters({ ...downloadFilters, from: e.target.value })} /></div><div className="space-y-1"><label className="text-xs">Sampai tanggal</label><Input type="date" value={downloadFilters.to} onChange={(e) => setDownloadFilters({ ...downloadFilters, to: e.target.value })} /></div><div className="space-y-1"><label className="text-xs">Filter status</label><SelectNative value={downloadFilters.status} onChange={(e) => setDownloadFilters({ ...downloadFilters, status: e.target.value })}><option value="all">Semua</option>{STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}</SelectNative></div></div><p className="text-xs text-muted-foreground">Rentang tanggal memakai tanggal jatuh tempo. File XLSX.</p><div className="flex justify-end"><Button disabled={saving} onClick={async () => { setSaving(true); try { await downloadBimbelInvoices(downloadFilters); setDownloadOpen(false); } catch (e) { setError(e.message); } finally { setSaving(false); } }}>Download XLSX</Button></div></div>
    </Dialog>
  </div>;
}
