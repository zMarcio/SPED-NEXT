'use client';

import { useMemo } from 'react';
import { useAppStore } from '@/stores/appStore';
import { DataTable } from '@/components/ui/DataTable';
import { KpiCards } from '@/components/ui/KpiCards';
import { FilterBar } from '@/components/ui/FilterBar';
import { exportCsv } from '@/lib/utils/csv';
import type { ColConfig } from '@/types';

const COLUNAS: ColConfig[] = [
  { key: 'codigo', label: 'Código' },
  { key: 'nome', label: 'Descrição' },
  { key: 'quantidade', label: 'Quantidade', num: true },
  { key: 'unidade', label: 'Unidade', noSum: true },
  { key: 'valorUnitario', label: 'Vlr. Unitário', money: true },
  { key: 'valorTotal', label: 'Vlr. Total', money: true },
  { key: 'periodo', label: 'Período', noSum: true },
  { key: 'nomeArquivo', label: 'Arquivo', noSum: true },
];

function parseNum(v: unknown): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/\./g, '').replace(',', '.');
    return parseFloat(cleaned) || 0;
  }
  return 0;
}

export function InventarioFinalTab() {
  const getLotesPorTipo = useAppStore((s) => s.getLotesPorTipo);
  const lotes = useAppStore((s) => s.lotes);
  const filtros = useAppStore((s) => s.filtros);

  const lotesInventario = getLotesPorTipo('inventario_esperado_sped');
  const itensInventario = useMemo(
    () => lotesInventario.flatMap((l) => l.itens.map((it) => ({ ...it, loteId: l.id }))),
    [lotesInventario]
  );

  const itensFiltrados = useMemo(() => {
    return itensInventario.filter((it) => {
      if (filtros.periodo && it.periodo !== filtros.periodo) return false;
      if (filtros.busca) {
        const q = filtros.busca.toLowerCase();
        return (
          it.nome?.toLowerCase().includes(q) ||
          String(it.codigo).toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [itensInventario, filtros.periodo, filtros.busca]);

  const kpis = useMemo(() => {
    const totalItens = itensFiltrados.length;
    const totalQtd = itensFiltrados.reduce((acc, it) => acc + parseNum(it.quantidade), 0);
    const totalValor = itensFiltrados.reduce((acc, it) => acc + parseNum(it.valorTotal), 0);

    return [
      { label: 'Total de Itens', value: totalItens, color: 'primary' as const },
      { label: 'Quantidade', value: totalQtd, color: 'default' as const },
      { label: 'Valor Total', value: `R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, color: 'success' as const },
    ];
  }, [itensFiltrados]);

  return (
    <div className="space-y-4 animate-fade-in">
      <FilterBar />
      <KpiCards cards={kpis} />
      <div className="flex justify-end">
        <button
          onClick={() => exportCsv(COLUNAS, itensFiltrados as unknown as Record<string, unknown>[], 'inventario-final')}
          disabled={itensFiltrados.length === 0}
          className="text-xs text-primary hover:text-primary-hover font-medium disabled:opacity-50 cursor-pointer"
        >
          Exportar CSV
        </button>
      </div>
      <DataTable columns={COLUNAS} data={itensFiltrados as unknown as Record<string, unknown>[]} />
    </div>
  );
}
