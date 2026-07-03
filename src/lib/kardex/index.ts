/**
 * @spec: US-006
 * @epic: EPIC-03/EPIC-06
 * @phase: PHASE-03/PHASE-06-9
 */

import type { Item, KardexItem, InventoryItem, Lote, TipoLote } from '@/types';
import { findInventoryMatches, isGoodMatch } from '@/lib/matching';

// ============================================================
// Kardex — Cálculo de estoque com distribuição proporcional
// ============================================================

/**
 * Obtém itens de múltiplos tipos de lote.
 */
function itensDeLotes(lotes: Lote[], tipos: TipoLote[]): Item[] {
  return lotes
    .filter((lote) => tipos.includes(lote.tipo))
    .flatMap((lote) =>
      lote.itens.map((item) => ({
        ...item,
        loteId: lote.id,
        nomeArquivo: lote.nomeArquivo,
      }))
    );
}

/**
 * Converte string para número (trata vírgula decimal pt-BR).
 */
function parseNum(value: string | number): number {
  if (typeof value === 'number') return value;
  const s = String(value || '').trim();
  if (!s) return 0;

  // Se tem vírgula, trata como separador decimal (formato pt-BR)
  if (s.includes(',')) {
    return parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
  }

  // Senão, trata como formato normal
  return parseFloat(s) || 0;
}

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
 * Resultado do Kardex.
 */
interface KardexResult {
  insufficient: boolean;
  items: KardexItem[];
  notice: string;
}

/**
 * Constrói o Kardex a partir dos lotes.
 *
 * @param lotes - Todos os lotes importados
 * @param modo - 'inicial' retorna só estoque inicial, 'final' calcula tudo
 */
export function buildKardex(lotes: Lote[], modo: 'inicial' | 'final' = 'final'): KardexResult {
  const inicial = itensDeLotes(lotes, ['estoque_inicial_sped']);
  const entradas = itensDeLotes(lotes, ['entrada_sped', 'entrada_xml']);
  const saidas = itensDeLotes(lotes, ['saida_xml']);

  // Modo inicial: retorna só estoque
  if (modo === 'inicial') {
    return {
      insufficient: false,
      items: aggregateItems(inicial),
      notice: inicial.length ? '' : 'Nenhum Inventário Inicial carregado.',
    };
  }

  // Verificar se tem estoque inicial
  if (!inicial.length) {
    return {
      insufficient: true,
      items: [],
      notice: 'Dados insuficientes: carregue o Inventário Inicial para calcular o Kardex.',
    };
  }

  // Mapa de agregação por código
  const map = new Map<string, KardexRow>();

  function ensureRow(codigo: string, nome: string): KardexRow {
    const codigoNormalizado = normalizarCodigo(codigo);
    if (!map.has(codigoNormalizado)) {
      map.set(codigoNormalizado, {
        nome: nome || '',
        codigo: codigoNormalizado,
        qtdInicial: 0,
        qtdEntradas: 0,
        qtdSaidas: 0,
        valorTotalInicial: 0,
        valorTotalEntradas: 0,
        faturamentoSaidas: 0,
        notasSaidas: new Set(),
        notasEntradasXml: new Set(),
        periodosSped: new Set(),
        ncm: '',
        unidade: '',
      });
    }
    const row = map.get(codigoNormalizado)!;
    if (!row.nome && nome) row.nome = nome;
    return row;
  }

  // Processar estoque inicial
  for (const item of inicial) {
    const row = ensureRow(String(item.codigo ?? ''), item.nome);
    const qtd = parseNum(item.quantidade);
    const vlTotal = parseNum(item.valorTotal);
    row.qtdInicial += qtd;
    row.valorTotalInicial += vlTotal;
    if (item.periodo) row.periodosSped.add(item.periodo);
    if (!row.ncm && item.extra?.ncm) row.ncm = item.extra.ncm;
    if (!row.unidade && item.extra?.unidade) row.unidade = item.extra.unidade;
  }

  // Processar entradas
  for (const item of entradas) {
    const row = ensureRow(String(item.codigo ?? ''), item.nome);
    const qtd = parseNum(item.quantidade);
    const vlTotal = parseNum(item.valorTotal);
    row.qtdEntradas += qtd;
    row.valorTotalEntradas += vlTotal;
    if (item.periodo) row.periodosSped.add(item.periodo);
    if (item.origem === 'XML' && item.extra?.numeroDocumento) {
      row.notasEntradasXml.add(item.extra.numeroDocumento);
    }
    if (!row.ncm && item.extra?.ncm) row.ncm = item.extra.ncm;
    if (!row.unidade && item.extra?.unidade) row.unidade = item.extra.unidade;
  }

  // Construir lista de inventário para matching
  const inventoryList: InventoryItem[] = Array.from(map.values())
    .filter((row) => row.qtdInicial + row.qtdEntradas > 0)
    .map((row) => ({
      codigo: row.codigo,
      nome: row.nome,
      disponivel: row.qtdInicial + row.qtdEntradas,
      ncm: row.ncm,
      unidade: row.unidade,
      valorUnitario:
        (row.valorTotalInicial + row.valorTotalEntradas) /
          (row.qtdInicial + row.qtdEntradas) || 0,
    }));

  // Processar saídas com distribuição proporcional
  for (const item of saidas) {
    const exitQty = parseNum(item.quantidade);
    const exitValue = parseNum(item.valorTotal);
    const itemCodigo = String(item.codigo ?? '');

    const matches = findInventoryMatches(item, inventoryList);

    const matchedByCode = new Map<string, { item: InventoryItem; totalScore: number }>();
    for (const m of matches) {
      if (!isGoodMatch(m.score)) continue;
      if (!matchedByCode.has(m.item.codigo)) {
        matchedByCode.set(m.item.codigo, { item: m.item, totalScore: 0 });
      }
      matchedByCode.get(m.item.codigo)!.totalScore += m.score;
    }

    const candidates = Array.from(matchedByCode.values());

    if (candidates.length > 1) {
      // Distribuição proporcional
      const totalDisp = candidates.reduce((s, c) => s + c.item.disponivel, 0);
      if (totalDisp > 0) {
        let restante = exitQty;
        let restanteValor = exitValue;

        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          const isUltimo = i === candidates.length - 1;
          const share = isUltimo
            ? restante
            : Math.round((c.item.disponivel / totalDisp) * exitQty * 100) / 100;
          const shareVal = isUltimo
            ? restanteValor
            : Math.round((c.item.disponivel / totalDisp) * exitValue * 100) / 100;

          restante -= share;
          restanteValor -= shareVal;
          c.item.disponivel -= share;

          const row = ensureRow(c.item.codigo, '');
          row.qtdSaidas += share;
          row.faturamentoSaidas += shareVal;

          if (item.nomeArquivo) {
            const codArquivo = item.nomeArquivo.replace(/\.xml$/i, '').slice(-4);
            if (codArquivo) row.notasSaidas.add(codArquivo);
          }
        }
      }
    } else if (candidates.length === 1) {
      candidates[0].item.disponivel -= exitQty;
      const row = ensureRow(candidates[0].item.codigo, '');
      row.qtdSaidas += exitQty;
      row.faturamentoSaidas += exitValue;

      if (item.nomeArquivo) {
        const codArquivo = item.nomeArquivo.replace(/\.xml$/i, '').slice(-4);
        if (codArquivo) row.notasSaidas.add(codArquivo);
      }
    } else {
      // Sem match → registrar como código isolado
      const row = ensureRow(itemCodigo, item.nome);
      row.qtdSaidas += exitQty;
      row.faturamentoSaidas += exitValue;

      if (item.nomeArquivo) {
        const codArquivo = item.nomeArquivo.replace(/\.xml$/i, '').slice(-4);
        if (codArquivo) row.notasSaidas.add(codArquivo);
      }
    }
  }

  // Converter para KardexItem[]
  const items: KardexItem[] = Array.from(map.values()).map((row) => {
    const saldoFinal = row.qtdInicial + row.qtdEntradas - row.qtdSaidas;
    const totalQtd = row.qtdInicial + row.qtdEntradas;
    const totalValor = row.valorTotalInicial + row.valorTotalEntradas;
    const valorUnitario = totalQtd > 0 ? totalValor / totalQtd : 0;

    return {
      nome: row.nome,
      codigo: row.codigo,
      isConsumo: row.qtdInicial === 0 && row.qtdEntradas === 0 && row.qtdSaidas > 0 ? 'S' : 'N',
      qtdInicial: row.qtdInicial,
      qtdEntradas: row.qtdEntradas,
      qtdSaidas: row.qtdSaidas,
      faturamentoSaidas: row.faturamentoSaidas,
      valorTotalSaidas: row.qtdSaidas * valorUnitario,
      saldoFinal,
      hasSaidas: row.qtdSaidas > 0,
      valorUnitario,
      valorTotal: saldoFinal * valorUnitario,
      notasSaidas: Array.from(row.notasSaidas).join(', '),
      notasEntradasXml: Array.from(row.notasEntradasXml).join(', '),
      periodosSped: Array.from(row.periodosSped).join(', '),
    };
  });

  return { insufficient: false, items, notice: '' };
}

// ============================================================
// Helpers internos
// ============================================================

interface KardexRow {
  nome: string;
  codigo: string;
  qtdInicial: number;
  qtdEntradas: number;
  qtdSaidas: number;
  valorTotalInicial: number;
  valorTotalEntradas: number;
  faturamentoSaidas: number;
  notasSaidas: Set<string>;
  notasEntradasXml: Set<string>;
  periodosSped: Set<string>;
  ncm: string;
  unidade: string;
}

/**
 * Agrega itens por código (modo inicial).
 */
function aggregateItems(items: Item[]): KardexItem[] {
  const map = new Map<string, { nome: string; codigo: string; qtd: number; valor: number }>();

  for (const item of items) {
    const code = String(item.codigo ?? '');
    const qtd = parseNum(item.quantidade);
    const valor = parseNum(item.valorTotal);

    if (!map.has(code)) {
      map.set(code, { nome: item.nome, codigo: code, qtd: 0, valor: 0 });
    }
    const agg = map.get(code)!;
    agg.qtd += qtd;
    agg.valor += valor;
  }

  return Array.from(map.values()).map((agg) => ({
    nome: agg.nome,
    codigo: agg.codigo,
    isConsumo: 'N' as const,
    qtdInicial: agg.qtd,
    qtdEntradas: 0,
    qtdSaidas: 0,
    faturamentoSaidas: 0,
    valorTotalSaidas: 0,
    saldoFinal: agg.qtd,
    hasSaidas: false,
    valorUnitario: agg.qtd > 0 ? agg.valor / agg.qtd : 0,
    valorTotal: agg.valor,
    notasSaidas: '',
    notasEntradasXml: '',
    periodosSped: '',
  }));
}

// ============================================================
// Helpers públicos
// ============================================================

export { parseNum };
