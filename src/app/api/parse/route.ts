/**
 * @spec: US-006/US-007
 * @epic: EPIC-01/EPIC-06
 * @phase: PHASE-01-5/PHASE-06-9
 */

import { NextRequest, NextResponse } from 'next/server';
import { parseSpedEstoque, parseSpedEntradas } from '@/lib/parsers/sped';
import { parseNFeXml } from '@/lib/parsers/xml';
import type { Item } from '@/types';

// ============================================================
// POST /api/parse — Parse de arquivos SPED EFD e NF-e XML
// ============================================================

interface ParseRequest {
  files: { name: string; content: string }[];
  tipo: 'estoque_inicial_sped' | 'entrada_sped' | 'entrada_xml' | 'saida_xml' | 'inventario_esperado_sped';
}

interface ParseResponse {
  success: boolean;
  periodo?: string;
  items?: Item[];
  error?: string;
  fileName?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse<ParseResponse[]>> {
  try {
    const body: ParseRequest = await request.json();
    const { files, tipo } = body;

    if (!files || !Array.isArray(files) || files.length === 0) {
      return NextResponse.json(
        [{ success: false, error: 'Nenhum arquivo fornecido' }],
        { status: 400 }
      );
    }

    const results: ParseResponse[] = [];

    for (const file of files) {
      try {
        let resultado: { periodo: string; items: Item[] };

        switch (tipo) {
          case 'estoque_inicial_sped':
          case 'inventario_esperado_sped':
            resultado = parseSpedEstoque(file.content);
            break;

          case 'entrada_sped':
            resultado = parseSpedEntradas(file.content);
            break;

          case 'saida_xml':
          case 'entrada_xml':
            resultado = parseNFeXml(file.content);
            break;

          default:
            results.push({
              success: false,
              error: `Tipo de arquivo desconhecido: ${tipo}`,
              fileName: file.name,
            });
            continue;
        }

        results.push({
          success: true,
          periodo: resultado.periodo,
          items: resultado.items,
          fileName: file.name,
        });
      } catch (error) {
        const mensagem = error instanceof Error ? error.message : 'Erro desconhecido';
        results.push({
          success: false,
          error: mensagem,
          fileName: file.name,
        });
      }
    }

    return NextResponse.json(results);
  } catch (error) {
    const mensagem = error instanceof Error ? error.message : 'Erro ao processar requisição';
    return NextResponse.json([{ success: false, error: mensagem }], { status: 500 });
  }
}
