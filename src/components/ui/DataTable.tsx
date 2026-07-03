'use client';

import { useState, useMemo } from 'react';
import type { ColConfig } from '@/types';

interface DataTableProps {
  columns: ColConfig[];
  data: Record<string, unknown>[];
  onRowClick?: (row: Record<string, unknown>) => void;
  selectedRow?: Record<string, unknown> | null;
  emptyMessage?: string;
}

type SortConfig = {
  key: string;
  direction: 'asc' | 'desc';
} | null;

export function DataTable({
  columns,
  data,
  onRowClick,
  selectedRow,
  emptyMessage = 'Nenhum dado encontrado.',
}: DataTableProps) {
  const [sort, setSort] = useState<SortConfig>(null);

  const handleSort = (key: string) => {
    setSort((prev) => {
      if (prev?.key === key) {
        return prev.direction === 'asc' ? { key, direction: 'desc' } : null;
      }
      return { key, direction: 'asc' };
    });
  };

  const sortedData = useMemo(() => {
    if (!sort) return data;
    return [...data].sort((a, b) => {
      const aVal = a[sort.key];
      const bVal = b[sort.key];
      if (aVal == null && bVal == null) return 0;
      if (aVal == null) return 1;
      if (bVal == null) return -1;

      const numA = typeof aVal === 'string' ? parseFloat(aVal.replace(/[.,]/g, (m) => (m === '.' ? '' : '.'))) : Number(aVal);
      const numB = typeof bVal === 'string' ? parseFloat(bVal.replace(/[.,]/g, (m) => (m === '.' ? '' : '.'))) : Number(bVal);

      if (!isNaN(numA) && !isNaN(numB)) {
        return sort.direction === 'asc' ? numA - numB : numB - numA;
      }

      const strA = String(aVal).toLowerCase();
      const strB = String(bVal).toLowerCase();
      return sort.direction === 'asc' ? strA.localeCompare(strB) : strB.localeCompare(strA);
    });
  }, [data, sort]);

  const formatMoney = (v: unknown): string => {
    const n = typeof v === 'string' ? parseFloat(v.replace(/[.,]/g, (m) => (m === '.' ? '' : '.'))) : Number(v);
    if (isNaN(n)) return String(v ?? '-');
    return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const formatNum = (v: unknown): string => {
    const n = typeof v === 'string' ? parseFloat(v.replace(/[.,]/g, (m) => (m === '.' ? '' : '.'))) : Number(v);
    if (isNaN(n)) return String(v ?? '-');
    return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
  };

  if (data.length === 0) {
    return (
      <div className="text-center py-12 text-muted">
        <svg className="mx-auto h-12 w-12 mb-4 text-muted-light" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4" />
        </svg>
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-surface-hover border-b border-border">
            {columns.map((col) => (
              <th
                key={col.key}
                onClick={() => handleSort(col.key)}
                className="px-4 py-3 text-left font-semibold text-muted cursor-pointer hover:text-foreground select-none whitespace-nowrap"
              >
                <span className="inline-flex items-center gap-1">
                  {col.label}
                  {sort?.key === col.key && (
                    <span className="text-primary">{sort.direction === 'asc' ? '▲' : '▼'}</span>
                  )}
                </span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {sortedData.map((row, i) => {
            const isSelected = selectedRow && JSON.stringify(selectedRow) === JSON.stringify(row);
            return (
              <tr
                key={i}
                onClick={() => onRowClick?.(row)}
                className={`
                  border-b border-border/50 transition-colors
                  ${onRowClick ? 'cursor-pointer hover:bg-surface-hover' : ''}
                  ${isSelected ? 'bg-primary/5' : ''}
                `}
              >
                {columns.map((col) => {
                  const raw = row[col.key];
                  let display: React.ReactNode = raw == null ? '-' : String(raw);

                  if (col.money) display = formatMoney(raw);
                  else if (col.num) display = formatNum(raw);

                  const isNegative = col.highlightNegative && typeof raw === 'number' && raw < 0;
                  const isValorNegative = col.highlightValorNegative && typeof raw === 'number' && raw < 0;

                  return (
                    <td
                      key={col.key}
                      className={`px-4 py-2.5 whitespace-nowrap ${
                        isNegative || isValorNegative ? 'text-danger font-semibold' : ''
                      }`}
                    >
                      {display}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
        {columns.some((c) => !c.noSum) && (
          <tfoot>
            <tr className="bg-surface-hover border-t-2 border-border font-semibold">
              {columns.map((col) => {
                if (col.noSum || (!col.money && !col.num)) {
                  return <td key={col.key} className="px-4 py-2.5" />;
                }
                const sum = sortedData.reduce((acc, row) => {
                  const v = row[col.key];
                  const n = typeof v === 'number' ? v : typeof v === 'string' ? parseFloat(v.replace(/[.,]/g, (m) => (m === '.' ? '' : '.'))) : 0;
                  return acc + (isNaN(n) ? 0 : n);
                }, 0);
                return (
                  <td key={col.key} className="px-4 py-2.5">
                    {col.money ? formatMoney(sum) : formatNum(sum)}
                  </td>
                );
              })}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
