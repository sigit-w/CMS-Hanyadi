import { useState } from 'react';
import {
  generateBimbelPayouts, getBimbelPayoutPayments, getBimbelPayoutReconciliation, getBimbelReportStudentBilling,
  getBimbelReportStudentPayments, getBimbelReportTutorPayouts, payBimbelPayout, setBimbelPayoutStatus
} from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Field, EMPTY_PERIOD, currency, useBimbelData } from '../hooks/useBimbelData.jsx';
import { Pagination } from '@/components/ui/pagination';
import { Dialog } from '@/components/ui/dialog';
import { usePagination } from '../hooks/usePagination.js';

export default function BimbelPayoutManagement() {
  const { payouts, saving, error, setError, notice, run, tutorName, siswaName, programName } = useBimbelData();
  const [period, setPeriod] = useState(EMPTY_PERIOD);
  const { pagedRows, pagination } = usePagination(payouts, 'vobs:page-size:bimbel-payouts');
  const [payoutPayForms, setPayoutPayForms] = useState({});
  const [recon, setRecon] = useState(null);
  const [reports, setReports] = useState(null);
  const [historyPayout, setHistoryPayout] = useState(null);
  const [historyPayments, setHistoryPayments] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  async function showReconciliation(id) {
    try { const d = await getBimbelPayoutReconciliation(id); setRecon(d); }
    catch (e) { /* error surfaced by global handler if available */ }
  }

  async function openHistory(payout) {
    setHistoryPayout(payout);
    setHistoryLoading(true);
    setHistoryPayments([]);
    setError('');
    try {
      const d = await getBimbelPayoutPayments(payout.id);
      setHistoryPayments(d.payments ?? []);
    } catch (e) { setError(e.message); }
    finally { setHistoryLoading(false); }
  }

  async function loadReports() {
    try {
      const [a, b, c] = await Promise.all([getBimbelReportStudentBilling(), getBimbelReportStudentPayments(), getBimbelReportTutorPayouts()]);
      setReports({ studentBilling: a.report ?? [], studentPayments: b.payments ?? [], tutorPayouts: c.report ?? [] });
    } catch { /* keep payout table usable */ }
  }

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-bold tracking-tight">Fee & Payout Pengajar</h1><p className="text-sm text-muted-foreground">Halaman tersendiri untuk fee `flat_monthly` / `per_session`, payout bulanan, rekonsiliasi sesi terlaksana, dan riwayat pembayaran.</p></div>
    {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    {notice && <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
    <Card><CardHeader><CardTitle className="text-base">Generate Payout</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Fee bulanan + <code>flat_monthly</code> | <code>per_session</code> (default flat_monthly). Payout hanya sesi <strong>completed</strong> & tutor tidak absent.
        Sesi cancelled/rescheduled/no-show tidak dihitung. Rekonsiliasi sesi terlaksana + riwayat pembayaran.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Tahun"><Input className="w-24" value={period.year} onChange={(e) => setPeriod({ ...period, year: e.target.value })} /></Field>
        <Field label="Bulan"><Input className="w-20" value={period.month} onChange={(e) => setPeriod({ ...period, month: e.target.value })} /></Field>
        <Button disabled={saving} onClick={() => run(() => generateBimbelPayouts({ year: Number(period.year), month: Number(period.month) }), 'Payout di-generate')}>Generate payout</Button>
      </div>
    </CardContent></Card>

    <Card><CardHeader><CardTitle className="text-base">Daftar Fee & Payout</CardTitle></CardHeader><CardContent className="space-y-4">
      <Table><TableHeader><TableRow><TableHead>#</TableHead><TableHead>Tutor</TableHead><TableHead>Periode</TableHead><TableHead>Mode</TableHead><TableHead>Sesi</TableHead><TableHead>Jumlah</TableHead><TableHead>Dibayar</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{pagedRows.map((p) => {
          const key = `pay${p.id}`;
          return <TableRow key={p.id}>
            <TableCell>{p.id}</TableCell><TableCell>{tutorName(p.tutor_id)}</TableCell><TableCell>{p.period_month}</TableCell>
            <TableCell>{p.fee_mode}</TableCell><TableCell>{p.performed_sessions}</TableCell>
            <TableCell>{currency.format(Number(p.amount))}</TableCell><TableCell>{currency.format(Number(p.paid_total ?? 0))}</TableCell>
            <TableCell><Badge variant="secondary">{p.status}</Badge></TableCell>
            <TableCell className="space-x-1">
              <Button size="sm" variant="outline" onClick={() => showReconciliation(p.id)}>Rekonsiliasi</Button>
              <Button size="sm" variant="outline" onClick={() => openHistory(p)}>Riwayat</Button>
              <Button size="sm" variant="outline" onClick={() => run(() => setBimbelPayoutStatus(p.id, p.status === 'paid' ? 'pending' : 'paid'), 'Status payout diubah')}>{p.status === 'paid' ? 'Pending' : 'Tandai paid'}</Button>
              {p.status !== 'cancelled' && Number(p.remaining ?? p.amount) > 0 && <span className="inline-flex items-center gap-1">
                <Input className="h-8 w-24" placeholder="nominal" value={payoutPayForms[key]?.amount ?? ''} onChange={(e) => setPayoutPayForms({ ...payoutPayForms, [key]: { amount: e.target.value } })} />
                <Button size="sm" variant="outline" disabled={!payoutPayForms[key]?.amount} onClick={() => run(() => payBimbelPayout(p.id, { amount: Number(payoutPayForms[key].amount) }), 'Payout dibayar')}>Bayar</Button>
              </span>}
            </TableCell></TableRow>;
        })}</TableBody></Table>
      <Pagination {...pagination} loading={saving} />
      {recon && <div className="rounded-md border bg-muted/30 p-3 text-sm space-y-1">
        <div className="flex items-center justify-between"><strong>Rekonsiliasi payout #{recon.payout?.id}</strong><Button size="sm" variant="ghost" onClick={() => setRecon(null)}>Tutup</Button></div>
        <div>Sesi terlaksana: {recon.performed_sessions} · excluded: {(recon.excluded_sessions ?? []).length}</div>
        <div>Computed {currency.format(Number(recon.computed_amount ?? 0))} vs stored {currency.format(Number(recon.stored_amount ?? 0))} · <Badge variant={recon.matches ? 'default' : 'destructive'}>{recon.matches ? 'match' : 'mismatch'}</Badge></div>
      </div>}
    </CardContent></Card>

    <Dialog open={Boolean(historyPayout)} onClose={() => setHistoryPayout(null)} title={historyPayout ? `Riwayat Pembayaran Fee #${historyPayout.id}` : 'Riwayat Pembayaran'}>
      {historyPayout && <div className="space-y-3">
        <div className="grid gap-2 text-sm sm:grid-cols-3"><div>Tutor<br /><strong>{tutorName(historyPayout.tutor_id)}</strong></div><div>Jumlah fee<br /><strong>{currency.format(Number(historyPayout.amount))}</strong></div><div>Terbayar<br /><strong>{currency.format(Number(historyPayout.paid_total ?? 0))}</strong></div></div>
        {historyLoading ? <p className="text-sm text-muted-foreground">Memuat riwayat…</p> : historyPayments.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada pembayaran fee tercatat.</p> : (
          <Table><TableHeader><TableRow><TableHead>Tanggal</TableHead><TableHead>Nominal</TableHead><TableHead>Referensi</TableHead></TableRow></TableHeader>
          <TableBody>{historyPayments.map((pay) => <TableRow key={pay.id}>
            <TableCell className="text-xs">{String(pay.paid_at ?? pay.created_at ?? '').slice(0, 10)}</TableCell>
            <TableCell>{currency.format(Number(pay.amount))}</TableCell>
            <TableCell className="text-xs">{pay.reference ?? '—'}</TableCell>
          </TableRow>)}</TableBody></Table>
        )}
        <div className="flex justify-end"><Button type="button" variant="outline" onClick={() => setHistoryPayout(null)}>Tutup</Button></div>
      </div>}
    </Dialog>

    <Card><CardHeader><CardTitle className="text-base">Laporan Admin</CardTitle></CardHeader><CardContent className="space-y-3">
      <Button size="sm" variant="outline" onClick={loadReports}>Muat laporan</Button>
      {reports && <div className="space-y-4 text-xs">
        <div><strong>Tagihan siswa</strong><Table><TableHeader><TableRow><TableHead>Siswa</TableHead><TableHead>Paket</TableHead><TableHead>Tagihan</TableHead><TableHead>Terbayar</TableHead><TableHead>Sisa</TableHead></TableRow></TableHeader>
          <TableBody>{reports.studentBilling.map((r, i) => <TableRow key={i}><TableCell>{siswaName(r.siswa_id)}</TableCell><TableCell>{programName(r.program_id)}</TableCell><TableCell>{currency.format(Number(r.total_billed))}</TableCell><TableCell>{currency.format(Number(r.total_paid))}</TableCell><TableCell>{currency.format(Number(r.total_remaining))}</TableCell></TableRow>)}</TableBody></Table></div>
        <div><strong>Pembayaran siswa</strong> ({reports.studentPayments.length} transaksi)</div>
        <div><strong>Payout pengajar</strong><Table><TableHeader><TableRow><TableHead>Tutor</TableHead><TableHead>Jumlah payout</TableHead><TableHead>Sesi</TableHead><TableHead>Total</TableHead><TableHead>Terbayar</TableHead></TableRow></TableHeader>
          <TableBody>{reports.tutorPayouts.map((r, i) => <TableRow key={i}><TableCell>{tutorName(r.tutor_id)}</TableCell><TableCell>{r.payout_count}</TableCell><TableCell>{r.total_performed_sessions}</TableCell><TableCell>{currency.format(Number(r.total_amount))}</TableCell><TableCell>{currency.format(Number(r.total_paid))}</TableCell></TableRow>)}</TableBody></Table></div>
      </div>}
    </CardContent></Card>
  </div>;
}
