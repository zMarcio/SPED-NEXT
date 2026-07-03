interface KpiCardData {
  label: string;
  value: string | number;
  icon?: React.ReactNode;
  color?: 'default' | 'success' | 'danger' | 'warning' | 'primary';
}

interface KpiCardsProps {
  cards: KpiCardData[];
}

const colorMap = {
  default: 'bg-surface border-border',
  success: 'bg-success/5 border-success/20',
  danger: 'bg-danger/5 border-danger/20',
  warning: 'bg-warning/5 border-warning/20',
  primary: 'bg-primary/5 border-primary/20',
};

const textColorMap = {
  default: 'text-foreground',
  success: 'text-success',
  danger: 'text-danger',
  warning: 'text-warning',
  primary: 'text-primary',
};

export function KpiCards({ cards }: KpiCardsProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
      {cards.map((card, i) => {
        const color = card.color || 'default';
        return (
          <div
            key={i}
            className={`${colorMap[color]} border rounded-lg px-4 py-3 animate-fade-in`}
          >
            <div className="flex items-center gap-2 mb-1">
              {card.icon && <span className="text-muted-light">{card.icon}</span>}
              <span className="text-xs font-medium text-muted uppercase tracking-wide">{card.label}</span>
            </div>
            <div className={`text-lg font-bold ${textColorMap[color]}`}>
              {typeof card.value === 'number'
                ? card.value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 })
                : card.value}
            </div>
          </div>
        );
      })}
    </div>
  );
}
