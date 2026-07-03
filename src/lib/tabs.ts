export const TABS = [
  { id: 'inventarioInicial', label: 'Inventário Inicial' },
  { id: 'entradas', label: 'Entradas' },
  { id: 'saidas', label: 'Saídas' },
  { id: 'inventarioFinal', label: 'Inventário Final' },
  { id: 'confronto', label: 'Confronto (Kardex)' },
  { id: 'divergencias', label: 'Divergências' },
  { id: 'conciliacao', label: 'Conciliação' },
] as const;

export type TabId = (typeof TABS)[number]['id'];
