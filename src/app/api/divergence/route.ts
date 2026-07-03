/**
 * @spec: PHASE-04
 * @epic: EPIC-04
 * @phase: PHASE-04
 */

import { NextRequest, NextResponse } from 'next/server';
import { detectarDivergencias, getDetalheDivergencia } from '@/lib/divergence';
import type { Lote } from '@/types';

// ============================================================
// POST /api/divergence — Detecção de divergências
// ============================================================

interface DivergenceRequest {
  lotes: Lote[];
  action: 'list' | 'detail';
  itemCodigo?: string;
}

interface DivergenceResponse {
  success: boolean;
  itens?: unknown[];
  total?: number;
  detalhe?: unknown;
  error?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse<DivergenceResponse>> {
  try {
    const body: DivergenceRequest = await request.json();
    const { lotes, action, itemCodigo } = body;

    if (!lotes || !Array.isArray(lotes)) {
      return NextResponse.json(
        { success: false, error: 'lotes inválido' },
        { status: 400 }
      );
    }

    if (action === 'list') {
      const result = detectarDivergencias(lotes);

      return NextResponse.json({
        success: true,
        itens: result.itens,
        total: result.totalDivergencias,
      });
    }

    if (action === 'detail') {
      if (!itemCodigo) {
        return NextResponse.json(
          { success: false, error: 'itemCodigo obrigatório para detail' },
          { status: 400 }
        );
      }

      const result = detectarDivergencias(lotes);
      const item = result.itens.find((i) => i.codigo === itemCodigo);

      if (!item) {
        return NextResponse.json(
          { success: false, error: 'Item não encontrado nas divergências' },
          { status: 404 }
        );
      }

      const detalhe = getDetalheDivergencia(item, lotes);

      return NextResponse.json({
        success: true,
        detalhe,
      });
    }

    return NextResponse.json(
      { success: false, error: 'action inválida' },
      { status: 400 }
    );
  } catch (error) {
    const mensagem = error instanceof Error ? error.message : 'Erro ao processar divergências';
    return NextResponse.json({ success: false, error: mensagem }, { status: 500 });
  }
}
