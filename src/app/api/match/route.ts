/**
 * @spec: PHASE-02
 * @epic: EPIC-02
 * @phase: PHASE-02
 */

import { NextRequest, NextResponse } from 'next/server';
import { findInventoryMatches, isGoodMatch } from '@/lib/matching';
import type { Item, InventoryItem, MatchResult } from '@/types';

// ============================================================
// POST /api/match — Unificação de itens por score composto
// ============================================================

interface MatchRequest {
  exitItems: Item[];
  inventoryItems: InventoryItem[];
}

interface MatchResponse {
  success: boolean;
  matches?: MatchResult[];
  summary?: {
    total: number;
    matched: number;
    unmatched: number;
  };
  error?: string;
}

export async function POST(request: NextRequest): Promise<NextResponse<MatchResponse>> {
  try {
    const body: MatchRequest = await request.json();
    const { exitItems, inventoryItems } = body;

    if (!exitItems || !Array.isArray(exitItems)) {
      return NextResponse.json(
        { success: false, error: 'exitItems inválido' },
        { status: 400 }
      );
    }

    if (!inventoryItems || !Array.isArray(inventoryItems)) {
      return NextResponse.json(
        { success: false, error: 'inventoryItems inválido' },
        { status: 400 }
      );
    }

    // Encontrar matches para cada item de saída
    const allMatches: MatchResult[] = [];
    let matchedCount = 0;

    for (const exitItem of exitItems) {
      const matches = findInventoryMatches(exitItem, inventoryItems);
      const goodMatches = matches.filter((m) => isGoodMatch(m.score));

      if (goodMatches.length > 0) {
        allMatches.push(...goodMatches);
        matchedCount++;
      }
    }

    return NextResponse.json({
      success: true,
      matches: allMatches,
      summary: {
        total: exitItems.length,
        matched: matchedCount,
        unmatched: exitItems.length - matchedCount,
      },
    });
  } catch (error) {
    const mensagem = error instanceof Error ? error.message : 'Erro ao processar matching';
    return NextResponse.json({ success: false, error: mensagem }, { status: 500 });
  }
}
