/**
 * @spec: PHASE-03
 * @epic: EPIC-03
 * @phase: PHASE-03
 */

import { NextRequest, NextResponse } from 'next/server';
import { buildKardex } from '@/lib/kardex';
import type { Lote } from '@/types';

// ============================================================
// POST /api/kardex — Cálculo de Kardex
// ============================================================

interface KardexRequest {
  lotes: Lote[];
  modo?: 'inicial' | 'final';
}

interface KardexResponse {
  success: boolean;
  items?: unknown[];
  notice?: string;
  error?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse<KardexResponse>> {
  try {
    const body: KardexRequest = await request.json();
    const { lotes, modo = 'final' } = body;

    if (!lotes || !Array.isArray(lotes)) {
      return NextResponse.json(
        { success: false, error: 'lotes inválido' },
        { status: 400 }
      );
    }

    const result = buildKardex(lotes, modo);

    return NextResponse.json({
      success: true,
      items: result.items,
      notice: result.notice,
    });
  } catch (error) {
    const mensagem = error instanceof Error ? error.message : 'Erro ao calcular Kardex';
    return NextResponse.json({ success: false, error: mensagem }, { status: 500 });
  }
}
