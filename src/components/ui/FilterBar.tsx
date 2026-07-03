'use client';

import { useAppStore } from '@/stores/appStore';

export function FilterBar() {
  const filtros = useAppStore((s) => s.filtros);
  const setFiltros = useAppStore((s) => s.setFiltros);
  const lotes = useAppStore((s) => s.lotes);

  const periodos = Array.from(
    new Set(lotes.map((l) => l.periodo).filter(Boolean))
  ).sort();

  const hasData = lotes.length > 0;
  if (!hasData) return null;

  return (
    <div className="flex flex-wrap items-center gap-3 py-3">
      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-muted uppercase">Período:</label>
        <select
          value={filtros.periodo}
          onChange={(e) => setFiltros({ periodo: e.target.value })}
          className="text-sm border border-border rounded-lg px-3 py-1.5 bg-surface text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="">Todos</option>
          {periodos.map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-muted uppercase">Buscar:</label>
        <input
          type="text"
          value={filtros.busca}
          onChange={(e) => setFiltros({ busca: e.target.value })}
          placeholder="Nome ou código..."
          className="text-sm border border-border rounded-lg px-3 py-1.5 bg-surface text-foreground w-56 focus:outline-none focus:ring-2 focus:ring-primary/30 placeholder:text-muted-light"
        />
      </div>

      <div className="flex items-center gap-2">
        <label className="text-xs font-medium text-muted uppercase">Modo Kardex:</label>
        <select
          value={filtros.kardexModo}
          onChange={(e) => setFiltros({ kardexModo: e.target.value as 'inicial' | 'final' })}
          className="text-sm border border-border rounded-lg px-3 py-1.5 bg-surface text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
        >
          <option value="inicial">Inicial</option>
          <option value="final">Final</option>
        </select>
      </div>

      {(filtros.periodo || filtros.busca) && (
        <button
          onClick={() => setFiltros({ periodo: '', busca: '' })}
          className="text-xs text-primary hover:text-primary-hover font-medium cursor-pointer"
        >
          Limpar filtros
        </button>
      )}
    </div>
  );
}
