/**
 * @spec: US-006
 * @epic: EPIC-04
 * @phase: PHASE-04
 */

import { describe, it, expect } from 'vitest';
import { detectarDivergencias, getDetalheDivergencia } from '@/lib/divergence';
import type { Lote } from '@/types';

describe('Divergence Module', () => {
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
        valorTotal: 500,
        quantidade: 50,
        periodo: 'JAN/2024',
        origem: 'H010',
        extra: {},
      },
    ],
    anoFiscal: '2024',
    importadoEm: '2024-01-01T00:00:00Z',
  };

  const saidaMaiorQueEstoque: Lote = {
    id: 'lote_2',
    tipo: 'saida_xml',
    nomeArquivo: '23240174133414000125550010000000551209090055.xml',
    periodo: 'FEV/2024',
    itens: [
      {
        nome: 'ITEM A',
        codigo: '055',
        valorUnitario: 15,
        valorTotal: 1500,
        quantidade: 100,
        periodo: 'FEV/2024',
        origem: 'XML',
        extra: {},
      },
    ],
    anoFiscal: '2024',
    importadoEm: '2024-01-01T00:00:00Z',
  };

  const saidaNormal: Lote = {
    id: 'lote_3',
    tipo: 'saida_xml',
    nomeArquivo: '23240174133414000125550010000000561209090057.xml',
    periodo: 'FEV/2024',
    itens: [
      {
        nome: 'ITEM A',
        codigo: '055',
        valorUnitario: 15,
        valorTotal: 300,
        quantidade: 20,
        periodo: 'FEV/2024',
        origem: 'XML',
        extra: {},
      },
    ],
    anoFiscal: '2024',
    importadoEm: '2024-01-01T00:00:00Z',
  };

  describe('detectarDivergencias', () => {
    it('should detect items with negative balance', () => {
      const result = detectarDivergencias([estoqueInicial, saidaMaiorQueEstoque]);

      expect(result.totalDivergencias).toBe(1);
      expect(result.itens[0].codigo).toBe('55');
      expect(result.itens[0].saldoFinal).toBe(-50); // 50 - 100
    });

    it('should not detect items with positive balance', () => {
      const result = detectarDivergencias([estoqueInicial, saidaNormal]);

      expect(result.totalDivergencias).toBe(0);
      expect(result.itens).toHaveLength(0);
    });

    it('should return empty when no data', () => {
      const result = detectarDivergencias([]);

      expect(result.totalDivergencias).toBe(0);
    });

    it('should include month that exceeded', () => {
      const result = detectarDivergencias([estoqueInicial, saidaMaiorQueEstoque]);

      expect(result.itens[0].mesesExcedentes).toContain('FEV/2024');
    });

    it('should include entrada_xml in balance calculation', () => {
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
            extra: { cfop: '3102' },
          },
        ],
        anoFiscal: '2024',
        importadoEm: '2024-01-01T00:00:00Z',
      };

      // Com entrada_xml, o saldo fica: 50 (inicial) + 50 (entrada_xml) - 100 (saida) = 0
      const result = detectarDivergencias([estoqueInicial, entradaXml, saidaMaiorQueEstoque]);

      expect(result.totalDivergencias).toBe(0);
    });
  });

  describe('getDetalheDivergencia', () => {
    it('should return timeline for specific item', () => {
      const divergencias = detectarDivergencias([estoqueInicial, saidaMaiorQueEstoque]);
      const detalhe = getDetalheDivergencia(divergencias.itens[0], [
        estoqueInicial,
        saidaMaiorQueEstoque,
      ]);

      // 2 períodos ordenados alfabeticamente: FEV/2024, JAN/2024
      expect(detalhe.entradas).toHaveLength(2);
      expect(detalhe.saidas).toHaveLength(2);

      // Total de entradas = 50 (JAN/2024)
      const totalEntradas = detalhe.entradas.reduce((s, e) => s + e.qtd, 0);
      expect(totalEntradas).toBe(50);

      // Total de saídas = 100 (FEV/2024)
      const totalSaidas = detalhe.saidas.reduce((s, e) => s + e.qtd, 0);
      expect(totalSaidas).toBe(100);
    });

    it('should calculate running balance', () => {
      const divergencias = detectarDivergencias([estoqueInicial, saidaMaiorQueEstoque]);
      const detalhe = getDetalheDivergencia(divergencias.itens[0], [
        estoqueInicial,
        saidaMaiorQueEstoque,
      ]);

      expect(detalhe.saldoAcumulado).toHaveLength(2);
      // Saldo final deve ser -50 (50 - 100)
      const saldoFinal = detalhe.saldoAcumulado[detalhe.saldoAcumulado.length - 1].saldo;
      expect(saldoFinal).toBe(-50);
    });
  });
});
