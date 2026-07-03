'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/stores/appStore';
import { useKardex } from '@/hooks/useKardex';
import { DataTable } from '@/components/ui/DataTable';
import { KpiCards } from '@/components/ui/KpiCards';
import { FilterBar } from '@/components/ui/FilterBar';
import { exportCsv } from '@/lib/utils/csv';
import type { ColConfig, KardexItem } from '@/types';

const COLUNAS: ColConfig[] = [
  { key: 'nome', label: 'Descrição', noSum: true },
  { key: 'codigo', label: 'Código', noSum: true },
  { key: 'isConsumo', label: 'Consumo', noSum: true },
  { key: 'qtdInicial', label: 'Qtd Inicial', num: true },
  { key: 'qtdEntradas', label: 'Qtd Entradas', num: true },
  { key: 'qtdSaidas', label: 'Qtd Saídas', num: true },
  { key: 'saldoFinal', label: 'Saldo Final', num: true, highlightNegative: true },
  { key: 'valorUnitario', label: 'Vlr. Unitário', money: true },
  { key: 'valorTotal', label: 'Vlr. Total', money: true },
  { key: 'notasSaidas', label: 'NFs Saída', noSum: true },
  { key: 'notasEntradasXml', label: 'XMLs Entrada', noSum: true },
  { key: 'periodosSped', label: 'Períodos SPED', noSum: true },
];

export function ConfrontoTab() {
  const lotes = useAppStore((s) => s.lotes);
  const filtros = useAppStore((s) => s.filtros);
  const { kardexItems, isLoading, error, fetchKardex } = useKardex();
  const [selectedItem, setSelectedItem] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (lotes.length > 0) {
      fetchKardex(lotes, filtros.kardexModo);
    }
  }, [lotes, filtros.kardexModo, fetchKardex]);

  const itemsFiltrados = useMemo(() => {
    return kardexItems.filter((it) => {
      if (filtros.busca) {
        const q = filtros.busca.toLowerCase();
        return (
          it.nome?.toLowerCase().includes(q) ||
          it.codigo?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [kardexItems, filtros.busca]);

  const kpis = useMemo(() => {
    const totalItens = itemsFiltrados.length;
    const totalInicial = itemsFiltrados.reduce((acc, it) => acc + it.qtdInicial, 0);
    const totalEntradas = itemsFiltrados.reduce((acc, it) => acc + it.qtdEntradas, 0);
    const totalSaidas = itemsFiltrados.reduce((acc, it) => acc + it.qtdSaidas, 0);
    const totalSaldo = itemsFiltrados.reduce((acc, it) => acc + it.saldoFinal, 0);
    const totalValor = itemsFiltrados.reduce((acc, it) => acc + it.valorTotal, 0);
    const negativos = itemsFiltrados.filter((it) => it.saldoFinal < -0.001 && it.isConsumo === 'N').length;

    return [
      { label: 'Total Itens', value: totalItens, color: 'primary' as const },
      { label: 'Qtd Inicial', value: totalInicial, color: 'default' as const },
      { label: 'Qtd Entradas', value: totalEntradas, color: 'success' as const },
      { label: 'Qtd Saídas', value: totalSaidas, color: 'warning' as const },
      { label: 'Saldo Final', value: totalSaldo, color: totalSaldo < 0 ? 'danger' as const : 'default' as const },
      { label: 'Divergências', value: negativos, color: negativos > 0 ? 'danger' as const : 'success' as const },
    ];
  }, [itemsFiltrados]);

  const formatKardexItem = (item: KardexItem): Record<string, unknown> => ({
    nome: item.nome,
    codigo: item.codigo,
    isConsumo: item.isConsumo,
    qtdInicial: item.qtdInicial,
    qtdEntradas: item.qtdEntradas,
    qtdSaidas: item.qtdSaidas,
    saldoFinal: item.saldoFinal,
    valorUnitario: item.valorUnitario,
    valorTotal: item.valorTotal,
    notasSaidas: item.notasSaidas,
    notasEntradasXml: item.notasEntradasXml,
    periodosSped: item.periodosSped,
  });

  const data = itemsFiltrados.map(formatKardexItem);

  if (lotes.length === 0) {
    return (
      <div className="text-center py-16 text-muted animate-fade-in">
        <p>Importe arquivos para visualizar o Kardex.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="text-center py-16 text-muted animate-fade-in">
        <p>Calculando Kardex...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-16 text-danger animate-fade-in">
        <p>Erro: {error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-4 animate-fade-in">
      <FilterBar />
      <KpiCards cards={kpis} />
      <div className="flex justify-end">
        <button
          onClick={() => exportCsv(COLUNAS, data, 'kardex-confronto')}
          disabled={data.length === 0}
          className="text-xs text-primary hover:text-primary-hover font-medium disabled:opacity-50 cursor-pointer"
        >
          Exportar CSV
        </button>
      </div>
      <DataTable
        columns={COLUNAS}
        data={data}
        onRowClick={setSelectedItem}
        selectedRow={selectedItem}
      />
      {selectedItem && (
        <DetailPanel
          item={selectedItem as unknown as KardexItem}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </div>
  );
}

function DetailPanel({ item, onClose }: { item: KardexItem; onClose: () => void }) {
  return (
    <div className="bg-surface border border-border rounded-xl p-5 animate-slide-down">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold text-foreground">
          {item.nome} ({item.codigo})
        </h3>
        <button onClick={onClose} className="text-muted hover:text-foreground cursor-pointer">
          ×
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-4">
        <div>
          <span className="text-xs text-muted uppercase">Qtd Inicial</span>
          <p className="font-medium">{item.qtdInicial.toLocaleString('pt-BR')}</p>
        </div>
        <div>
          <span className="text-xs text-muted uppercase">Entradas</span>
          <p className="font-medium text-success">{item.qtdEntradas.toLocaleString('pt-BR')}</p>
        </div>
        <div>
          <span className="text-xs text-muted uppercase">Saídas</span>
          <p className="font-medium text-warning">{item.qtdSaidas.toLocaleString('pt-BR')}</p>
        </div>
        <div>
          <span className="text-xs text-muted uppercase">Saldo Final</span>
          <p className={`font-bold ${item.saldoFinal < 0 ? 'text-danger' : ''}`}>
            {item.saldoFinal.toLocaleString('pt-BR')}
          </p>
        </div>
      </div>

      {(item.notasSaidas || item.notasEntradasXml) && (
        <div className="border-t border-border pt-3 space-y-2">
          {item.notasSaidas && (
            <div>
              <span className="text-xs text-muted uppercase">NFs Saída:</span>
              <p className="text-sm">{item.notasSaidas}</p>
            </div>
          )}
          {item.notasEntradasXml && (
            <div>
              <span className="text-xs text-muted uppercase">XMLs Entrada:</span>
              <p className="text-sm">{item.notasEntradasXml}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
