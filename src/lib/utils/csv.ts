import type { ColConfig } from '@/types';

/**
 * Exporta dados para CSV com delimitador ponto-e-vírgula (padrão pt-BR).
 */
export function exportCsv(
  columns: ColConfig[],
  data: Record<string, unknown>[],
  filename: string
) {
  const header = columns.map((c) => `"${c.label}"`).join(';');

  const rows = data.map((row) =>
    columns
      .map((col) => {
        const val = row[col.key];
        if (val == null) return '';
        const str = String(val).replace(/"/g, '""');
        return `"${str}"`;
      })
      .join(';')
  );

  const csv = [header, ...rows].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}
