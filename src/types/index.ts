/**
 * @spec: US-006/US-007
 * @epic: EPIC-00/EPIC-06
 * @phase: PHASE-02/PHASE-06-9
 */

// ============================================================
// Domain Types — Kardex Fiscal GT Contabilidade
// ============================================================

/** Tipos de lote suportados */
export type TipoLote =
  | 'estoque_inicial_sped'
  | 'entrada_sped'
  | 'entrada_xml'
  | 'saida_xml'
  | 'inventario_esperado_sped';

/** Origem do item parsed */
export type OrigemItem = 'H010' | 'C170' | 'XML';

/** Item fiscal normalizado */
export interface Item {
  nome: string;
  codigo: string;
  valorUnitario: string | number;
  valorTotal: string | number;
  quantidade: string | number;
  periodo: string;
  origem: OrigemItem;
  extra: ItemExtra;
  loteId?: string;
  nomeArquivo?: string;
}

/** Dados extras do item (variam conforme origem) */
export interface ItemExtra {
  cProd?: string;
  unidade?: string;
  ncm?: string;
  cfop?: string;
  chaveNFe?: string;
  numeroDocumento?: string;
  serie?: string;
  dataInventario?: string;
  valorInventario?: string;
  motivoInventario?: string;
  dataDocumento?: string;
  dataEntradaSaida?: string;
}

/** Lote de importação */
export interface Lote {
  id: string;
  tipo: TipoLote;
  nomeArquivo: string;
  periodo: string;
  itens: Item[];
  anoFiscal: string;
  importadoEm: string;
}

/** Item do Kardex (agregado por código) */
export interface KardexItem {
  nome: string;
  codigo: string;
  isConsumo: 'S' | 'N';
  qtdInicial: number;
  qtdEntradas: number;
  qtdSaidas: number;
  faturamentoSaidas: number;
  valorTotalSaidas: number;
  saldoFinal: number;
  hasSaidas: boolean;
  valorUnitario: number;
  valorTotal: number;
  notasSaidas: string;
  notasEntradasXml: string;
  periodosSped: string;
  mesesExcedentes?: string;
}

/** Score de matching composto */
export interface ScoreMatching {
  nome: number;
  ncm: number;
  codigo: number;
  preco: number;
  total: number;
}

/** Resultado do matching */
export interface MatchResult {
  item: InventoryItem;
  score: number;
}

/** Item do inventário para matching */
export interface InventoryItem {
  codigo: string;
  nome: string;
  disponivel: number;
  ncm: string;
  unidade: string;
  valorUnitario: number;
}

/** Filtros da aplicação */
export interface Filtros {
  periodo: string;
  busca: string;
  kardexModo: 'inicial' | 'final';
  anoFiscal: string;
}

/** Estado global da aplicação */
export interface AppState {
  lotes: Lote[];
  pendingFiles: File[];
  pendingTipo: TipoLote | '';
  activeTab: string;
  filtros: Filtros;
}

/** Item de divergência */
export interface DivergenciaItem {
  nome: string;
  codigo: string;
  valorUnitario: number;
  qtdInicial: number;
  qtdEntradas: number;
  qtdSaidas: number;
  saldoFinal: number;
  mesesExcedentes: string;
  valorTotal: number;
}

/** Configuração de coluna da tabela */
export interface ColConfig {
  key: string;
  label: string;
  money?: boolean;
  num?: boolean;
  noSum?: boolean;
  highlightNegative?: boolean;
  highlightValorNegative?: boolean;
  tagsKey?: string;
}
