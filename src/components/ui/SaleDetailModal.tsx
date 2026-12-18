import { useEffect } from 'react';
import { Pencil, Trash2, X } from 'lucide-react';
import { formatDisplayDate, formatTimestamp } from '../../core/dates';
import { formatCurrency, formatQuantity } from '../../core/money';
import type { SaleRecord, ShopSettings } from '../../core/types';

interface SaleDetailModalProps {
  sale: SaleRecord | null;
  settings: ShopSettings;
  onClose: () => void;
  onEdit: (sale: SaleRecord) => void;
  onDelete: (sale: SaleRecord) => void;
}

export function SaleDetailModal({
  sale,
  settings,
  onClose,
  onEdit,
  onDelete,
}: SaleDetailModalProps) {
  useEffect(() => {
    if (!sale) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sale, onClose]);

  if (!sale) return null;

  const rows: Array<{ label: string; value: string; mono?: boolean; highlight?: boolean }> = [
    { label: 'Transaction ID', value: sale.id, mono: true },
    { label: 'Item name', value: sale.itemName },
    {
      label: 'Transaction date',
      value: formatDisplayDate(sale.date, settings.dateFormat),
      mono: true,
    },
    { label: 'Quantity', value: formatQuantity(sale.quantity), mono: true },
    {
      label: 'Unit price',
      value: formatCurrency(sale.unitPricePaisa, settings.currencyDisplay),
      mono: true,
    },
    {
      label: 'Total sale',
      value: formatCurrency(sale.totalPaisa, settings.currencyDisplay),
      mono: true,
      highlight: true,
    },
    {
      label: 'Recorded at',
      value: formatTimestamp(sale.createdAt, settings.timezone, settings.dateFormat),
      mono: true,
    },
    {
      label: 'Last updated',
      value: formatTimestamp(sale.updatedAt, settings.timezone, settings.dateFormat),
      mono: true,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sale-detail-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="ui-modal w-full max-w-md p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="sale-detail-title" className="text-base font-semibold text-ink">
              Transaction details
            </h2>
            <p className="mt-0.5 text-xs text-ink-muted">Times shown in {settings.timezone}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close transaction details"
            className="ui-icon-btn p-1.5 text-ink-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <dl className="ui-divider-y mt-5 divide-y divide-line">
          {rows.map((row) => (
            <div key={row.label} className="flex items-baseline justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-xs font-medium text-ink-muted">{row.label}</dt>
              <dd
                className={`text-right text-sm break-words ${
                  row.mono ? 'font-mono tabular-nums' : ''
                } ${row.highlight ? 'font-semibold text-accent-ink' : 'text-ink'}`}
              >
                {row.value}
              </dd>
            </div>
          ))}
        </dl>

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => onDelete(sale)}
            className="ui-btn-ghost-danger min-h-[40px] px-3.5 py-2 text-sm"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Delete</span>
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="ui-btn-secondary min-h-[40px] px-4 py-2 text-sm"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onEdit(sale)}
              className="ui-btn-primary min-h-[40px] px-4 py-2 text-sm"
            >
              <Pencil className="h-4 w-4" aria-hidden="true" />
              <span>Edit</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
