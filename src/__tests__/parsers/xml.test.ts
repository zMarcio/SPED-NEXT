/**
 * @spec: US-006/US-007
 * @epic: EPIC-01/EPIC-06
 * @phase: PHASE-01-2/PHASE-06-10
 */

import { describe, it, expect } from 'vitest';
import { parseNFeXml, extractAnoFromXml } from '@/lib/parsers/xml';

describe('XML Parser (fast-xml-parser)', () => {
  const xmlSaida = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe>
    <infNFe Id="NFe12345678901234567890123456789012345678901234">
      <ide>
        <cUF>23</cUF>
        <nNF>123</nNF>
        <serie>1</serie>
        <dhEmi>2024-01-15T10:00:00-03:00</dhEmi>
      </ide>
      <det nItem="1">
        <prod>
          <cProd>055</cProd>
          <xProd>ITEM TESTE</xProd>
          <qCom>10.0000</qCom>
          <vUnCom>10.00</vUnCom>
          <vProd>100.00</vProd>
          <uCom>UN</uCom>
          <CFOP>5102</CFOP>
          <NCM>12345678</NCM>
        </prod>
      </det>
      <det nItem="2">
        <prod>
          <cProd>070</cProd>
          <xProd>OUTRO ITEM</xProd>
          <qCom>5.0000</qCom>
          <vUnCom>20.00</vUnCom>
          <vProd>100.00</vProd>
          <uCom>UN</uCom>
          <CFOP>5102</CFOP>
          <NCM>87654321</NCM>
        </prod>
      </det>
    </infNFe>
  </NFe>
</nfeProc>`;

  const xmlImportacao = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe>
    <infNFe Id="NFe98765432109876543210987654321098765432109876">
      <ide>
        <cUF>23</cUF>
        <nNF>456</nNF>
        <serie>1</serie>
        <dhEmi>2024-03-10T14:30:00-03:00</dhEmi>
      </ide>
      <det nItem="1">
        <prod>
          <cProd>23441</cProd>
          <xProd>MINIVENTILADOR REF-23441</xProd>
          <qCom>100.0000</qCom>
          <vUnCom>15.80</vUnCom>
          <vProd>1580.00</vProd>
          <uCom>UN</uCom>
          <CFOP>3102</CFOP>
          <NCM>84145100</NCM>
        </prod>
      </det>
    </infNFe>
  </NFe>
</nfeProc>`;

  const xmlCfopConsumo = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe>
    <infNFe Id="NFe11111111111111111111111111111111111111111111">
      <ide>
        <nNF>789</nNF>
        <serie>1</serie>
        <dhEmi>2024-06-20T09:00:00-03:00</dhEmi>
      </ide>
      <det nItem="1">
        <prod>
          <cProd>999</cProd>
          <xProd>ITEM CONSUMO</xProd>
          <qCom>10.0000</qCom>
          <vUnCom>5.00</vUnCom>
          <vProd>50.00</vProd>
          <uCom>UN</uCom>
          <CFOP>1556</CFOP>
          <NCM>12345678</NCM>
        </prod>
      </det>
    </infNFe>
  </NFe>
</nfeProc>`;

  describe('parseNFeXml', () => {
    it('should parse exit XML with multiple items', () => {
      const result = parseNFeXml(xmlSaida);

      expect(result.periodo).toBe('JAN/2024');
      expect(result.items).toHaveLength(2);
      expect(result.items[0].codigo).toBe('55');
      expect(result.items[0].nome).toBe('ITEM TESTE');
      expect(result.items[0].quantidade).toBe('10.0000');
      expect(result.items[0].extra.cfop).toBe('5102');
      expect(result.items[0].extra.chaveNFe).toBe('12345678901234567890123456789012345678901234');
    });

    it('should parse import XML with CFOP 3102', () => {
      const result = parseNFeXml(xmlImportacao);

      expect(result.periodo).toBe('MAR/2024');
      expect(result.items).toHaveLength(1);
      expect(result.items[0].extra.cfop).toBe('3102');
      expect(result.items[0].extra.cProd).toBe('23441');
    });

    it('should filter out CFOP 1556 (consumo)', () => {
      const result = parseNFeXml(xmlCfopConsumo);

      expect(result.items).toHaveLength(0);
    });

    it('should filter out CFOP 2556 (consumo)', () => {
      const xml2556 = xmlCfopConsumo.replace('1556', '2556');
      const result = parseNFeXml(xml2556);

      expect(result.items).toHaveLength(0);
    });

    it('should handle invalid XML', () => {
      expect(() => parseNFeXml('not xml at all')).toThrow();
    });

    it('should handle missing nfeProc', () => {
      const xml = '<root><NFe></NFe></root>';
      expect(() => parseNFeXml(xml)).toThrow();
    });

    it('should handle missing infNFe', () => {
      const xml = '<root><nfeProc><NFe></NFe></nfeProc></root>';
      expect(() => parseNFeXml(xml)).toThrow();
    });
  });

  describe('extractAnoFromXml', () => {
    it('should extract year from XML', () => {
      const ano = extractAnoFromXml(xmlSaida);
      expect(ano).toBe('2024');
    });

    it('should return empty for invalid XML', () => {
      const ano = extractAnoFromXml('no date here');
      expect(ano).toBe('');
    });
  });
});
