/**
 * @spec: US-007
 * @epic: EPIC-05/EPIC-06
 * @phase: PHASE-05-4/PHASE-06-2
 */

import { create } from 'zustand';
import type { Lote, TipoLote, Filtros } from '@/types';

interface AppState {
  lotes: Lote[];
  pendingFiles: File[];
  pendingTipo: TipoLote | '';
  activeTab: string;
  filtros: Filtros;

  // Actions
  addLote: (lote: Lote) => void;
  removeLote: (id: string) => void;
  setPendingFiles: (files: File[], tipo: TipoLote | '') => void;
  clearPending: () => void;
  setActiveTab: (tab: string) => void;
  setFiltros: (filtros: Partial<Filtros>) => void;
  getLotesPorTipo: (tipo: TipoLote) => Lote[];
  getLotesPorTipos: (tipos: TipoLote[]) => Lote[];
}

export const useAppStore = create<AppState>((set, get) => ({
  lotes: [],
  pendingFiles: [],
  pendingTipo: '',
  activeTab: 'inventarioInicial',
  filtros: {
    periodo: '',
    busca: '',
    kardexModo: 'final',
    anoFiscal: 'Todos',
  },

  addLote: (lote) => set((state) => ({ lotes: [...state.lotes, lote] })),

  removeLote: (id) =>
    set((state) => ({
      lotes: state.lotes.filter((l) => l.id !== id),
    })),

  setPendingFiles: (files, tipo) => set({ pendingFiles: files, pendingTipo: tipo }),

  clearPending: () => set({ pendingFiles: [], pendingTipo: '' }),

  setActiveTab: (tab) => set({ activeTab: tab }),

  setFiltros: (novosFiltros) =>
    set((state) => ({
      filtros: { ...state.filtros, ...novosFiltros },
    })),

  getLotesPorTipo: (tipo) => {
    const { lotes, filtros } = get();
    return lotes.filter((l) => {
      if (l.tipo !== tipo) return false;
      if (filtros.anoFiscal !== 'Todos' && l.anoFiscal !== filtros.anoFiscal) return false;
      return true;
    });
  },

  getLotesPorTipos: (tipos) => {
    const { lotes, filtros } = get();
    return lotes.filter((l) => {
      if (!tipos.includes(l.tipo)) return false;
      if (filtros.anoFiscal !== 'Todos' && l.anoFiscal !== filtros.anoFiscal) return false;
      return true;
    });
  },
}));
