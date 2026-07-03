/**
 * @spec: US-006
 * @epic: EPIC-03
 * @phase: PHASE-03
 */

import { describe, it, expect } from 'vitest';
import { buildKardex, parseNum } from '@/lib/kardex';
import type { Lote, Item } from '@/types';

describe('Kardex Module', () => {
  describe('parseNum', () => {
    it('should parse comma decimal', () => {
      expect(parseNum('1.000,50')).toBe(1000.5);
    });

    it('should parse dot decimal', () => {
      expect(parseNum('1000.50')).toBe(1000.5);
    });

    it('should handle empty string', () => {
      expect(parseNum('')).toBe(0);
    });

    it('should handle number input', () => {
      expect(parseNum(42)).toBe(42);
    });
  });

  describe('buildKardex', () => {
    const estoqueInicial: Lote = {
      id: 'lote_1',
      tipo: 'estoque_inicial_sped',
      nomeArquivo: 'sped.txt',
      periodo: 'JAN/2024',
      itens: [
        {
          nome: 'ITEM A',
          codigo: '055',
          valorUnitario: 10,
          valorTotal: 1000,
          quantidade: 100,
          periodo: 'JAN/2024',
          origem: 'H010',
          extra: { unidade: 'UN', ncm: '12345678' },
        },
      ],
      anoFiscal: '2024',
      importadoEm: '2024-01-01T00:00:00Z',
    };

    const entrada: Lote = {
      id: 'lote_2',
      tipo: 'entrada_sped',
      nomeArquivo: 'sped_ent.txt',
      periodo: 'FEV/2024',
      itens: [
        {
          nome: 'ITEM A',
          codigo: '055',
          valorUnitario: 12,
          valorTotal: 600,
          quantidade: 50,
          periodo: 'FEV/2024',
          origem: 'C170',
          extra: { unidade: 'UN', ncm: '12345678', cfop: '5102' },
        },
      ],
      anoFiscal: '2024',
      importadoEm: '2024-01-01T00:00:00Z',
    };

    const saida: Lote = {
      id: 'lote_3',
      tipo: 'saida_xml',
      nomeArquivo: '23240174133414000125550010000000551209090055.xml',
      periodo: 'MAR/2024',
      itens: [
        {
          nome: 'ITEM A',
          codigo: '055',
          valorUnitario: 15,
          valorTotal: 450,
          quantidade: 30,
          periodo: 'MAR/2024',
          origem: 'XML',
          extra: { unidade: 'UN', ncm: '12345678', cfop: '5102' },
        },
      ],
      anoFiscal: '2024',
      importadoEm: '2024-01-01T00:00:00Z',
    };

    it('should return insufficient when no estoque inicial', () => {
      const result = buildKardex([]);

      expect(result.insufficient).toBe(true);
      expect(result.items).toHaveLength(0);
    });

    it('should calculate saldo correctly', () => {
      const result = buildKardex([estoqueInicial, entrada, saida]);

      expect(result.insufficient).toBe(false);
      expect(result.items).toHaveLength(1);

      const item = result.items[0];
      expect(item.codigo).toBe('55');
      expect(item.qtdInicial).toBe(100);
      expect(item.qtdEntradas).toBe(50);
      expect(item.qtdSaidas).toBe(30);
      expect(item.saldoFinal).toBe(120); // 100 + 50 - 30
    });

    it('should normalize codes', () => {
      const result = buildKardex([estoqueInicial]);

      expect(result.items[0].codigo).toBe('55');
    });

    it('should return inicial mode without processing exits', () => {
      const result = buildKardex([estoqueInicial, saida], 'inicial');

      expect(result.items).toHaveLength(1);
      expect(result.items[0].qtdInicial).toBe(100);
      expect(result.items[0].qtdSaidas).toBe(0);
    });

    it('should include entrada_xml items in entradas', () => {
      const entradaXml: Lote = {
        id: 'lote_xml',
        tipo: 'entrada_xml',
        nomeArquivo: '23241274133414000125550010000001521063701480.xml',
        periodo: 'MAR/2024',
        itens: [
          {
            nome: 'ITEM A',
            codigo: '055',
            valorUnitario: 15,
            valorTotal: 750,
            quantidade: 50,
            periodo: 'MAR/2024',
            origem: 'XML',
            extra: { unidade: 'UN', ncm: '12345678', cfop: '3102' },
          },
        ],
        anoFiscal: '2024',
        importadoEm: '2024-01-01T00:00:00Z',
      };

      const result = buildKardex([estoqueInicial, entradaXml]);

      expect(result.insufficient).toBe(false);
      expect(result.items).toHaveLength(1);
      expect(result.items[0].qtdEntradas).toBe(50);
      expect(result.items[0].saldoFinal).toBe(150); // 100 + 50
    });

    it('should distribute exits proportionally when multiple matches', () => {
      const multiItemEstoque: Lote = {
        ...estoqueInicial,
        itens: [
          {
            nome: 'ITEM A',
            codigo: '055',
            valorUnitario: 10,
            valorTotal: 500,
            quantidade: 50,
            periodo: 'JAN/2024',
            origem: 'H010',
            extra: { unidade: 'UN', ncm: '12345678' },
          },
          {
            nome: 'ITEM A',
            codigo: '056',
            valorUnitario: 10,
            valorTotal: 500,
            quantidade: 50,
            periodo: 'JAN/2024',
            origem: 'H010',
            extra: { unidade: 'UN', ncm: '12345678' },
          },
        ],
      };

      const multiItemSaida: Lote = {
        ...saida,
        itens: [
          {
            nome: 'ITEM A',
            codigo: '055',
            valorUnitario: 15,
            valorTotal: 750,
            quantidade: 50,
            periodo: 'MAR/2024',
            origem: 'XML',
            extra: { unidade: 'UN', ncm: '12345678', cfop: '5102' },
          },
        ],
      };

      const result = buildKardex([multiItemEstoque, multiItemSaida]);

      expect(result.items).toHaveLength(2);

      // Ambos devem ter saídas distribuídas
      const totalSaidas = result.items.reduce((s, i) => s + i.qtdSaidas, 0);
      expect(totalSaidas).toBe(50);
    });
  });
});
