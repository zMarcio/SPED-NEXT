/**
 * @spec: PHASE-02
 * @epic: EPIC-02
 * @phase: PHASE-02
 */

import { describe, it, expect } from 'vitest';
import {
  normalizeText,
  normalizeCode,
  tokenize,
  findInventoryMatches,
  isGoodMatch,
  MIN_SCORE,
} from '@/lib/matching';
import type { Item, InventoryItem } from '@/types';

describe('Matching Module', () => {
  describe('normalizeText', () => {
    it('should remove accents', () => {
      expect(normalizeText('ÍMÃ DECORATIVO')).toBe('ima decorativo');
    });

    it('should collapse spaces', () => {
      expect(normalizeText('  multi   spaces  ')).toBe('multi spaces');
    });

    it('should lowercase', () => {
      expect(normalizeText('CONJUNTO DE MALAS')).toBe('conjunto de malas');
    });
  });

  describe('normalizeCode', () => {
    it('should remove REF- prefix', () => {
      expect(normalizeCode('REF-23329')).toBe('23329');
    });

    it('should remove leading zeros', () => {
      expect(normalizeCode('055')).toBe('55');
    });

    it('should remove special characters', () => {
      expect(normalizeCode('REF-23329-A')).toBe('23329a');
    });
  });

  describe('tokenize', () => {
    it('should split into tokens', () => {
      const tokens = tokenize('CONJUNTO DE MALAS COM 5 PEÇAS');
      expect(tokens).toContain('conjunto');
      expect(tokens).toContain('malas');
      expect(tokens).toContain('pecas');
    });

    it('should remove stop words', () => {
      const tokens = tokenize('CONJUNTO DE MALAS');
      expect(tokens).not.toContain('de');
    });

    it('should remove single char tokens', () => {
      const tokens = tokenize('ITEM A B C');
      expect(tokens).not.toContain('a');
      expect(tokens).not.toContain('b');
    });
  });

  describe('findInventoryMatches', () => {
    const inventory: InventoryItem[] = [
      { codigo: '55', nome: 'CONJUNTO DE MALAS COM 5 PEÇAS', disponivel: 100, ncm: '42021210', unidade: 'CJ', valorUnitario: 40 },
      { codigo: '70', nome: 'IMA DECORATIVO PARA GELADEIRA', disponivel: 5000, ncm: '85051100', unidade: 'UN', valorUnitario: 0.81 },
      { codigo: '30', nome: 'MOCHILA', disponivel: 200, ncm: '42029200', unidade: 'UN', valorUnitario: 12.79 },
    ];

    const exitItemExactMatch: Item = {
      codigo: '55',
      nome: 'CONJUNTO DE MALAS COM 5 PEÇAS',
      valorUnitario: 40,
      valorTotal: 4000,
      quantidade: 100,
      periodo: 'JAN/2024',
      origem: 'XML',
      extra: { ncm: '42021210' },
    };

    const exitItemDifferentCode: Item = {
      codigo: '316521078',
      nome: 'CONJUNTO DE MALAS COM 5 PEÇAS',
      valorUnitario: 40,
      valorTotal: 4000,
      quantidade: 100,
      periodo: 'JAN/2024',
      origem: 'XML',
      extra: { ncm: '42021210' },
    };

    const exitItemNoMatch: Item = {
      codigo: '999',
      nome: 'PRODUTO DIFERENTE',
      valorUnitario: 10,
      valorTotal: 100,
      quantidade: 10,
      periodo: 'JAN/2024',
      origem: 'XML',
      extra: { ncm: '99999999' },
    };

    it('should match exact code + name (score >= 55)', () => {
      const matches = findInventoryMatches(exitItemExactMatch, inventory);

      expect(matches.length).toBeGreaterThan(0);
      expect(matches[0].item.codigo).toBe('55');
      expect(matches[0].score).toBeGreaterThanOrEqual(MIN_SCORE);
    });

    it('should match different code but same name (score >= 55)', () => {
      const matches = findInventoryMatches(exitItemDifferentCode, inventory);

      expect(matches.length).toBeGreaterThan(0);
      // Nome exato (35) + NCM (25) = 60 >= 55
      expect(matches[0].score).toBeGreaterThanOrEqual(MIN_SCORE);
    });

    it('should not match completely different items', () => {
      const matches = findInventoryMatches(exitItemNoMatch, inventory);

      // Score should be low or no matches
      const goodMatches = matches.filter((m) => isGoodMatch(m.score));
      expect(goodMatches).toHaveLength(0);
    });

    it('should sort by score descending', () => {
      const matches = findInventoryMatches(exitItemExactMatch, inventory);

      for (let i = 1; i < matches.length; i++) {
        expect(matches[i - 1].score).toBeGreaterThanOrEqual(matches[i].score);
      }
    });
  });

  describe('isGoodMatch', () => {
    it('should return true for score >= MIN_SCORE', () => {
      expect(isGoodMatch(MIN_SCORE)).toBe(true);
      expect(isGoodMatch(MIN_SCORE + 10)).toBe(true);
    });

    it('should return false for score < MIN_SCORE', () => {
      expect(isGoodMatch(MIN_SCORE - 1)).toBe(false);
      expect(isGoodMatch(0)).toBe(false);
    });
  });

  describe('REF code matching', () => {
    it('should NOT match items with different REF codes even if name matches', () => {
      // Simula XML parser: código normalizado + original em extra.cProd
      const exitItem: Item = {
        nome: 'BOLSA FEMININA DE MAO DE MATERIAL TEXTIL 100% POLIESTER',
        codigo: '23406',
        valorUnitario: 4.20,
        valorTotal: 504,
        quantidade: 120,
        periodo: 'NOV/2024',
        origem: 'XML',
        extra: { ncm: '42022220', cProd: 'REF-23406' },
      };

      const inventoryItems: InventoryItem[] = [
        {
          codigo: '23405',
          nome: 'BOLSA FEMININA DE MAO DE MATERIAL TEXTIL 100% POLIESTER',
          disponivel: 80,
          ncm: '42022220',
          unidade: 'UN',
          valorUnitario: 4.20,
        },
        {
          codigo: '23406',
          nome: 'BOLSA FEMININA DE MAO DE MATERIAL TEXTIL 100% POLIESTER',
          disponivel: 120,
          ncm: '42022220',
          unidade: 'UN',
          valorUnitario: 4.20,
        },
      ];

      const matches = findInventoryMatches(exitItem, inventoryItems);

      // Should only match REF-23406, NOT REF-23405
      const goodMatches = matches.filter((m) => isGoodMatch(m.score));
      expect(goodMatches).toHaveLength(1);
      expect(goodMatches[0].item.codigo).toBe('23406');
    });

    it('should match items with same REF code', () => {
      const exitItem: Item = {
        nome: 'BOLSA FEMININA',
        codigo: '23406',
        valorUnitario: 4.20,
        valorTotal: 504,
        quantidade: 120,
        periodo: 'NOV/2024',
        origem: 'XML',
        extra: { ncm: '42022220', cProd: 'REF-23406' },
      };

      const inventoryItems: InventoryItem[] = [
        {
          codigo: '23406',
          nome: 'BOLSA FEMININA DE MAO DE MATERIAL TEXTIL 100% POLIESTER',
          disponivel: 120,
          ncm: '42022220',
          unidade: 'UN',
          valorUnitario: 4.20,
        },
      ];

      const matches = findInventoryMatches(exitItem, inventoryItems);
      const goodMatches = matches.filter((m) => isGoodMatch(m.score));
      expect(goodMatches).toHaveLength(1);
      expect(goodMatches[0].item.codigo).toBe('23406');
    });
  });
});
