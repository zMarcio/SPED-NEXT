'use client';

import { useState, useCallback } from 'react';
import type { DivergenciaItem, Lote } from '@/types';

interface UseDivergenciaReturn {
  divergencias: DivergenciaItem[];
  isLoading: boolean;
  error: string | null;
  fetchDivergencias: (lotes: Lote[]) => Promise<void>;
}

export function useDivergencia(): UseDivergenciaReturn {
  const [divergencias, setDivergencias] = useState<DivergenciaItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchDivergencias = useCallback(async (lotes: Lote[]) => {
    if (lotes.length === 0) {
      setDivergencias([]);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/divergence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lotes, action: 'list' }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Erro ao detectar divergências');
      }

      const result = await response.json();
      setDivergencias(result.itens || []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      setError(msg);
      setDivergencias([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { divergencias, isLoading, error, fetchDivergencias };
}
