/**
 * @spec: US-006
 * @epic: EPIC-04/EPIC-06
 * @phase: PHASE-04/PHASE-06-9
 */

import type { KardexItem, Lote, Item } from '@/types';
import { buildKardex, parseNum } from '@/lib/kardex';

// ============================================================
// Divergências — Detecção de itens com saldo negativo
// ============================================================

/**
 * Normaliza código do item (remove REF-, zeros à esquerda).
 */
function normalizarCodigo(codigo: string): string {
  let c = String(codigo || '').trim();
  c = c.replace(/^REF[- ]?/i, '');
  c = c.replace(/^0+/, '') || c;
  return c;
}

/**
 * Item de divergência com informações detalhadas.
 */
export interface DivergenciaItem {
  nome: string;
  codigo: string;
  valorUnitario: number;
  qtdInicial: number;
  qtdEntradas: number;
  qtdSaidas: number;
  saldoFinal: number;
  mesesExcedentes: string;
  valorTotal: number;
}

/**
 * Resultado da verificação de divergências.
 */
export interface DivergenciaResult {
  itens: DivergenciaItem[];
  totalDivergencias: number;
}

/**
 * Obtém todos os itens de múltiplos tipos de lote.
 */
function itensDeLotes(lotes: Lote[]): Item[] {
  return lotes.flatMap((lote) => lote.itens);
}

/**
 * Constrói mapa de meses excedentes.
 * Identifica em quais meses o saldo ficou negativo.
 */
function getMesesExcedentesMap(lotes: Lote[]): Map<string, string> {
  const inicial = itensDeLotes(lotes.filter((l) => l.tipo === 'estoque_inicial_sped'));
  const entradas = itensDeLotes(lotes.filter((l) => l.tipo === 'entrada_sped' || l.tipo === 'entrada_xml'));
  const saidas = itensDeLotes(lotes.filter((l) => l.tipo === 'saida_xml'));

  const result = new Map<string, string>();

  // Agrupar por código normalizado
  const codeMap = new Map<string, { entradas: Map<string, number>; saidas: Map<string, number> }>();

  function ensureCodeMap(code: string) {
    const normalized = normalizarCodigo(code);
    if (!codeMap.has(normalized)) {
      codeMap.set(normalized, { entradas: new Map(), saidas: new Map() });
    }
    return codeMap.get(normalized)!;
  }

  // Adicionar entradas por período
  for (const item of [...inicial, ...entradas]) {
    const cm = ensureCodeMap(String(item.codigo ?? ''));
    const p = item.periodo || 'Sem período';
    const qtd = parseNum(item.quantidade);
    cm.entradas.set(p, (cm.entradas.get(p) || 0) + qtd);
  }

  // Adicionar saídas por período
  for (const item of saidas) {
    const cm = ensureCodeMap(String(item.codigo ?? ''));
    const p = item.periodo || 'Sem período';
    const qtd = parseNum(item.quantidade);
    cm.saidas.set(p, (cm.saidas.get(p) || 0) + qtd);
  }

  // Calcular saldo acumulado por período
  for (const [code, cm] of codeMap) {
    const allPeriods = new Set([...cm.entradas.keys(), ...cm.saidas.keys()]);
    const sortedPeriods = Array.from(allPeriods).sort();

    let running = 0;
    const mesesNegativos: string[] = [];

    for (const p of sortedPeriods) {
      const entrada = cm.entradas.get(p) || 0;
      const saida = cm.saidas.get(p) || 0;
      running += entrada - saida;

      if (running < 0 && !mesesNegativos.includes(p)) {
        mesesNegativos.push(p);
      }
    }

    if (mesesNegativos.length > 0) {
      result.set(code, mesesNegativos.join(', '));
    }
  }

  return result;
}

/**
 * Detecta divergências (itens com saldo negativo).
 *
 * @param lotes - Todos os lotes importados
 * @returns Lista de itens com divergência
 */
export function detectarDivergencias(lotes: Lote[]): DivergenciaResult {
  const kardex = buildKardex(lotes, 'final');
  const mesesMap = getMesesExcedentesMap(lotes);

  // Coletar todos os itens para fallback de meses
  const todosItens = lotes.flatMap((l) => l.itens);

  const itens: DivergenciaItem[] = kardex.items
    .filter((row) => row.saldoFinal < -0.001 && row.isConsumo === 'N')
    .map((row) => {
      let mesesExcedentes = mesesMap.get(row.codigo) || '';

      // Fallback: buscar períodos diretamente dos lotes
      if (!mesesExcedentes) {
        const periodos = new Set<string>();
        for (const i of todosItens) {
          if (String(i.codigo ?? '') === row.codigo && i.periodo) {
            periodos.add(i.periodo);
          }
        }
        mesesExcedentes = Array.from(periodos).sort().join(', ');
      }

      return {
        nome: row.nome,
        codigo: row.codigo,
        valorUnitario: row.valorUnitario,
        qtdInicial: row.qtdInicial,
        qtdEntradas: row.qtdEntradas,
        qtdSaidas: row.qtdSaidas,
        saldoFinal: row.saldoFinal,
        mesesExcedentes,
        valorTotal: row.valorTotal,
      };
    });

  return {
    itens,
    totalDivergencias: itens.length,
  };
}

/**
 * Obtém detalhes de um item para visualização.
 */
export function getDetalheDivergencia(
  item: DivergenciaItem,
  lotes: Lote[]
): {
  entradas: { periodo: string; qtd: number }[];
  saidas: { periodo: string; qtd: number }[];
  saldoAcumulado: { periodo: string; saldo: number }[];
} {
  const inicial = itensDeLotes(lotes.filter((l) => l.tipo === 'estoque_inicial_sped'));
  const entradasLote = itensDeLotes(lotes.filter((l) => l.tipo === 'entrada_sped' || l.tipo === 'entrada_xml'));
  const saidasLote = itensDeLotes(lotes.filter((l) => l.tipo === 'saida_xml'));

  const timeline = new Map<string, { entradas: number; saidas: number }>();
  const itemCodigoNormalizado = normalizarCodigo(item.codigo);

  function addTimeline(codigo: string, periodo: string, tipo: 'entradas' | 'saidas', qtd: number) {
    if (normalizarCodigo(codigo) !== itemCodigoNormalizado) return;
    const p = periodo || 'Sem período';
    if (!timeline.has(p)) timeline.set(p, { entradas: 0, saidas: 0 });
    timeline.get(p)![tipo] += qtd;
  }

  // Adicionar entradas
  for (const it of [...inicial, ...entradasLote]) {
    addTimeline(String(it.codigo ?? ''), it.periodo, 'entradas', parseNum(it.quantidade));
  }

  // Adicionar saídas
  for (const it of saidasLote) {
    addTimeline(String(it.codigo ?? ''), it.periodo, 'saidas', parseNum(it.quantidade));
  }

  // Ordenar períodos
  const periodos = Array.from(timeline.keys()).sort();

  const entradas = periodos.map((p) => ({ periodo: p, qtd: timeline.get(p)!.entradas }));
  const saidas = periodos.map((p) => ({ periodo: p, qtd: timeline.get(p)!.saidas }));

  // Calcular saldo acumulado
  let running = 0;
  const saldoAcumulado = periodos.map((p) => {
    const t = timeline.get(p)!;
    running += t.entradas - t.saidas;
    return { periodo: p, saldo: running };
  });

  return { entradas, saidas, saldoAcumulado };
}
