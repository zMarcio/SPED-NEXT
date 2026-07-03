/**
 * @spec: US-008
 * @epic: EPIC-06
 * @phase: PHASE-06-2
 */

'use client';

import { Header } from '@/components/layout/Header';
import { Tabs } from '@/components/layout/Tabs';
import { FileUpload } from '@/components/ui/FileUpload';
import { InventarioInicialTab } from '@/components/kardex/InventarioInicialTab';
import { EntradasTab } from '@/components/kardex/EntradasTab';
import { SaidasTab } from '@/components/kardex/SaidasTab';
import { InventarioFinalTab } from '@/components/kardex/InventarioFinalTab';
import { ConfrontoTab } from '@/components/kardex/ConfrontoTab';
import { DivergenciasTab } from '@/components/kardex/DivergenciasTab';
import { ConciliacaoTab } from '@/components/kardex/ConciliacaoTab';
import { useAppStore } from '@/stores/appStore';
import { useState, useEffect } from 'react';
import type { TabId } from '@/lib/tabs';

const TAB_COMPONENTS: Record<TabId, React.ComponentType> = {
  inventarioInicial: InventarioInicialTab,
  entradas: EntradasTab,
  saidas: SaidasTab,
  inventarioFinal: InventarioFinalTab,
  confronto: ConfrontoTab,
  divergencias: DivergenciasTab,
  conciliacao: ConciliacaoTab,
};

export default function Home() {
  const activeTab = useAppStore((s) => s.activeTab);
  const lotes = useAppStore((s) => s.lotes);
  const [showWizard, setShowWizard] = useState(true);

  // Quando lotes mudam de vazio para preenchido, sair do wizard
  useEffect(() => {
    if (lotes.length > 0 && showWizard) {
      // Manter no wizard para o usuário decidir quando ir para abas
    }
  }, [lotes, showWizard]);

  const TabContent = TAB_COMPONENTS[activeTab as TabId] || InventarioInicialTab;

  // Wizard de importação
  if (showWizard) {
    return (
      <div className="flex flex-col min-h-screen">
        <Header />
        <main className="flex-1 max-w-screen-2xl mx-auto w-full px-6 py-6">
          <FileUpload onComplete={() => setShowWizard(false)} />
        </main>
        <footer className="border-t border-border py-4 px-6 text-center text-xs text-muted-light">
          GT Contabilidade — Kardex Fiscal v1.0
        </footer>
      </div>
    );
  }

  // Visualização das abas
  return (
    <div className="flex flex-col min-h-screen">
      <Header />
      <Tabs />
      <main className="flex-1 max-w-screen-2xl mx-auto w-full px-6 py-6">
        <div className="mb-4 flex justify-end">
          <button
            onClick={() => setShowWizard(true)}
            className="px-4 py-2 text-xs font-medium text-primary border border-primary rounded-lg hover:bg-primary/5 cursor-pointer transition-colors"
          >
            + Importar mais arquivos
          </button>
        </div>
        <TabContent />
      </main>
      <footer className="border-t border-border py-4 px-6 text-center text-xs text-muted-light">
        GT Contabilidade — Kardex Fiscal v1.0
      </footer>
    </div>
  );
}
