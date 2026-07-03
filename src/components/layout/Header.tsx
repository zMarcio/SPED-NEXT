/**
 * @spec: US-007
 * @epic: EPIC-06
 * @phase: PHASE-06-11
 */

'use client';

import { useAppStore } from '@/stores/appStore';

export function Header() {
  const lotes = useAppStore((s) => s.lotes);
  const filtros = useAppStore((s) => s.filtros);
  const setFiltros = useAppStore((s) => s.setFiltros);

  const anos = Array.from(new Set(lotes.map((l) => l.anoFiscal).filter(Boolean))).sort();

  return (
    <header className="bg-surface border-b border-border px-6 py-4">
      <div className="max-w-screen-2xl mx-auto flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-foreground">Kardex Fiscal</h1>
          <p className="text-sm text-muted">GT Contabilidade — Controle de Estoque</p>
        </div>
        {anos.length > 0 && (
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted uppercase">Ano:</span>
            <div className="flex gap-1">
              <button
                onClick={() => setFiltros({ anoFiscal: 'Todos' })}
                className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                  filtros.anoFiscal === 'Todos'
                    ? 'bg-primary text-white'
                    : 'bg-surface-hover text-muted hover:text-foreground'
                }`}
              >
                Todos
              </button>
              {anos.map((ano) => (
                <button
                  key={ano}
                  onClick={() => setFiltros({ anoFiscal: ano })}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition-colors cursor-pointer ${
                    filtros.anoFiscal === ano
                      ? 'bg-primary text-white'
                      : 'bg-surface-hover text-muted hover:text-foreground'
                  }`}
                >
                  {ano}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
