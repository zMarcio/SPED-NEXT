/**
 * @spec: PHASE-01
 * @epic: EPIC-01
 * @phase: PHASE-01
 */

import { useState, useCallback } from 'react';
import type { Item, TipoLote } from '@/types';

interface ParseResult {
  success: boolean;
  periodo?: string;
  items?: Item[];
  error?: string;
  fileName?: string;
}

interface UseParseFilesReturn {
  parseFiles: (files: File[], tipo: TipoLote) => Promise<ParseResult[]>;
  isLoading: boolean;
  error: string | null;
}

/**
 * Hook para parse de arquivos via API Route.
 */
export function useParseFiles(): UseParseFilesReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parseFiles = useCallback(async (files: File[], tipo: TipoLote): Promise<ParseResult[]> => {
    setIsLoading(true);
    setError(null);

    try {
      // Ler arquivos como texto
      const fileContents = await Promise.all(
        files.map(async (file) => ({
          name: file.name,
          content: await file.text(),
        }))
      );

      // Chamar API Route
      const response = await fetch('/api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ files: fileContents, tipo }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || 'Erro ao parsear arquivos');
      }

      const results: ParseResult[] = await response.json();
      return results;
    } catch (err) {
      const mensagem = err instanceof Error ? err.message : 'Erro desconhecido';
      setError(mensagem);
      return [{ success: false, error: mensagem }];
    } finally {
      setIsLoading(false);
    }
  }, []);

  return { parseFiles, isLoading, error };
}
