import { useEffect, useState } from 'react';
import { getAuditLogs } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToastedState } from '@/components/ui/toast';

function fmtDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(false);
  const [action, setAction] = useState('');
  const [actor, setActor] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [error, setError] = useToastedState('error');

  async function loadLogs() {
    setLoading(true);
    try {
      const data = await getAuditLogs({
        action: action.trim() || null,
        actor: actor.trim() || null,
        from: from || null,
        to: to || null,
        limit: 200
      });
      setLogs(data.logs ?? []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadLogs(); }, []);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Log Aktivitas</h1>
        <p className="text-sm text-muted-foreground">
          Jejak aksi sensitif: diskon, pembayaran, payout, konfirmasi registrasi, penilaian soal, reset password, dan perubahan hak akses.
        </p>
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 md:grid-cols-2 xl:grid-cols-5">
          <div className="space-y-1.5">
            <Label>Aksi (mengandung)</Label>
            <Input value={action} placeholder="cth: payout.pay" onChange={(event) => setAction(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Aktor (mengandung)</Label>
            <Input value={actor} placeholder="cth: admin" onChange={(event) => setActor(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Dari</Label>
            <Input type="datetime-local" value={from} onChange={(event) => setFrom(event.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>Sampai</Label>
            <Input type="datetime-local" value={to} onChange={(event) => setTo(event.target.value)} />
          </div>
          <div className="flex items-end">
            <Button type="button" onClick={loadLogs} disabled={loading}>
              {loading ? 'Memuat…' : 'Terapkan Filter'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Catatan audit ({logs.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Memuat log aktivitas…</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada catatan pada filter ini.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Aktor</TableHead>
                  <TableHead>Aksi</TableHead>
                  <TableHead>Entitas</TableHead>
                  <TableHead>Detail</TableHead>
                  <TableHead>IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map((log) => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs">{fmtDateTime(log.created_at)}</TableCell>
                    <TableCell>
                      <div className="text-sm font-medium">{log.actor_label || '—'}</div>
                      <Badge variant="outline" className="mt-1">{log.actor_kind}</Badge>
                    </TableCell>
                    <TableCell><span className="font-mono text-xs">{log.action}</span></TableCell>
                    <TableCell className="text-xs">
                      {log.entity_type}{log.entity_id ? `#${log.entity_id}` : ''}
                    </TableCell>
                    <TableCell>
                      <span className="block max-w-[320px] truncate font-mono text-[11px] text-muted-foreground" title={JSON.stringify(log.details ?? {})}>
                        {JSON.stringify(log.details ?? {})}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{log.ip_address || '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
