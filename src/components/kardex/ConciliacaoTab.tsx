'use client';

import { useEffect, useMemo } from 'react';
import { useAppStore } from '@/stores/appStore';
import { useKardex } from '@/hooks/useKardex';
import { DataTable } from '@/components/ui/DataTable';
import { KpiCards } from '@/components/ui/KpiCards';
import { FilterBar } from '@/components/ui/FilterBar';
import { exportCsv } from '@/lib/utils/csv';
import type { ColConfig } from '@/types';

const COLUNAS: ColConfig[] = [
  { key: 'nome', label: 'Descrição', noSum: true },
  { key: 'codigo', label: 'Código', noSum: true },
  { key: 'qtdInicial', label: 'Qtd Inicial', num: true },
  { key: 'qtdEntradas', label: 'Qtd Entradas', num: true },
  { key: 'qtdSaidas', label: 'Qtd Saídas', num: true },
  { key: 'saldoFinal', label: 'Saldo Kardex', num: true, highlightNegative: true },
  { key: 'inventarioEsperado', label: 'Inventário Esperado', num: true },
  { key: 'divergencia', label: 'Divergência', num: true, highlightNegative: true },
  { key: 'valorTotal', label: 'Valor Total', money: true },
];

function parseNum(v: unknown): number {
  if (typeof v === 'number') return v;
  if (typeof v === 'string') {
    const cleaned = v.replace(/\./g, '').replace(',', '.');
    return parseFloat(cleaned) || 0;
  }
  return 0;
}

export function ConciliacaoTab() {
  const lotes = useAppStore((s) => s.lotes);
  const getLotesPorTipo = useAppStore((s) => s.getLotesPorTipo);
  const filtros = useAppStore((s) => s.filtros);
  const { kardexItems, isLoading: kardexLoading, fetchKardex } = useKardex();

  useEffect(() => {
    if (lotes.length > 0) {
      fetchKardex(lotes, 'final');
    }
  }, [lotes, fetchKardex]);

  const lotesInventario = getLotesPorTipo('inventario_esperado_sped');
  const inventarioMap = useMemo(() => {
    const map = new Map<string, number>();
    for (const lote of lotesInventario) {
      for (const item of lote.itens) {
        const code = String(item.codigo || '').trim().replace(/^0+/, '') || String(item.codigo);
        map.set(code, (map.get(code) || 0) + parseNum(item.quantidade));
      }
    }
    return map;
  }, [lotesInventario]);

  const data = useMemo(() => {
    return kardexItems
      .filter((it) => it.isConsumo === 'N')
      .map((it) => {
        const normalCode = it.codigo.replace(/^0+/, '') || it.codigo;
        const esperado = inventarioMap.get(normalCode) || 0;
        const divergencia = it.saldoFinal - esperado;

        return {
          nome: it.nome,
          codigo: it.codigo,
          qtdInicial: it.qtdInicial,
          qtdEntradas: it.qtdEntradas,
          qtdSaidas: it.qtdSaidas,
          saldoFinal: it.saldoFinal,
          inventarioEsperado: esperado,
          divergencia,
          valorTotal: it.valorTotal,
        };
      })
      .filter((it) => {
        if (filtros.busca) {
          const q = filtros.busca.toLowerCase();
          return it.nome?.toLowerCase().includes(q) || it.codigo?.toLowerCase().includes(q);
        }
        return true;
      });
  }, [kardexItems, inventarioMap, filtros.busca]);

  const kpis = useMemo(() => {
    const totalItens = data.length;
    const itensComDivergencia = data.filter((it) => Math.abs(it.divergencia) > 0.001).length;
    const totalDivergencia = data.reduce((acc, it) => acc + Math.abs(it.divergencia), 0);
    const totalSaldo = data.reduce((acc, it) => acc + it.saldoFinal, 0);
    const totalEsperado = data.reduce((acc, it) => acc + it.inventarioEsperado, 0);

    return [
      { label: 'Total Itens', value: totalItens, color: 'primary' as const },
      { label: 'Com Divergência', value: itensComDivergencia, color: itensComDivergencia > 0 ? 'danger' as const : 'success' as const },
      { label: 'Saldo Kardex', value: totalSaldo, color: 'default' as const },
      { label: 'Inventário Esperado', value: totalEsperado, color: 'default' as const },
      { label: 'Divergência Total', value: totalDivergencia, color: totalDivergencia > 0 ? 'warning' as const : 'success' as const },
    ];
  }, [data]);

  if (lotes.length === 0) {
    return (
      <div className="text-center py-16 text-muted animate-fade-in">
        <p>Importe arquivos para visualizar a conciliação.</p>
      </div>
    );
  }

  if (kardexLoading) {
    return (
      <div className="text-center py-16 text-muted animate-fade-in">
        <p>Calculando conciliação...</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <FilterBar />
      <KpiCards cards={kpis} />
      <div className="flex justify-end">
        <button
          onClick={() => exportCsv(COLUNAS, data as unknown as Record<string, unknown>[], 'conciliacao')}
          disabled={data.length === 0}
          className="text-xs text-primary hover:text-primary-hover font-medium disabled:opacity-50 cursor-pointer"
        >
          Exportar CSV
        </button>
      </div>
      <DataTable columns={COLUNAS} data={data as unknown as Record<string, unknown>[]} />
    </div>
  );
}
