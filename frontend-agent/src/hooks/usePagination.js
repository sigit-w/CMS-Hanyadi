import { useMemo, useState } from 'react';
import { usePageSize } from '@/components/ui/pagination';

export function usePagination(rows, storageKey) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = usePageSize(storageKey);
  const total = rows.length;
  const safePage = Math.min(page, Math.max(1, Math.ceil(total / pageSize)));
  const pagedRows = useMemo(() => rows.slice((safePage - 1) * pageSize, safePage * pageSize), [rows, safePage, pageSize]);
  const pagination = {
    total, page: safePage, pageSize, onPageChange: setPage,
    onPageSizeChange: (nextSize) => { setPageSize(nextSize); setPage(1); }
  };
  return { pagedRows, pagination, setPage };
}
