/**
 * @spec: PHASE-02
 * @epic: EPIC-02
 * @phase: PHASE-02
 */

import type { Item, InventoryItem, MatchResult, ScoreMatching } from '@/types';

// ============================================================
// Unificação de Itens — Score Composto
// ============================================================

/**
 * Remove acentos, colapsa espaços, lowercase.
 */
export function normalizeText(str: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Remove prefixo REF-, zeros à esquerda, caracteres especiais.
 */
export function normalizeCode(str: string): string {
  return String(str || '')
    .replace(/^ref[- ]?/i, '')
    .replace(/^0+/, '')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}

/**
 * Tokeniza texto em palavras significativas.
 */
export function tokenize(str: string): string[] {
  const stopWords = new Set([
    'de', 'do', 'da', 'dos', 'das', 'e', 'ou', 'para', 'p', 'c', 'cm', 'mm',
    'kg', 'un', 'cx', 'pc', 'pt', 'ml', 'lt', 'm', 'mt',
  ]);
  return normalizeText(str)
    .split(/\s+/)
    .filter((t) => t.length > 1 && !stopWords.has(t));
}

/**
 * Verifica se o código contém prefixo REF.
 */
function hasRefPrefix(codigo: string): boolean {
  return /^REF[- ]?\d/i.test(String(codigo || ''));
}

/**
 * Calcula score composto para matching (0-95 pontos).
 *
 * | Critério | Máximo |
 * |----------|--------|
 * | Nome     | 35     |
 * | NCM      | 25     |
 * | Código   | 20     |
 * | Preço    | 15     |
 *
 * REGRA: Se o código original (extra.cProd) tem REF-, o código normalizado DEVE ser igual.
 */
function calcularScore(
  exitItem: { nome: string; codigo: string; ncm: string; preco: number; codigoOriginal?: string },
  invItem: InventoryItem
): ScoreMatching {
  const exitNome = normalizeText(exitItem.nome);
  const invNome = normalizeText(invItem.nome);
  const exitCode = normalizeCode(exitItem.codigo);
  const invCode = normalizeCode(invItem.codigo);
  const exitNcm = String(exitItem.ncm || '').replace(/\D/g, '');
  const invNcm = String(invItem.ncm || '').replace(/\D/g, '');
  const exitPreco = exitItem.preco;
  const invPreco = invItem.valorUnitario;

  // REGRA: Se o código original tem REF-, o código normalizado DEVE ser igual
  const codigoOriginal = exitItem.codigoOriginal || exitItem.codigo;
  if (hasRefPrefix(codigoOriginal) && exitCode !== invCode) {
    return { nome: 0, ncm: 0, codigo: 0, preco: 0, total: 0 };
  }

  // 1. NOME (35 pontos) — só match exato pontua
  let scoreNome = 0;
  if (exitNome && invNome && exitNome === invNome) {
    scoreNome = 35;
  }

  // 2. NCM (25 pontos) — match exato
  let scoreNcm = 0;
  if (exitNcm && invNcm && exitNcm === invNcm) {
    scoreNcm = 25;
  }

  // 3. CÓDIGO (20 pontos) — match exato
  let scoreCodigo = 0;
  if (exitCode && invCode && exitCode === invCode) {
    scoreCodigo = 20;
  }

  // 4. PREÇO (15 pontos) — coerência de valor
  let scorePreco = 0;
  if (exitPreco > 0 && invPreco > 0) {
    const diff = Math.abs(exitPreco - invPreco) / Math.max(exitPreco, invPreco);
    if (diff <= 0.05) scorePreco = 15;
    else if (diff <= 0.15) scorePreco = 10;
    else if (diff <= 0.30) scorePreco = 5;
  }

  return {
    nome: scoreNome,
    ncm: scoreNcm,
    codigo: scoreCodigo,
    preco: scorePreco,
    total: scoreNome + scoreNcm + scoreCodigo + scorePreco,
  };
}

/**
 * Threshold mínimo de score para considerar match.
 */
export const MIN_SCORE = 55;

/**
 * Encontra matches para um item de saída no inventário.
 * Retorna matches ordenados por score decrescente.
 */
export function findInventoryMatches(exitItem: Item, inventoryItems: InventoryItem[]): MatchResult[] {
  const exitPreco = parseFloat(String(exitItem.valorUnitario || '0').replace(',', '.')) || 0;

  const matches: MatchResult[] = [];

  for (const invItem of inventoryItems) {
    const score = calcularScore(
      {
        nome: exitItem.nome,
        codigo: exitItem.codigo,
        ncm: exitItem.extra?.ncm || '',
        preco: exitPreco,
        codigoOriginal: exitItem.extra?.cProd,
      },
      invItem
    );

    if (score.total > 0) {
      matches.push({ item: invItem, score: score.total });
    }
  }

  // Ordenar por score decrescente
  matches.sort((a, b) => b.score - a.score);
  return matches;
}

/**
 * Verifica se um item é o melhor match (score >= MIN_SCORE).
 */
export function isGoodMatch(score: number): boolean {
  return score >= MIN_SCORE;
}
