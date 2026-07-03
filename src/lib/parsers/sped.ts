/**
 * @spec: PHASE-01-1
 * @epic: EPIC-01
 * @phase: PHASE-01-1
 */

import type { Item, ItemExtra } from '@/types';

// ============================================================
// SPED EFD Parser — Registros 0200, H005/H010, C100/C170
// ============================================================

/** Layout dos registros SPED relevantes */
const LAYOUT = {
  '0200': [
    'COD_ITEM',
    'DESCR_ITEM',
    'COD_BARRA',
    'COD_ANT_ITEM',
    'UNID_INV',
    'TIPO_ITEM',
    'COD_NCM',
    'EX_IPI',
    'COD_GEN',
    'COD_LST',
    'ALIQ_ICMS',
    'CEST',
  ],
  C100: [
    'IND_OPER',
    'IND_EMIT',
    'COD_PART',
    'COD_MOD',
    'COD_SIT',
    'SER',
    'NUM_DOC',
    'CHV_NFE',
    'DT_DOC',
    'DT_E_S',
    'VL_DOC',
    'IND_PGTO',
    'VL_DESC',
    'VL_ABAT_NT',
    'VL_MERC',
    'IND_FRT',
    'VL_FRT',
    'VL_SEG',
    'VL_OUT_DA',
    'VL_BC_ICMS',
    'VL_ICMS',
    'VL_BC_ICMS_ST',
    'VL_ICMS_ST',
    'VL_IPI',
    'VL_PIS',
    'VL_COFINS',
    'VL_PIS_ST',
    'VL_COFINS_ST',
  ],
  C170: [
    'NUM_ITEM',
    'COD_ITEM',
    'DESCR_COMPL',
    'QTD',
    'UNID',
    'VL_ITEM',
    'VL_DESC',
    'IND_MOV',
    'CST_ICMS',
    'CFOP',
    'COD_NAT',
    'VL_BC_ICMS',
    'ALIQ_ICMS',
    'VL_ICMS',
    'VL_BC_ICMS_ST',
    'ALIQ_ST',
    'VL_ICMS_ST',
    'IND_APUR',
    'CST_IPI',
    'CLAS_ENQ',
    'VL_BC_IPI',
    'ALIQ_IPI',
    'VL_IPI',
    'CST_PIS',
    'VL_BC_PIS',
    'ALIQ_PIS_PERC',
    'QUANT_BC_PIS',
    'ALIQ_PIS_VL',
    'VL_PIS',
    'CST_COFINS',
    'VL_BC_COFINS',
    'ALIQ_COFINS_PERC',
    'QUANT_BC_COFINS',
    'ALIQ_COFINS_VL',
    'VL_COFINS',
    'COD_CTA',
    'VL_ABAT_NT',
  ],
  H005: ['DT_INV', 'VL_INV', 'MOT_INV'],
  H010: ['COD_ITEM', 'UNID', 'QTD', 'VL_UNIT', 'VL_ITEM', 'IND_PROP', 'COD_PART', 'TXT_COMPL', 'COD_CTA', 'VL_ITEM_IR'],
};

/** CFOPs de consumo (excluídos do Kardex) */
const CFOP_CONSUMO = new Set(['1556', '2556']);

// ============================================================
// Funções utilitárias
// ============================================================

/**
 * Divide uma linha do SPED em registro e valores.
 */
function splitSpedLine(rawLine: string): { reg: string; valores: string[] } | null {
  const line = String(rawLine || '').replace(/\r$/, '');
  if (!line) return null;

  let body = line;
  if (body.startsWith('|')) body = body.slice(1);
  if (body.endsWith('|')) body = body.slice(0, -1);

  if (!body) return null;
  const campos = body.split('|');
  return { reg: campos[0], valores: campos.slice(1) };
}

/**
 * Ajusta array de valores para o tamanho esperado.
 */
function ajustar(valores: string[], tamanho: number): string[] {
  const arr = valores.slice(0, tamanho);
  while (arr.length < tamanho) arr.push('');
  return arr;
}

/**
 * Converte arrays de chaves e valores em objeto.
 */
function zipToObj(keys: string[], values: string[]): Record<string, string> {
  return Object.fromEntries(keys.map((k, i) => [k, values[i] ?? '']));
}

/**
 * Formata data do SPED (DDMMAAAA) para DD/MM/AAAA.
 */
function formatSpedDate(value: string): string {
  const s = String(value || '');
  if (s.length !== 8 || /\D/.test(s)) return s;
  return `${s.slice(0, 2)}/${s.slice(2, 4)}/${s.slice(4)}`;
}

/**
 * Extrai período (MÊS/ANO) de uma data.
 * Aceita DDMMAAAA (8 chars) ou DD/MM/AAAA (10 chars).
 */
function periodoFromDate(dateStr: string): string {
  const s = String(dateStr || '');
  const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];

  // Formato DDMMAAAA (8 caracteres)
  if (s.length === 8 && /^\d{8}$/.test(s)) {
    const mes = parseInt(s.slice(2, 4), 10);
    const ano = s.slice(4, 8);
    const idx = mes - 1;
    return idx >= 0 && idx < 12 ? `${MESES[idx]}/${ano}` : '';
  }

  // Formato DD/MM/AAAA (10 caracteres)
  if (s.length >= 10) {
    const mes = s.slice(3, 5);
    const ano = s.slice(6, 10);
    if (!mes || !ano) return '';
    const idx = parseInt(mes, 10) - 1;
    return idx >= 0 && idx < 12 ? `${MESES[idx]}/${ano}` : '';
  }

  return '';
}

/**
 * Verifica se CFOP é de consumo.
 */
function isCfopConsumo(cfop: string): boolean {
  return CFOP_CONSUMO.has(String(cfop || ''));
}

/**
 * Calcula valor unitário a partir de total e quantidade.
 */
function calcUnit(vlItem: string, qtd: string): number {
  const total = parseFloat(String(vlItem || '').replace(',', '.')) || 0;
  const q = parseFloat(String(qtd || '').replace(',', '.')) || 0;
  return q > 0 ? total / q : 0;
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
 * Cria objeto Item a partir dos campos brutos.
 */
function criarItem(campos: {
  nome: string;
  codigo: string;
  valorUnitario: string | number;
  valorTotal: string | number;
  quantidade: string | number;
  periodo: string;
  origem: Item['origem'];
  extra?: Partial<ItemExtra>;
}): Item {
  return {
    nome: campos.nome ?? '',
    codigo: normalizarCodigo(campos.codigo),
    valorUnitario: campos.valorUnitario ?? '',
    valorTotal: campos.valorTotal ?? '',
    quantidade: campos.quantidade ?? '',
    periodo: campos.periodo || '',
    origem: campos.origem,
    extra: campos.extra ?? {},
  };
}

// ============================================================
// Parsers principais
// ============================================================

/**
 * Parse de SPED de estoque (H005/H010).
 */
export function parseSpedEstoque(text: string): { periodo: string; items: Item[] } {
  const cadastro: Record<string, Record<string, string>> = {};
  const items: Item[] = [];
  let periodoArquivo = '';
  let ctxH005: Record<string, string> = {};

  for (const raw of text.split('\n')) {
    const parsed = splitSpedLine(raw);
    if (!parsed) continue;

    const { reg, valores } = parsed;

    if (reg === '0000') {
      periodoArquivo = periodoFromDate(valores[2] || '');
      continue;
    }

    if (reg === '0200') {
      const dict = zipToObj(LAYOUT['0200'], ajustar(valores, LAYOUT['0200'].length));
      cadastro[dict.COD_ITEM] = dict;
      continue;
    }

    if (reg === 'H005') {
      ctxH005 = zipToObj(LAYOUT.H005, ajustar(valores, LAYOUT.H005.length));
      continue;
    }

    if (reg !== 'H010') continue;

    const dict = zipToObj(LAYOUT.H010, ajustar(valores, LAYOUT.H010.length));
    const info = cadastro[dict.COD_ITEM] || {};
    const periodo = periodoFromDate(ctxH005.DT_INV) || periodoArquivo;

    items.push(
      criarItem({
        nome: info.DESCR_ITEM || dict.TXT_COMPL || '',
        codigo: dict.COD_ITEM,
        valorUnitario: dict.VL_UNIT,
        valorTotal: dict.VL_ITEM,
        quantidade: dict.QTD,
        periodo,
        origem: 'H010',
        extra: {
          dataInventario: formatSpedDate(ctxH005.DT_INV),
          valorInventario: ctxH005.VL_INV || '',
          motivoInventario: ctxH005.MOT_INV || '',
          cProd: dict.COD_ITEM,
          unidade: dict.UNID || info.UNID_INV || '',
          ncm: info.COD_NCM || '',
        },
      })
    );
  }

  return { periodo: items[0]?.periodo || periodoArquivo || 'Sem período', items };
}

/**
 * Parse de SPED de entradas (C100/C170).
 */
export function parseSpedEntradas(text: string): { periodo: string; items: Item[] } {
  const cadastro: Record<string, Record<string, string>> = {};
  const items: Item[] = [];
  let periodoArquivo = '';
  let ctxC100: Record<string, string> = {};

  for (const raw of text.split('\n')) {
    const parsed = splitSpedLine(raw);
    if (!parsed) continue;

    const { reg, valores } = parsed;

    if (reg === '0000') {
      periodoArquivo = periodoFromDate(valores[2] || '');
      continue;
    }

    if (reg === '0200') {
      const dict = zipToObj(LAYOUT['0200'], ajustar(valores, LAYOUT['0200'].length));
      cadastro[dict.COD_ITEM] = dict;
      continue;
    }

    if (reg === 'C100') {
      ctxC100 = zipToObj(LAYOUT.C100, ajustar(valores, LAYOUT.C100.length));
      continue;
    }

    if (reg !== 'C170') continue;
    if (ctxC100.IND_OPER !== '0') continue;

    const dict = zipToObj(LAYOUT.C170, ajustar(valores, LAYOUT.C170.length));
    if (isCfopConsumo(dict.CFOP)) continue;

    const info = cadastro[dict.COD_ITEM] || {};
    const periodo = periodoFromDate(ctxC100.DT_E_S || ctxC100.DT_DOC) || periodoArquivo;

    items.push(
      criarItem({
        nome: info.DESCR_ITEM || dict.DESCR_COMPL || '',
        codigo: dict.COD_ITEM,
        valorUnitario: calcUnit(dict.VL_ITEM, dict.QTD),
        valorTotal: dict.VL_ITEM,
        quantidade: dict.QTD,
        periodo,
        origem: 'C170',
        extra: {
          dataDocumento: formatSpedDate(ctxC100.DT_DOC),
          dataEntradaSaida: formatSpedDate(ctxC100.DT_E_S),
          numeroDocumento: ctxC100.NUM_DOC || '',
          serie: ctxC100.SER || '',
          cfop: dict.CFOP || '',
          cProd: dict.COD_ITEM,
          chaveNFe: ctxC100.CHV_NFE || '',
          unidade: dict.UNID || info.UNID_INV || '',
          ncm: info.COD_NCM || '',
        },
      })
    );
  }

  return { periodo: items[0]?.periodo || periodoArquivo || 'Sem período', items };
}

/**
 * Extrai ano de um arquivo SPED.
 */
export function extractAnoFromSped(text: string): string {
  for (const raw of text.split('\n').slice(0, 20)) {
    const parsed = splitSpedLine(raw);
    if (!parsed) continue;
    if (parsed.reg === '0000') {
      const dtFinal = parsed.valores[3] || parsed.valores[2] || '';
      if (dtFinal.length >= 8) return dtFinal.slice(-4);
      if (dtFinal.length >= 4) return dtFinal.slice(-4);
    }
  }
  return '';
}
