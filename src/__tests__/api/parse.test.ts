/**
 * @spec: US-006/US-007
 * @epic: EPIC-01/EPIC-06
 * @phase: PHASE-01-5/PHASE-06-9
 */

import { describe, it, expect, vi } from 'vitest';
import { POST } from '@/app/api/parse/route';
import { NextRequest } from 'next/server';

describe('POST /api/parse', () => {
  const spedContent = `|0000|002|01012024|01312024|||GT||060126620||||
|0200|055|ITEM TESTE|||UN|00|||||||
|H005|01012024|100|00|
|H010|055|UN|10|10|100|0||||`;

  const xmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe>
    <infNFe Id="NFe12345678901234567890123456789012345678901234">
      <dhEmi>2024-01-15T10:00:00-03:00</dhEmi>
      <nNF>123</nNF>
      <serie>1</serie>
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
    </infNFe>
  </NFe>
</nfeProc>`;

  function createRequest(body: unknown): NextRequest {
    return new NextRequest('http://localhost/api/parse', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  it('should parse SPED estoque files', async () => {
    const request = createRequest({
      files: [{ name: 'sped.txt', content: spedContent }],
      tipo: 'estoque_inicial_sped',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toHaveLength(1);
    expect(data[0].success).toBe(true);
    expect(data[0].items).toHaveLength(1);
    expect(data[0].items[0].codigo).toBe('55');
  });

  it('should parse XML files', async () => {
    const request = createRequest({
      files: [{ name: 'nota.xml', content: xmlContent }],
      tipo: 'saida_xml',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toHaveLength(1);
    expect(data[0].success).toBe(true);
    expect(data[0].items).toHaveLength(1);
    expect(data[0].items[0].codigo).toBe('55');
  });

  it('should return error for empty files array', async () => {
    const request = createRequest({ files: [], tipo: 'estoque_inicial_sped' });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(400);
    expect(data[0].success).toBe(false);
  });

  it('should handle invalid XML gracefully', async () => {
    const request = createRequest({
      files: [{ name: 'invalid.xml', content: 'not xml' }],
      tipo: 'saida_xml',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data[0].success).toBe(false);
    expect(data[0].error).toBeDefined();
  });

  it('should parse inventario_esperado_sped files', async () => {
    const request = createRequest({
      files: [{ name: 'inventario.txt', content: spedContent }],
      tipo: 'inventario_esperado_sped',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data[0].success).toBe(true);
    expect(data[0].items).toHaveLength(1);
  });

  it('should parse entrada_xml files', async () => {
    const xmlImport = `<?xml version="1.0" encoding="UTF-8"?>
<nfeProc versao="4.00" xmlns="http://www.portalfiscal.inf.br/nfe">
  <NFe>
    <infNFe Id="NFe98765432109876543210987654321098765432109876">
      <dhEmi>2024-03-10T14:30:00-03:00</dhEmi>
      <nNF>456</nNF>
      <serie>1</serie>
      <det nItem="1">
        <prod>
          <cProd>055</cProd>
          <xProd>ITEM IMPORTACAO</xProd>
          <qCom>20.0000</qCom>
          <vUnCom>15.00</vUnCom>
          <vProd>300.00</vProd>
          <uCom>UN</uCom>
          <CFOP>3102</CFOP>
          <NCM>12345678</NCM>
        </prod>
      </det>
    </infNFe>
  </NFe>
</nfeProc>`;

    const request = createRequest({
      files: [{ name: 'importacao.xml', content: xmlImport }],
      tipo: 'entrada_xml',
    });

    const response = await POST(request);
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data[0].success).toBe(true);
    expect(data[0].items).toHaveLength(1);
    expect(data[0].items[0].extra.cfop).toBe('3102');
  });
});
