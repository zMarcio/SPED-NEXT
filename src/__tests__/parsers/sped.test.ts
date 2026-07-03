/**
 * @spec: PHASE-01-1
 * @epic: EPIC-01
 * @phase: PHASE-01-1
 */

import { describe, it, expect } from 'vitest';
import { parseSpedEstoque, parseSpedEntradas, extractAnoFromSped } from '@/lib/parsers/sped';

describe('SPED Parser', () => {
  // Formato SPED: campos separados por |
  // 0000: registro|tipo|dt_ini|dt_fin|...|nome_emp|...|cnpj|...
  // H005: registro|dt_inv|vl_inv|mot_inv
  // H010: registro|cod_item|unid|qtd|vl_unit|vl_item|ind_prop|...
  const spedEstoque = `|0000|002|01012024|01312024|||GT CONTABILIDADE||060126620||||
|0200|055|CONJUNTO DE MALAS COM 5 PEÇAS|||CJ|00|||||||
|0200|070|IMA DECORATIVO PARA GELADEIRA|||UN|00|||||||
|H005|01012024|4050|00|
|H010|055|CJ|25|40|1000|0||||
|H010|070|UN|5000|0,81|4050|0||||`;

  // C100: registro|ind_oper|ind_emit|cod_part|cod_mod|cod_sit|ser|num_doc|chv_nfe|dt_doc|dt_e_s|vl_doc|...
  // C170: registro|num_item|cod_item|descr_compl|qtd|unid|vl_item|vl_desc|ind_mov|cst_icms|cfop|...
  const spedEntradas = `|0000|002|01012024|01312024|||GT CONTABILIDADE||060126620||||
|0200|055|CONJUNTO DE MALAS COM 5 PEÇAS|||CJ|00|||||||
|C100|0|1|055001|00|1|000001|12345678901234567890123456789012345678901234|01012024|01012024|1000,00|||||||||||
|C170|1|055||100|UN|1000,00|||00|5102|||||||||||||||||`;

  describe('parseSpedEstoque', () => {
    it('should parse H010 items correctly', () => {
      const result = parseSpedEstoque(spedEstoque);

      expect(result.items).toHaveLength(2);
      expect(result.items[0].codigo).toBe('55');
      expect(result.items[0].nome).toBe('CONJUNTO DE MALAS COM 5 PEÇAS');
      expect(result.items[0].quantidade).toBe('25');
    });

    it('should normalize codes (remove leading zeros)', () => {
      const result = parseSpedEstoque(spedEstoque);

      expect(result.items[0].codigo).toBe('55');
      expect(result.items[1].codigo).toBe('70');
    });

    it('should extract periodo from 0000 register', () => {
      const result = parseSpedEstoque(spedEstoque);

      expect(result.periodo).toBe('JAN/2024');
    });
  });

  describe('parseSpedEntradas', () => {
    it('should parse C170 items correctly', () => {
      const result = parseSpedEntradas(spedEntradas);

      expect(result.items).toHaveLength(1);
      expect(result.items[0].codigo).toBe('55');
      expect(result.items[0].nome).toBe('CONJUNTO DE MALAS COM 5 PEÇAS');
      expect(result.items[0].quantidade).toBe('100');
      expect(result.items[0].origem).toBe('C170');
    });

    it('should extract CFOP from C170', () => {
      const result = parseSpedEntradas(spedEntradas);

      expect(result.items[0].extra.cfop).toBe('5102');
    });

    it('should skip items with consumption CFOP', () => {
      const spedComConsumo = `|0000|002|01012024|01312024|||GT||060126620||||
|0200|055|ITEM|||UN|00|||||||
|C100|0|1|055001|00|1|000001|12345678901234567890123456789012345678901234|01012024|01012024|1000,00|||||||||||
|C170|1|055||10|UN|100,00|||00|1556|||||||||||||||||`;

      const result = parseSpedEntradas(spedComConsumo);

      expect(result.items).toHaveLength(0);
    });
  });

  describe('extractAnoFromSped', () => {
    it('should extract year from SPED', () => {
      const ano = extractAnoFromSped(spedEstoque);

      expect(ano).toBe('2024');
    });
  });
});
