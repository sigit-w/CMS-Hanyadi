import { useEffect, useState } from 'react';
import { getNotificationOutbox, processNotificationOutbox } from '../api.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { SelectNative } from '@/components/ui/select-native';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToastedState } from '@/components/ui/toast';

function fmtDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? String(value)
    : date.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

const STATUS_LABELS = {
  queued: 'Mengantre',
  sent: 'Terkirim',
  failed: 'Gagal',
  dry_run: 'Dry-run (provider belum diatur)'
};

export default function NotificationOutbox() {
  const [messages, setMessages] = useState([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [error, setError] = useToastedState('error');
  const [notice, setNotice] = useToastedState('success');

  async function loadMessages() {
    setLoading(true);
    try {
      const data = await getNotificationOutbox({ status: status || null, limit: 100 });
      setMessages(data.messages ?? []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadMessages(); }, [status]);

  async function handleProcess() {
    setProcessing(true);
    try {
      const result = await processNotificationOutbox(50);
      setNotice(result.dryRun
        ? 'Provider WhatsApp belum dikonfigurasi — antrean ditandai dry-run.'
        : `Proses selesai: ${result.sent} terkirim, ${result.failed} gagal dari ${result.processed} pesan.`);
      await loadMessages();
    } catch (err) {
      setError(err.message);
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Antrean WhatsApp</h1>
          <p className="text-sm text-muted-foreground">
            Pesan kredensial tryout dan pengingat tagihan masuk antrean di sini sebelum dikirim oleh provider.
          </p>
        </div>
        <Button type="button" onClick={handleProcess} disabled={processing}>
          {processing ? 'Memproses…' : 'Proses Antrean'}
        </Button>
      </div>

      <Card>
        <CardContent className="flex flex-wrap items-end gap-3 pt-6">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <SelectNative value={status} onChange={(event) => setStatus(event.target.value)}>
              <option value="">Semua status</option>
              <option value="queued">Mengantre</option>
              <option value="sent">Terkirim</option>
              <option value="failed">Gagal</option>
              <option value="dry_run">Dry-run</option>
            </SelectNative>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={loadMessages} disabled={loading}>
            {loading ? 'Memuat…' : 'Muat Ulang'}
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Pesan ({messages.length})</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted-foreground">Memuat antrean…</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-muted-foreground">Belum ada pesan pada filter ini.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Waktu</TableHead>
                  <TableHead>Penerima</TableHead>
                  <TableHead>Template</TableHead>
                  <TableHead>Pesan</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {messages.map((message) => (
                  <TableRow key={message.id}>
                    <TableCell className="whitespace-nowrap text-xs">{fmtDateTime(message.created_at)}</TableCell>
                    <TableCell className="text-xs">{message.recipient_wa}</TableCell>
                    <TableCell className="font-mono text-xs">{message.template_key}</TableCell>
                    <TableCell>
                      <span className="block max-w-[360px] truncate text-xs text-muted-foreground" title={message.message_text}>
                        {message.message_text}
                      </span>
                      {message.provider_response && (
                        <span className="block max-w-[360px] truncate text-[11px] text-muted-foreground" title={message.provider_response}>
                          {message.provider_response}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={message.status === 'sent' ? 'default' : message.status === 'failed' ? 'destructive' : 'outline'}>
                        {STATUS_LABELS[message.status] ?? message.status}
                      </Badge>
                    </TableCell>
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
