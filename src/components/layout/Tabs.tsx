'use client';

import { useAppStore } from '@/stores/appStore';
import { TABS, type TabId } from '@/lib/tabs';

export function Tabs() {
  const activeTab = useAppStore((s) => s.activeTab);
  const setActiveTab = useAppStore((s) => s.setActiveTab);
  const lotes = useAppStore((s) => s.lotes);

  const hasData = lotes.length > 0;

  return (
    <nav className="bg-surface border-b border-border overflow-x-auto">
      <div className="max-w-screen-2xl mx-auto px-6">
        <div className="flex gap-0">
          {TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                disabled={!hasData}
                className={`
                  px-4 py-3 text-sm font-medium whitespace-nowrap transition-colors border-b-2
                  ${isActive
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted hover:text-foreground hover:border-border'
                  }
                  ${!hasData ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}
                `}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
