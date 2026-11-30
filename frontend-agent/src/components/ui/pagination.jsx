import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';
import { SelectNative } from '@/components/ui/select-native';

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
export const DEFAULT_PAGE_SIZE = 20;

export function usePageSize(storageKey) {
  const [pageSize, setPageSize] = useState(() => {
    try {
      const saved = Number(window.localStorage.getItem(storageKey));
      return PAGE_SIZE_OPTIONS.includes(saved) ? saved : DEFAULT_PAGE_SIZE;
    } catch {
      return DEFAULT_PAGE_SIZE;
    }
  });

  const updatePageSize = (nextSize) => {
    const size = Number(nextSize);
    const value = PAGE_SIZE_OPTIONS.includes(size) ? size : DEFAULT_PAGE_SIZE;
    setPageSize(value);
    try {
      window.localStorage.setItem(storageKey, String(value));
    } catch {
      return;
    }
  };

  return [pageSize, updatePageSize];
}

export function Pagination({ total = 0, page = 1, pageSize = DEFAULT_PAGE_SIZE, onPageChange, onPageSizeChange, loading = false }) {
  const id = useId();
  const totalPages = Math.max(1, Math.ceil(Number(total || 0) / pageSize));
  const currentPage = Math.min(Math.max(Number(page) || 1, 1), totalPages);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4">
      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <label htmlFor={id}>Tampilkan</label>
        <SelectNative
          id={id}
          className="h-8 w-20"
          value={pageSize}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
        >
          {PAGE_SIZE_OPTIONS.map((option) => <option key={option} value={option}>{option}</option>)}
        </SelectNative>
        <span>per halaman · {total} data · Halaman {currentPage} dari {totalPages}</span>
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="outline" size="sm" disabled={loading || currentPage <= 1}
          onClick={() => onPageChange(currentPage - 1)}>Prev</Button>
        <Button type="button" variant="outline" size="sm" disabled={loading || currentPage >= totalPages}
          onClick={() => onPageChange(currentPage + 1)}>Next</Button>
      </div>
    </div>
  );
}
