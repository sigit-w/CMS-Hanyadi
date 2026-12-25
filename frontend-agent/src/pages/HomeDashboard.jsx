import { useEffect, useState } from 'react';
import { getDashboardSummary } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { useToastedState } from '@/components/ui/toast';

function rupiah(value) {
  const amount = Number(value ?? 0);
  return Number.isFinite(amount) ? `Rp ${amount.toLocaleString('id-ID')}` : '—';
}

function SummaryCard({ title, count, children, href, linkLabel }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="text-3xl font-semibold tracking-tight">{count}</div>
        {children}
        <div className="mt-3">
          <Button variant="outline" size="sm" onClick={() => { window.location.hash = href; }}>
            {linkLabel}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function HomeDashboard({ session }) {
  const [widgets, setWidgets] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useToastedState('error');

  useEffect(() => {
    let active = true;
    setLoading(true);
    getDashboardSummary()
      .then((data) => { if (active) setWidgets(data.widgets ?? {}); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [setError]);

  const user = session?.user ?? {};
  const today = new Date().toLocaleDateString('id-ID', {
    timeZone: 'Asia/Jakarta', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Beranda</h1>
        <p className="text-sm text-muted-foreground">
          Selamat datang, {user.display_name || user.username || 'pengguna'} — {today}.
        </p>
        <div className="mt-2 flex flex-wrap gap-1">
          {(session?.roles ?? []).map((role) => (
            <Badge key={role} variant="secondary">{role}</Badge>
          ))}
        </div>
      </div>

      {error && <Alert variant="destructive">{error}</Alert>}
      {loading && <p className="text-sm text-muted-foreground">Memuat ringkasan…</p>}

      {!loading && widgets && (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {widgets.sessions_today && (
            <SummaryCard
              title="Sesi Bimbel Hari Ini"
              count={widgets.sessions_today.count}
              href="#/bimbel/sesi-dan-jadwal"
              linkLabel="Lihat jadwal"
            >
              <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                {(widgets.sessions_today.sessions ?? []).length
                  ? widgets.sessions_today.sessions.map((row) => (
                    <div key={row.id}>
                      {row.start_time?.slice(0, 5)}–{row.end_time?.slice(0, 5)} · {row.program_name} · {row.tutor_name} · {row.room_name}
                    </div>
                  ))
                  : <div>Tidak ada sesi hari ini.</div>}
              </div>
            </SummaryCard>
          )}

          {widgets.registrations_pending && (
            <SummaryCard
              title="Pendaftaran Menunggu Konfirmasi"
              count={widgets.registrations_pending.count}
              href="#/tryouts"
              linkLabel="Kelola tryout"
            >
              <p className="mt-2 text-xs text-muted-foreground">Pendaftar publik yang belum dikonfirmasi admin pada halaman peserta tryout terkait.</p>
            </SummaryCard>
          )}

          {widgets.need_review && (
            <SummaryCard
              title="Antrean Need Review"
              count={widgets.need_review.count}
              href="#/questions/need-review"
              linkLabel="Tinjau draft"
            >
              <p className="mt-2 text-xs text-muted-foreground">Draft soal (manual CMS dan research agent) yang menunggu persetujuan.</p>
            </SummaryCard>
          )}

          {widgets.grading_pending && (
            <SummaryCard
              title="Penilaian Esai Menunggu"
              count={widgets.grading_pending.count}
              href="#/tryout-gradings"
              linkLabel="Nilai jawaban"
            >
              <p className="mt-2 text-xs text-muted-foreground">Jawaban esai/jawaban singkat yang belum dinilai dan belum masuk skor.</p>
            </SummaryCard>
          )}

          {widgets.invoices_due && (
            <SummaryCard
              title="Tagihan Jatuh Tempo (≤ 7 hari)"
              count={widgets.invoices_due.count}
              href="#/bimbel/tagihan-paket"
              linkLabel="Lihat keuangan"
            >
              <p className="mt-2 text-xs text-muted-foreground">Total sisa tertagih: {rupiah(widgets.invoices_due.remaining_total)}.</p>
            </SummaryCard>
          )}

          {widgets.payouts_unpaid && (
            <SummaryCard
              title="Payout Tutor Belum Dibayar"
              count={widgets.payouts_unpaid.count}
              href="#/bimbel/fee-payout-pengajar"
              linkLabel="Lihat payout"
            >
              <p className="mt-2 text-xs text-muted-foreground">Total payout pending: {rupiah(widgets.payouts_unpaid.amount_total)}.</p>
            </SummaryCard>
          )}

          {!Object.keys(widgets).length && (
            <Card>
              <CardContent className="py-8 text-sm text-muted-foreground">
                Tidak ada ringkasan yang dapat ditampilkan untuk peran Anda. Gunakan menu di samping untuk melanjutkan pekerjaan.
              </CardContent>
            </Card>
          )}
        </div>
      )}
    </div>
  );
}
