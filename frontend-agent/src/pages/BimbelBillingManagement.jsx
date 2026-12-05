import { useState } from 'react';
import { generateBimbelBilling, generateBimbelUpfront, payBimbelInvoice } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { SelectNative } from '@/components/ui/select-native';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Field, EMPTY_PERIOD, currency, useBimbelData } from '../hooks/useBimbelData.jsx';

export default function BimbelBillingManagement() {
  const [statusFilter, setStatusFilter] = useState('unpaid'); // default unpaid; paid juga bisa ditampilkan
  const { invoices, counts, enrollments, saving, error, notice, run, siswaName, programName } = useBimbelData(statusFilter);
  const [period, setPeriod] = useState(EMPTY_PERIOD);
  const [payForms, setPayForms] = useState({});
  const [nameFilter, setNameFilter] = useState('');

  return <div className="space-y-6">
    <div><h1 className="text-2xl font-bold tracking-tight">Tagihan Paket</h1><p className="text-sm text-muted-foreground">Halaman tersendiri untuk tagihan monthly/upfront, cicilan di awal, pembayaran siswa. Tanpa denda; tanpa pro-rata.</p></div>
    {error && <p className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">{error}</p>}
    {notice && <p className="rounded-md bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700">{notice}</p>}
    <Card><CardHeader><CardTitle className="text-base">Generate Tagihan</CardTitle></CardHeader><CardContent className="space-y-4">
      <p className="text-xs text-muted-foreground">
        Paket <code>monthly</code>: monthly_amount + due day + start (diatur di Kelola Program Belajar); paket <code>upfront</code>: total full / cicilan di awal + tenor.
        Status: unpaid/partial/paid/cancelled + pembayaran.
      </p>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Tahun"><Input className="w-24" value={period.year} onChange={(e) => setPeriod({ ...period, year: e.target.value })} /></Field>
        <Field label="Bulan"><Input className="w-20" value={period.month} onChange={(e) => setPeriod({ ...period, month: e.target.value })} /></Field>
        <Button disabled={saving} onClick={() => run(() => generateBimbelBilling({ year: Number(period.year), month: Number(period.month) }), 'Tagihan bulanan di-generate')}>Generate bulanan</Button>
      </div>
      <div className="flex flex-wrap items-end gap-2">
        <Field label="Enrollment upfront"><SelectNative className="w-56" value={payForms.upfrontEnrollment ?? ''} onChange={(e) => setPayForms({ ...payForms, upfrontEnrollment: e.target.value })}>
          <option value="">Pilih enrollment</option>
          {enrollments.map((e) => <option key={e.id} value={e.id}>{e.id} · {siswaName(e.siswa_id)} · {programName(e.program_id)}</option>)}
        </SelectNative></Field>
        <Field label="Cicilan"><Input className="w-24" type="number" min="1" value={payForms.upfrontInstallments ?? ''} placeholder="tenor" onChange={(e) => setPayForms({ ...payForms, upfrontInstallments: e.target.value })} /></Field>
        <Button disabled={saving || !payForms.upfrontEnrollment} variant="outline" onClick={() => run(() => generateBimbelUpfront(
          Number(payForms.upfrontEnrollment), payForms.upfrontInstallments ? { installments: Number(payForms.upfrontInstallments) } : {}
        ), 'Tagihan upfront/cicilan dibuat')}>Generate upfront</Button>
      </div>
    </CardContent></Card>
    <Card><CardHeader><CardTitle className="text-base">Daftar Tagihan (Unpaid {counts.unpaid} · Paid {counts.paid})</CardTitle></CardHeader><CardContent className="space-y-4">
      <div className="flex items-center gap-2">
        <label className="text-xs text-muted-foreground">Filter status</label>
        <SelectNative className="w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
        </SelectNative>
        <label className="text-xs text-muted-foreground">Filter nama</label>
        <Input className="w-48" placeholder="Nama siswa" value={nameFilter} onChange={(e) => setNameFilter(e.target.value)} />
      </div>
      <Table><TableHeader><TableRow><TableHead>#</TableHead><TableHead>Siswa</TableHead><TableHead>Paket</TableHead><TableHead>Jenis</TableHead><TableHead>Periode/Tempo</TableHead><TableHead>Cicilan</TableHead><TableHead>Jumlah</TableHead><TableHead>Dibayar</TableHead><TableHead>Status</TableHead><TableHead /></TableRow></TableHeader>
        <TableBody>{invoices.filter((i) => siswaName(i.siswa_id).toLowerCase().includes(nameFilter.toLowerCase())).map((i) => {
          const key = `inv${i.id}`;
          return <TableRow key={i.id}>
            <TableCell>{i.id}</TableCell><TableCell>{siswaName(i.siswa_id)}</TableCell><TableCell>{programName(i.program_id)}</TableCell>
            <TableCell>{i.kind}</TableCell><TableCell className="text-xs">{i.period_month ?? ''} {i.due_date ?? ''}</TableCell>
            <TableCell>{i.installment_no ? `${i.installment_no}/${i.installment_total}` : '—'}</TableCell>
            <TableCell>{currency.format(Number(i.amount))}</TableCell><TableCell>{currency.format(Number(i.paid_total ?? 0))}</TableCell>
            <TableCell><Badge variant="secondary">{i.status}</Badge></TableCell>
            <TableCell>
              {i.status !== 'cancelled' && Number(i.remaining ?? i.amount) > 0 && <div className="flex items-center gap-1">
                <Input className="h-8 w-24" placeholder="nominal" value={payForms[key]?.amount ?? ''} onChange={(e) => setPayForms({ ...payForms, [key]: { ...payForms[key], amount: e.target.value } })} />
                <Button size="sm" variant="outline" disabled={!payForms[key]?.amount} onClick={() => run(() => payBimbelInvoice(i.id, {
                  amount: Number(payForms[key].amount), method: payForms[key]?.method || 'cash', reference: payForms[key]?.reference || null
                }), 'Pembayaran dicatat')}>Bayar</Button>
              </div>}
            </TableCell></TableRow>;
        })}</TableBody></Table>
    </CardContent></Card>
  </div>;
}
