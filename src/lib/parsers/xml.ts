/**
 * @spec: US-006/US-007
 * @epic: EPIC-01/EPIC-06
 * @phase: PHASE-01-2/PHASE-06-10
 */

import { XMLParser } from 'fast-xml-parser';
import type { Item, ItemExtra } from '@/types';

// ============================================================
// NF-e XML Parser — Notas fiscais de saída e importação
// ============================================================

/** CFOPs de consumo (excluídos do Kardex) */
const CFOP_CONSUMO = new Set(['1556', '2556']);

/** Parser XML reutilizável */
const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  removeNSPrefix: true,
  parseTagValue: false,
  trimValues: true,
});

// ============================================================
// Funções utilitárias
// ============================================================

/**
 * Extrai período (MÊS/ANO) de uma data ISO.
 */
function periodoFromDate(dateStr: string): string {
  const s = String(dateStr || '');
  const match = s.match(/(\d{4})-(\d{2})/);
  if (!match) return '';
  const ano = match[1];
  const mes = match[2];
  const MESES = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
  const idx = parseInt(mes, 10) - 1;
  return idx >= 0 && idx < 12 ? `${MESES[idx]}/${ano}` : '';
}

/**
 * Verifica se CFOP é de consumo.
 */
function isCfopConsumo(cfop: string): boolean {
  return CFOP_CONSUMO.has(String(cfop || ''));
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
 * Obtém valor de tag de forma segura.
 */
function getTagValue(obj: Record<string, unknown>, tag: string): string {
  const val = obj[tag];
  if (val == null) return '';
  if (typeof val === 'string') return val;
  if (typeof val === 'number') return String(val);
  return '';
}

/**
 * Obtém atributo de forma segura.
 */
function getAttr(obj: Record<string, unknown>, prefix: string, tag: string): string {
  const key = `${prefix}${tag}`;
  const val = obj[key];
  if (val == null) return '';
  return String(val);
}

// ============================================================
// Parser principal
// ============================================================

/**
 * Parse de XML de NF-e (saída ou importação).
 */
export function parseNFeXml(xmlText: string): { periodo: string; items: Item[] } {
  let parsed: Record<string, unknown>;
  try {
    parsed = xmlParser.parse(xmlText);
  } catch {
    throw new Error('XML inválido ou corrompido.');
  }

  // Buscar nfeProc > NFe > infNFe
  const nfeProc = parsed['nfeProc'] as Record<string, unknown> | undefined;
  if (!nfeProc) throw new Error('Elemento nfeProc não encontrado.');

  const NFe = nfeProc['NFe'] as Record<string, unknown> | undefined;
  if (!NFe) throw new Error('Elemento NFe não encontrado.');

  const infNFe = NFe['infNFe'] as Record<string, unknown> | undefined;
  if (!infNFe) throw new Error('Elemento infNFe não encontrado.');

  // Chave NF-e
  const chaveNFe = getAttr(infNFe, '@_', 'Id').replace(/^NFe/, '');

  // Dados do documento
  const ide = infNFe['ide'] as Record<string, unknown> | undefined;
  const dhEmi = ide ? getTagValue(ide, 'dhEmi') : '';
  const periodo = periodoFromDate(dhEmi) || 'Sem período';
  const numero = ide ? getTagValue(ide, 'nNF') : '';
  const serie = ide ? getTagValue(ide, 'serie') : '';

  // Itens (det)
  const infNFeDet = infNFe['det'];
  const dets = Array.isArray(infNFeDet) ? infNFeDet : infNFeDet ? [infNFeDet] : [];

  const items: Item[] = [];
  for (const det of dets) {
    if (typeof det !== 'object' || det === null) continue;
    const detObj = det as Record<string, unknown>;
    const prod = detObj['prod'] as Record<string, unknown> | undefined;
    if (!prod) continue;

    const cfop = getTagValue(prod, 'CFOP');
    if (isCfopConsumo(cfop)) continue;

    items.push({
      nome: getTagValue(prod, 'xProd'),
      codigo: normalizarCodigo(getTagValue(prod, 'cProd')),
      valorUnitario: getTagValue(prod, 'vUnCom'),
      valorTotal: getTagValue(prod, 'vProd'),
      quantidade: getTagValue(prod, 'qCom'),
      periodo,
      origem: 'XML',
      extra: {
        numeroDocumento: numero,
        serie,
        chaveNFe,
        cfop,
        cProd: getTagValue(prod, 'cProd'),
        unidade: getTagValue(prod, 'uCom'),
        ncm: getTagValue(prod, 'NCM'),
      },
    });
  }

  return { periodo, items };
}

/**
 * Extrai ano de um XML.
 */
export function extractAnoFromXml(xmlText: string): string {
  const match = xmlText.match(/<dhEmi>([^<]+)<\/dhEmi>/);
  if (match) {
    const dt = match[1];
    const yearMatch = dt.match(/(\d{4})/);
    if (yearMatch) return yearMatch[1];
  }
  return '';
}
