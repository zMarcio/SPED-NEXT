'use client';

import { useState, useCallback } from 'react';
import type { KardexItem, Lote } from '@/types';

interface UseKardexReturn {
  kardexItems: KardexItem[];
  isLoading: boolean;
  error: string | null;
  fetchKardex: (lotes: Lote[], modo: 'inicial' | 'final') => Promise<void>;
}

export function useKardex(): UseKardexReturn {
  const [kardexItems, setKardexItems] = useState<KardexItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchKardex = useCallback(async (lotes: Lote[], modo: 'inicial' | 'final') => {
    if (lotes.length === 0) {
      setKardexItems([]);
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const response = await fetch('/api/kardex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lotes, modo }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Erro ao calcular Kardex');
      }

      const result = await response.json();
      setKardexItems(result.items || []);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro desconhecido';
      setError(msg);
      setKardexItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { kardexItems, isLoading, error, fetchKardex };
}
