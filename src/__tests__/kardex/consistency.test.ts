/**
 * @spec: US-008
 * @epic: EPIC-03/EPIC-04
 * @phase: PHASE-03/PHASE-04
 */

import { describe, it, expect } from 'vitest';
import { buildKardex, parseNum } from '@/lib/kardex';
import { detectarDivergencias, getDetalheDivergencia } from '@/lib/divergence';
import type { Lote } from '@/types';

describe('Kardex — Consistência de dados', () => {
  const estoqueInicial: Lote = {
    id: 'lote_1',
    tipo: 'estoque_inicial_sped',
    nomeArquivo: 'sped_jan.txt',
    periodo: 'JAN/2024',
    itens: [
      { nome: 'BOLSA FEMININA', codigo: '23406', valorUnitario: 4.20, valorTotal: 504, quantidade: 120, periodo: 'JAN/2024', origem: 'H010', extra: {} },
      { nome: 'GARRAFA TERMICA', codigo: '23397', valorUnitario: 6.16, valorTotal: 6160, quantidade: 1000, periodo: 'JAN/2024', origem: 'H010', extra: {} },
    ],
    anoFiscal: '2024',
    importadoEm: '2024-01-01T00:00:00Z',
  };

  const entrada: Lote = {
    id: 'lote_2',
    tipo: 'entrada_sped',
    nomeArquivo: 'sped_fev.txt',
    periodo: 'FEV/2024',
    itens: [
      { nome: 'BOLSA FEMININA', codigo: '23406', valorUnitario: 4.20, valorTotal: 504, quantidade: 120, periodo: 'FEV/2024', origem: 'C170', extra: {} },
    ],
    anoFiscal: '2024',
    importadoEm: '2024-01-01T00:00:00Z',
  };

  const saida: Lote = {
    id: 'lote_3',
    tipo: 'saida_xml',
    nomeArquivo: '23241174133414000125550010000001101233341176.xml',
    periodo: 'NOV/2024',
    itens: [
      { nome: 'BOLSA FEMININA', codigo: '23406', valorUnitario: 4.20, valorTotal: 924, quantidade: 220, periodo: 'NOV/2024', origem: 'XML', extra: {} },
    ],
    anoFiscal: '2024',
    importadoEm: '2024-01-01T00:00:00Z',
  };

  it('saldo = inicial + entradas - saídas', () => {
    const result = buildKardex([estoqueInicial, entrada, saida]);
    const item = result.items.find((i) => i.codigo === '23406');

    expect(item).toBeDefined();
    expect(item!.qtdInicial).toBe(120);
    expect(item!.qtdEntradas).toBe(120);
    expect(item!.qtdSaidas).toBe(220);
    expect(item!.saldoFinal).toBe(20); // 120 + 120 - 220
  });

  it('saldo negativo é detectado como divergência', () => {
    const saidaMaior: Lote = {
      ...saida,
      itens: [{ ...saida.itens[0], quantidade: 300 }],
    };

    const result = buildKardex([estoqueInicial, entrada, saidaMaior]);
    const item = result.items.find((i) => i.codigo === '23406');

    expect(item).toBeDefined();
    expect(item!.saldoFinal).toBe(-60); // 120 + 120 - 300

    const divergencias = detectarDivergencias([estoqueInicial, entrada, saidaMaior]);
    expect(divergencias.totalDivergencias).toBe(1);
    expect(divergencias.itens[0].codigo).toBe('23406');
  });

  it('saldo zero não é divergência', () => {
    const saidaExata: Lote = {
      ...saida,
      itens: [{ ...saida.itens[0], quantidade: 240 }],
    };

    const result = buildKardex([estoqueInicial, entrada, saidaExata]);
    const item = result.items.find((i) => i.codigo === '23406');

    expect(item).toBeDefined();
    expect(item!.saldoFinal).toBe(0); // 120 + 120 - 240

    const divergencias = detectarDivergencias([estoqueInicial, entrada, saidaExata]);
    expect(divergencias.totalDivergencias).toBe(0);
  });

  it('itens com saldo > 0 não são divergência', () => {
    const saidaPequena: Lote = {
      ...saida,
      itens: [{ ...saida.itens[0], quantidade: 50 }],
    };

    const divergencias = detectarDivergencias([estoqueInicial, entrada, saidaPequena]);
    expect(divergencias.totalDivergencias).toBe(0);
  });

  it('notasSaidas contém os últimos 4 dígitos do arquivo XML', () => {
    const result = buildKardex([estoqueInicial, entrada, saida]);
    const item = result.items.find((i) => i.codigo === '23406');

    expect(item).toBeDefined();
    expect(item!.notasSaidas).toContain('1176');
  });

  it('periodosSped contém os períodos das entradas', () => {
    const result = buildKardex([estoqueInicial, entrada, saida]);
    const item = result.items.find((i) => i.codigo === '23406');

    expect(item).toBeDefined();
    expect(item!.periodosSped).toContain('JAN/2024');
    expect(item!.periodosSped).toContain('FEV/2024');
  });

  it('divergência inclui mesesExcedentes', () => {
    const saidaMaior: Lote = {
      ...saida,
      itens: [{ ...saida.itens[0], quantidade: 300 }],
    };

    const divergencias = detectarDivergencias([estoqueInicial, entrada, saidaMaior]);
    const item = divergencias.itens.find((i) => i.codigo === '23406');

    expect(item).toBeDefined();
    expect(item!.mesesExcedentes).toBeTruthy();
  });

  it('detalhe retorna timeline com períodos', () => {
    const saidaMaior: Lote = {
      ...saida,
      itens: [{ ...saida.itens[0], quantidade: 300 }],
    };

    const divergencias = detectarDivergencias([estoqueInicial, entrada, saidaMaior]);
    const item = divergencias.itens.find((i) => i.codigo === '23406');

    expect(item).toBeDefined();

    const detalhe = getDetalheDivergencia(item!, [estoqueInicial, entrada, saidaMaior]);
    expect(detalhe.entradas.length).toBeGreaterThan(0);
    expect(detalhe.saidas.length).toBeGreaterThan(0);
    expect(detalhe.saldoAcumulado.length).toBeGreaterThan(0);
  });

  it('itens de consumo (só saídas, sem estoque) não são listados', () => {
    const saidaConsumo: Lote = {
      id: 'lote_saida_consumo',
      tipo: 'saida_xml',
      nomeArquivo: 'consumo.xml',
      periodo: 'FEV/2024',
      itens: [
        { nome: 'ITEM CONSUMO', codigo: '999', valorUnitario: 5, valorTotal: 1000, quantidade: 200, periodo: 'FEV/2024', origem: 'XML', extra: {} },
      ],
      anoFiscal: '2024',
      importadoEm: '2024-01-01T00:00:00Z',
    };

    const divergencias = detectarDivergencias([saidaConsumo]);
    expect(divergencias.totalDivergencias).toBe(0);
  });

  it('múltiplos itens com divergência são listados', () => {
    const estoque2: Lote = {
      ...estoqueInicial,
      itens: [
        { nome: 'ITEM A', codigo: '100', valorUnitario: 10, valorTotal: 100, quantidade: 10, periodo: 'JAN/2024', origem: 'H010', extra: {} },
        { nome: 'ITEM B', codigo: '200', valorUnitario: 20, valorTotal: 200, quantidade: 10, periodo: 'JAN/2024', origem: 'H010', extra: {} },
      ],
    };

    const saida2: Lote = {
      ...saida,
      itens: [
        { nome: 'ITEM A', codigo: '100', valorUnitario: 10, valorTotal: 300, quantidade: 30, periodo: 'FEV/2024', origem: 'XML', extra: {} },
        { nome: 'ITEM B', codigo: '200', valorUnitario: 20, valorTotal: 400, quantidade: 20, periodo: 'FEV/2024', origem: 'XML', extra: {} },
      ],
    };

    const divergencias = detectarDivergencias([estoque2, saida2]);
    expect(divergencias.totalDivergencias).toBe(2);
  });
});

describe('Kardex — parseNum edge cases', () => {
  it('parseNum: "1.680,00" → 1680', () => {
    expect(parseNum('1.680,00')).toBe(1680);
  });

  it('parseNum: "960" → 960', () => {
    expect(parseNum('960')).toBe(960);
  });

  it('parseNum: "960.00" → 960 (formato inglês)', () => {
    expect(parseNum('960.00')).toBe(960);
  });

  it('parseNum: "1.000,00" → 1000 (pt-BR com vírgula)', () => {
    expect(parseNum('1.000,00')).toBe(1000);
  });

  it('parseNum: 0 → 0', () => {
    expect(parseNum(0)).toBe(0);
  });

  it('parseNum: string vazia → 0', () => {
    expect(parseNum('')).toBe(0);
  });
});
