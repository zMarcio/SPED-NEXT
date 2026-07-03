/**
 * @spec: US-008
 * @epic: EPIC-05
 * @phase: PHASE-05-7
 */

'use client';

import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '@/stores/appStore';
import { useDivergencia } from '@/hooks/useDivergencia';
import { DataTable } from '@/components/ui/DataTable';
import { KpiCards } from '@/components/ui/KpiCards';
import { FilterBar } from '@/components/ui/FilterBar';
import { exportCsv } from '@/lib/utils/csv';
import { findInventoryMatches, isGoodMatch } from '@/lib/matching';
import type { ColConfig, DivergenciaItem, Lote, Item, InventoryItem } from '@/types';

const COLUNAS: ColConfig[] = [
  { key: 'nome', label: 'Descrição', noSum: true },
  { key: 'codigo', label: 'Código', noSum: true },
  { key: 'qtdInicial', label: 'Qtd Inicial', num: true },
  { key: 'qtdEntradas', label: 'Qtd Entradas', num: true },
  { key: 'qtdSaidas', label: 'Qtd Saídas', num: true },
  { key: 'saldoFinal', label: 'Saldo Final', num: true, highlightNegative: true },
  { key: 'valorUnitario', label: 'Vlr. Unitário', money: true },
  { key: 'valorTotal', label: 'Vlr. Total', money: true },
  { key: 'mesesExcedentes', label: 'Meses Excedentes', noSum: true },
];

function parseNum(v: unknown): number {
  if (typeof v === 'number') return v;
  const s = String(v || '').trim();
  if (!s) return 0;
  // Se tem vírgula, trata como formato pt-BR (1.000,50)
  if (s.includes(',')) {
    return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
  }
  // Senão, trata como formato normal (1000.50)
  return parseFloat(s) || 0;
}

export function DivergenciasTab() {
  const lotes = useAppStore((s) => s.lotes);
  const filtros = useAppStore((s) => s.filtros);
  const { divergencias, isLoading, error, fetchDivergencias } = useDivergencia();
  const [selectedItem, setSelectedItem] = useState<DivergenciaItem | null>(null);

  useEffect(() => {
    if (lotes.length > 0) {
      fetchDivergencias(lotes);
    }
  }, [lotes, fetchDivergencias]);

  const itensFiltrados = useMemo(() => {
    return divergencias.filter((it) => {
      if (filtros.busca) {
        const q = filtros.busca.toLowerCase();
        return (
          it.nome?.toLowerCase().includes(q) ||
          it.codigo?.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [divergencias, filtros.busca]);

  const kpis = useMemo(() => {
    const total = itensFiltrados.length;
    const totalSaldoNeg = itensFiltrados.reduce((acc, it) => acc + Math.abs(it.saldoFinal), 0);
    const totalValor = itensFiltrados.reduce((acc, it) => acc + it.valorTotal, 0);

    return [
      { label: 'Divergências', value: total, color: total > 0 ? 'danger' as const : 'success' as const },
      { label: 'Qtd Excedente', value: totalSaldoNeg, color: 'danger' as const },
      { label: 'Valor Total', value: `R$ ${totalValor.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`, color: 'warning' as const },
    ];
  }, [itensFiltrados]);

  const data = itensFiltrados.map((it) => ({
    nome: it.nome,
    codigo: it.codigo,
    qtdInicial: it.qtdInicial,
    qtdEntradas: it.qtdEntradas,
    qtdSaidas: it.qtdSaidas,
    saldoFinal: it.saldoFinal,
    valorUnitario: it.valorUnitario,
    valorTotal: it.valorTotal,
    mesesExcedentes: it.mesesExcedentes,
  }));

  if (lotes.length === 0) {
    return (
      <div className="text-center py-16 text-muted animate-fade-in">
        <p>Importe arquivos para verificar divergências.</p>
      </div>
    );
  }

  if (isLoading) {
    return (
      <div className="text-center py-16 text-muted animate-fade-in">
        <p>Verificando divergências...</p>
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
          onClick={() => exportCsv(COLUNAS, data, 'divergencias')}
          disabled={data.length === 0}
          className="text-xs text-primary hover:text-primary-hover font-medium disabled:opacity-50 cursor-pointer"
        >
          Exportar CSV
        </button>
      </div>
      <DataTable
        columns={COLUNAS}
        data={data}
        onRowClick={(row) => {
          const item = itensFiltrados.find((i) => i.codigo === row.codigo);
          if (item) setSelectedItem(item);
        }}
        selectedRow={selectedItem ? {
          nome: selectedItem.nome,
          codigo: selectedItem.codigo,
          qtdInicial: selectedItem.qtdInicial,
          qtdEntradas: selectedItem.qtdEntradas,
          qtdSaidas: selectedItem.qtdSaidas,
          saldoFinal: selectedItem.saldoFinal,
          valorUnitario: selectedItem.valorUnitario,
          valorTotal: selectedItem.valorTotal,
          mesesExcedentes: selectedItem.mesesExcedentes,
        } : null}
      />
      {selectedItem && (
        <DetailPanel
          item={selectedItem}
          lotes={lotes}
          onClose={() => setSelectedItem(null)}
        />
      )}
    </div>
  );
}

// ============================================================
// Painel de detalhe — segue estrutura do projeto original
// ============================================================

interface TimelineRow {
  periodo: string;
  entradas: number;
  itensEntrada: string[];
  saidas: number;
  itensSaida: string[];
  saldoAcumulado: number;
}

function normalizarCodigo(codigo: string): string {
  let c = String(codigo || '').trim();
  c = c.replace(/^REF[- ]?/i, '');
  c = c.replace(/^0+/, '') || c;
  return c;
}

function buildTimeline(item: DivergenciaItem, lotes: Lote[]): TimelineRow[] {
  // Coletar itens com nomeArquivo do lote
  const inicial = lotes.filter((l) => l.tipo === 'estoque_inicial_sped').flatMap((l) =>
    l.itens.map((it) => ({ ...it, nomeArquivo: l.nomeArquivo }))
  );
  const entradas = lotes.filter((l) => l.tipo === 'entrada_sped' || l.tipo === 'entrada_xml').flatMap((l) =>
    l.itens.map((it) => ({ ...it, nomeArquivo: l.nomeArquivo }))
  );
  const saidas = lotes.filter((l) => l.tipo === 'saida_xml').flatMap((l) =>
    l.itens.map((it) => ({ ...it, nomeArquivo: l.nomeArquivo }))
  );

  const timeline = new Map<string, { entradas: number; itensEntrada: Set<string>; saidas: number; itensSaida: Set<string> }>();

  function ensurePeriodo(periodo: string) {
    const p = periodo || 'Sem período';
    if (!timeline.has(p)) {
      timeline.set(p, { entradas: 0, itensEntrada: new Set(), saidas: 0, itensSaida: new Set() });
    }
    return timeline.get(p)!;
  }

  // Adicionar entradas (匹配 direto por código)
  for (const it of [...inicial, ...entradas]) {
    if (normalizarCodigo(String(it.codigo ?? '')) === item.codigo) {
      const t = ensurePeriodo(it.periodo);
      t.entradas += parseNum(it.quantidade);
      const tituloNota = it.nomeArquivo
        ? it.nomeArquivo.replace(/\.(txt|xml)$/i, '').slice(-4)
        : '';
      const displayEntrada = tituloNota
        ? `${it.nome} (${it.codigo}) — Doc: ${tituloNota}`
        : `${it.nome} (${it.codigo})`;
      t.itensEntrada.add(displayEntrada);
    }
  }

  // Construir lista de inventário para matching (mesmo padrão do Kardex)
  const disponivelMap = new Map<string, number>();
  for (const it of [...inicial, ...entradas]) {
    const code = normalizarCodigo(String(it.codigo ?? ''));
    disponivelMap.set(code, (disponivelMap.get(code) || 0) + parseNum(it.quantidade));
  }

  const inventoryList: InventoryItem[] = [];
  const seen = new Set<string>();
  for (const it of [...inicial, ...entradas]) {
    const code = normalizarCodigo(String(it.codigo ?? ''));
    if (seen.has(code)) continue;
    seen.add(code);
    const disp = disponivelMap.get(code) || 0;
    if (disp > 0) {
      inventoryList.push({
        codigo: code,
        nome: it.nome,
        disponivel: disp,
        ncm: it.extra?.ncm || '',
        unidade: it.extra?.unidade || '',
        valorUnitario: parseNum(it.valorUnitario) || 0,
      });
    }
  }

  // Processar saídas com matching por similaridade (mesmo padrão do Kardex)
  for (const it of saidas) {
    const exitQty = parseNum(it.quantidade);
    const exitPeriodo = it.periodo || 'Sem período';
    const itemCodigo = normalizarCodigo(String(it.codigo ?? ''));

    const matches = findInventoryMatches(it, inventoryList);

    const matchedByCode = new Map<string, { item: InventoryItem; totalScore: number }>();
    for (const m of matches) {
      if (!isGoodMatch(m.score)) continue;
      if (!matchedByCode.has(m.item.codigo)) {
        matchedByCode.set(m.item.codigo, { item: m.item, totalScore: 0 });
      }
      matchedByCode.get(m.item.codigo)!.totalScore += m.score;
    }

    const candidates = Array.from(matchedByCode.values());

    // Título da NF
    const tituloNF = it.nomeArquivo
      ? it.nomeArquivo.replace(/\.xml$/i, '').slice(-4)
      : '';
    const displaySaida = tituloNF
      ? `${it.nome} (${itemCodigo}) — NF: ${tituloNF}`
      : `${it.nome} (${itemCodigo})`;

    if (candidates.length > 1) {
      // Distribuição proporcional — só adicionar se distribuído para o item atual
      const totalDisp = candidates.reduce((s, c) => s + c.item.disponivel, 0);
      if (totalDisp > 0) {
        let restante = exitQty;
        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          const isUltimo = i === candidates.length - 1;
          const share = isUltimo
            ? restante
            : Math.round((c.item.disponivel / totalDisp) * exitQty * 100) / 100;
          restante -= share;
          c.item.disponivel -= share;

          // Só adicionar ao timeline se for para o item sendo visualizado
          if (c.item.codigo === item.codigo) {
            const t = ensurePeriodo(exitPeriodo);
            t.saidas += share;
            t.itensSaida.add(displaySaida);
          }
        }
      }
    } else if (candidates.length === 1) {
      candidates[0].item.disponivel -= exitQty;
      // Só adicionar se for para o item sendo visualizado
      if (candidates[0].item.codigo === item.codigo) {
        const t = ensurePeriodo(exitPeriodo);
        t.saidas += exitQty;
        t.itensSaida.add(displaySaida);
      }
    } else {
      // Sem match — só adicionar se o código bater
      if (itemCodigo === item.codigo) {
        const t = ensurePeriodo(exitPeriodo);
        t.saidas += exitQty;
        t.itensSaida.add(displaySaida);
      }
    }
  }

  // Ordenar períodos cronologicamente (do mais antigo para o mais novo)
  const MESES_ORDER = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  const periodos = Array.from(timeline.keys()).sort((a, b) => {
    const [ma, aa] = a.split('/');
    const [mb, ab] = b.split('/');
    const ya = Number(aa) || 0;
    const yb = Number(ab) || 0;
    if (ya !== yb) return ya - yb;
    return MESES_ORDER.indexOf(ma) - MESES_ORDER.indexOf(mb);
  });

  // Construir rows com saldo acumulado
  let running = 0;
  return periodos.map((p) => {
    const t = timeline.get(p)!;
    running += t.entradas - t.saidas;
    return {
      periodo: p,
      entradas: t.entradas,
      itensEntrada: Array.from(t.itensEntrada),
      saidas: t.saidas,
      itensSaida: Array.from(t.itensSaida),
      saldoAcumulado: running,
    };
  });
}

function DetailPanel({ item, lotes, onClose }: { item: DivergenciaItem; lotes: Lote[]; onClose: () => void }) {
  const timeline = useMemo(() => buildTimeline(item, lotes), [item, lotes]);

  const totalEntradas = item.qtdInicial + item.qtdEntradas;
  const totalSaidas = item.qtdSaidas;

  // Coletar NFs únicas de saída
  const nfsSaida = useMemo(() => {
    const nfs = new Set<string>();
    for (const row of timeline) {
      for (const nf of row.itensSaida) {
        const match = nf.match(/NF:\s*(\d+)/);
        if (match) nfs.add(match[1]);
      }
    }
    return Array.from(nfs).sort();
  }, [timeline]);

  // Coletar Docs únicos de entrada
  const docsEntrada = useMemo(() => {
    const docs = new Set<string>();
    for (const row of timeline) {
      for (const doc of row.itensEntrada) {
        const match = doc.match(/Doc:\s*(\d+)/);
        if (match) docs.add(match[1]);
      }
    }
    return Array.from(docs).sort();
  }, [timeline]);

  return (
    <div className="bg-surface border border-border rounded-xl animate-slide-down">
      {/* Header */}
      <div className="px-5 py-4 border-b border-border flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-foreground">{item.nome}</h3>
          <p className="text-xs text-muted">Código: {item.codigo}</p>
        </div>
        <button onClick={onClose} className="text-muted hover:text-foreground cursor-pointer text-xl">
          ×
        </button>
      </div>

      {/* KPIs */}
      <div className="px-5 py-4 border-b border-border">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="text-center">
            <p className="text-2xl font-bold text-foreground">{timeline.length}</p>
            <p className="text-xs text-muted uppercase">Períodos</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-success">{totalEntradas.toLocaleString('pt-BR')}</p>
            <p className="text-xs text-muted uppercase">Total Entradas</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold text-warning">{totalSaidas.toLocaleString('pt-BR')}</p>
            <p className="text-xs text-muted uppercase">Total Saídas</p>
          </div>
          <div className="text-center">
            <p className={`text-2xl font-bold ${item.saldoFinal < 0 ? 'text-danger' : 'text-success'}`}>
              {item.saldoFinal.toLocaleString('pt-BR')}
            </p>
            <p className="text-xs text-muted uppercase">Saldo Final</p>
          </div>
        </div>
      </div>

      {/* Referências */}
      <div className="px-5 py-3 border-b border-border bg-surface-hover text-sm">
        <div className="flex flex-wrap gap-4">
          {item.mesesExcedentes && (
            <span>
              <strong className="text-muted">Meses Excedentes:</strong>{' '}
              <span className="text-danger">{item.mesesExcedentes}</span>
            </span>
          )}
          {nfsSaida.length > 0 && (
            <span>
              <strong className="text-muted">NFs Saída:</strong>{' '}
              <span className="text-foreground">{nfsSaida.join(', ')}</span>
            </span>
          )}
          {docsEntrada.length > 0 && (
            <span>
              <strong className="text-muted">Docs Entrada:</strong>{' '}
              <span className="text-foreground">{docsEntrada.join(', ')}</span>
            </span>
          )}
        </div>
      </div>

      {/* Timeline */}
      <div className="px-5 py-4">
        <div className="flex items-center gap-2 mb-3">
          <h4 className="text-sm font-semibold text-muted uppercase">Timeline por Período</h4>
          {nfsSaida.length > 0 && (
            <span className="text-xs text-muted">
              — NFs: {nfsSaida.join(', ')}
            </span>
          )}
        </div>
        {timeline.length === 0 ? (
          <p className="text-sm text-muted text-center py-4">Nenhum dado de período encontrado.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-surface-hover border-b border-border">
                  <th className="px-3 py-2 text-left font-semibold text-muted">Período</th>
                  <th className="px-3 py-2 text-right font-semibold text-muted">Entradas</th>
                  <th className="px-3 py-2 text-right font-semibold text-muted">Saídas</th>
                  <th className="px-3 py-2 text-right font-semibold text-muted">Saldo Acumulado</th>
                </tr>
              </thead>
              <tbody>
                {timeline.map((row, i) => (
                  <tr key={i} className="border-b border-border/50">
                    <td className="px-3 py-2 font-medium">{row.periodo}</td>
                    <td className="px-3 py-2 text-right text-success">
                      {row.entradas > 0 ? `+${row.entradas.toLocaleString('pt-BR')}` : '—'}
                    </td>
                    <td className="px-3 py-2 text-right text-warning">
                      {row.saidas > 0 ? `-${row.saidas.toLocaleString('pt-BR')}` : '—'}
                    </td>
                    <td className={`px-3 py-2 text-right font-semibold ${
                      row.saldoAcumulado < 0 ? 'text-danger' : 'text-success'
                    }`}>
                      {row.saldoAcumulado.toLocaleString('pt-BR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
