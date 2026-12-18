import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  calculateLineTotalPaisa,
  formatCurrency,
  formatQuantity,
  paisaToInputString,
  parsePriceToPaisa,
  parseQuantity,
} from '../../core/money';
import type { ItemSuggestion, SaleRecord, ShopSettings } from '../../core/types';
import { validateSaleInput, type SaleFieldErrors } from '../../core/validation';
import { DateInput } from './DateInput';
import { ItemAutocomplete } from './ItemAutocomplete';

interface SaleEditModalProps {
  sale: SaleRecord | null;
  catalog: readonly ItemSuggestion[];
  settings: ShopSettings;
  onClose: () => void;
  onSave: (
    id: string,
    values: { itemName: string; quantity: string; price: string; date: string },
  ) => Promise<void>;
}

export function SaleEditModal({
  sale,
  catalog,
  settings,
  onClose,
  onSave,
}: SaleEditModalProps) {
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [date, setDate] = useState('');
  const [errors, setErrors] = useState<SaleFieldErrors>({});
  const [isSaving, setIsSaving] = useState(false);
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!sale) return;
    setItemName(sale.itemName);
    setQuantity(String(sale.quantity));
    setPrice(paisaToInputString(sale.unitPricePaisa));
    setDate(sale.date);
    setErrors({});
    setIsSaving(false);
    submittingRef.current = false;
  }, [sale]);

  useEffect(() => {
    if (!sale) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [sale, isSaving, onClose]);

  const preview = useMemo(() => {
    const q = parseQuantity(quantity);
    const p = parsePriceToPaisa(price);
    if (!q.ok || !p.ok) return null;
    try {
      const totalPaisa = calculateLineTotalPaisa(q.quantity, p.paisa);
      return { quantity: q.quantity, unitPricePaisa: p.paisa, totalPaisa };
    } catch {
      return null;
    }
  }, [quantity, price]);

  if (!sale) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const checked = validateSaleInput({ itemName, quantity, price, date });
    if (!checked.ok) {
      setErrors(checked.errors);
      return;
    }

    setErrors({});
    submittingRef.current = true;
    setIsSaving(true);
    try {
      await onSave(sale.id, { itemName, quantity, price, date });
      onClose();
    } catch (err) {
      setErrors({
        form: err instanceof Error ? err.message : 'Failed to save changes.',
      });
    } finally {
      submittingRef.current = false;
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sale-edit-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div className="ui-modal w-full max-w-md p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="sale-edit-title" className="text-base font-semibold text-ink">
              Edit transaction
            </h2>
            <p className="mt-0.5 font-mono text-xs text-ink-muted">{sale.id}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close edit form"
            className="ui-icon-btn p-1.5 text-ink-muted hover:bg-hover hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-4">
          <div>
            <label
              htmlFor="edit-item-name"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Item Name
            </label>
            <ItemAutocomplete
              id="edit-item-name"
              value={itemName}
              onChange={(next) => {
                setItemName(next);
                if (errors.itemName) setErrors((prev) => ({ ...prev, itemName: undefined }));
              }}
              catalog={catalog}
              currencyDisplay={settings.currencyDisplay}
              disabled={isSaving}
              hasError={Boolean(errors.itemName)}
            />
            {errors.itemName && (
              <p className="mt-1 text-xs text-danger-ink">{errors.itemName}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-quantity"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Quantity
              </label>
              <input
                id="edit-quantity"
                type="text"
                inputMode="decimal"
                value={quantity}
                disabled={isSaving}
                onChange={(e) => {
                  setQuantity(e.target.value);
                  if (errors.quantity) setErrors((prev) => ({ ...prev, quantity: undefined }));
                }}
                className={`ui-input h-10 px-3 font-mono text-sm tabular-nums ${
                  errors.quantity ? 'ui-input-error' : ''
                }`}
              />
              {errors.quantity && (
                <p className="mt-1 text-xs text-danger-ink">{errors.quantity}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="edit-price"
                className="mb-1.5 block text-xs font-medium text-ink-secondary"
              >
                Price ({settings.currencyDisplay})
              </label>
              <input
                id="edit-price"
                type="text"
                inputMode="decimal"
                value={price}
                disabled={isSaving}
                onChange={(e) => {
                  setPrice(e.target.value);
                  if (errors.price) setErrors((prev) => ({ ...prev, price: undefined }));
                }}
                className={`ui-input h-10 px-3 font-mono text-sm tabular-nums ${
                  errors.price ? 'ui-input-error' : ''
                }`}
              />
              {errors.price && <p className="mt-1 text-xs text-danger-ink">{errors.price}</p>}
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-date"
              className="mb-1.5 block text-xs font-medium text-ink-secondary"
            >
              Date
            </label>
            <DateInput
              id="edit-date"
              value={date}
              onChange={(next) => {
                setDate(next);
                if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              dateFormat={settings.dateFormat}
              disabled={isSaving}
              hasError={Boolean(errors.date)}
            />
            {errors.date && <p className="mt-1 text-xs text-danger-ink">{errors.date}</p>}
          </div>

          <div className="ui-divider-t flex items-baseline justify-between pt-4">
            <div>
              <span className="text-xs font-medium text-ink-muted">Updated total</span>
              {preview && (
                <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                  {formatQuantity(preview.quantity)} ×{' '}
                  {formatCurrency(preview.unitPricePaisa, settings.currencyDisplay)}
                </p>
              )}
            </div>
            <span className="font-mono text-xl font-semibold tabular-nums text-accent-ink">
              {preview ? formatCurrency(preview.totalPaisa, settings.currencyDisplay) : '—'}
            </span>
          </div>

          {errors.form && (
            <p role="alert" className="text-xs font-medium text-danger-ink">
              {errors.form}
            </p>
          )}

          <p className="text-xs text-ink-muted">
            Renaming this item updates only this record. Other historical sales remain unchanged.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="ui-btn-secondary min-h-[40px] px-4 py-2 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="ui-btn-primary min-h-[40px] px-5 py-2 text-sm"
            >
              {isSaving ? 'Saving…' : 'Save changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
