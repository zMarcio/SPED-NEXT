/**
 * @spec: US-006
 * @epic: EPIC-05
 * @phase: PHASE-05-2
 */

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
  { key: 'ncm', label: 'NCM', noSum: true },
  { key: 'cfop', label: 'CFOP', noSum: true },
  { key: 'chaveNFe', label: 'Chave NF-e', noSum: true },
  { key: 'numeroDocumento', label: 'Nº Doc', noSum: true },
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

export function EntradasTab() {
  const getLotesPorTipos = useAppStore((s) => s.getLotesPorTipos);
  const filtros = useAppStore((s) => s.filtros);

  const lotes = getLotesPorTipos(['entrada_sped', 'entrada_xml']);
  const itens = useMemo(
    () => lotes.flatMap((l) => l.itens.map((it) => ({ ...it, loteId: l.id }))),
    [lotes]
  );

  const itensFiltrados = useMemo(() => {
    return itens.filter((it) => {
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
  }, [itens, filtros.periodo, filtros.busca]);

  const kpis = useMemo(() => {
    const totalItens = itensFiltrados.length;
    const totalQtd = itensFiltrados.reduce((acc, it) => acc + parseNum(it.quantidade), 0);
    const totalValor = itensFiltrados.reduce((acc, it) => acc + parseNum(it.valorTotal), 0);
    const arquivos = new Set(itensFiltrados.map((it) => it.nomeArquivo)).size;

    return [
      { label: 'Total de Itens', value: totalItens, color: 'primary' as const },
      { label: 'Quantidade', value: totalQtd, color: 'default' as const },
      { label: 'Valor Total', value: `R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, color: 'success' as const },
      { label: 'Arquivos', value: arquivos, color: 'default' as const },
    ];
  }, [itensFiltrados]);

  return (
    <div className="space-y-4 animate-fade-in">
      <FilterBar />
      <KpiCards cards={kpis} />
      <div className="flex justify-end">
        <button
          onClick={() => exportCsv(COLUNAS, itensFiltrados as unknown as Record<string, unknown>[], 'entradas')}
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
