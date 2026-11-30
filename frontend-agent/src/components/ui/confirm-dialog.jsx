import { useCallback, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';

export function ConfirmDialog({ open, title = 'Konfirmasi', description, confirmLabel = 'Lanjutkan', cancelLabel = 'Batal', destructive = false, onConfirm, onCancel }) {
  return (
    <Dialog open={open} onClose={onCancel} title={title}>
      <div className="space-y-5">
        {description && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{description}</p>}
        <div className="flex justify-end gap-2 border-t pt-4">
          <Button type="button" variant="outline" onClick={onCancel}>{cancelLabel}</Button>
          <Button type="button" variant={destructive ? 'destructive' : 'default'} autoFocus onClick={onConfirm}>{confirmLabel}</Button>
        </div>
      </div>
    </Dialog>
  );
}

export function useConfirm() {
  const [request, setRequest] = useState(null);
  const pending = useRef(null);

  const confirm = useCallback((options) => new Promise((resolve) => {
    const config = typeof options === 'string' ? { description: options } : (options ?? {});
    pending.current = { ...config, resolve };
    setRequest(pending.current);
  }), []);

  const close = useCallback((decision) => {
    const current = pending.current;
    pending.current = null;
    current?.resolve(decision);
    setRequest(null);
  }, []);

  const dialog = (
    <ConfirmDialog
      open={Boolean(request)}
      title={request?.title}
      description={request?.description}
      confirmLabel={request?.confirmLabel}
      cancelLabel={request?.cancelLabel}
      destructive={request?.destructive}
      onConfirm={() => close(true)}
      onCancel={() => close(false)}
    />
  );

  return [confirm, dialog];
}
