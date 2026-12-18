import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { computePeriodTotals } from '../core/calculations';
import { formatDisplayDate, formatTimestamp } from '../core/dates';
import {
  calculateLineTotalPaisa,
  formatCurrency,
  formatQuantity,
  parsePriceToPaisa,
  parseQuantity,
} from '../core/money';
import type {
  ISODateString,
  ItemSuggestion,
  SaleRecord,
  ShopSettings,
} from '../core/types';
import { validateSaleInput, type SaleFieldErrors } from '../core/validation';
import { DateInput } from '../components/ui/DateInput';
import { ItemAutocomplete } from '../components/ui/ItemAutocomplete';

interface AddSaleViewProps {
  sales: readonly SaleRecord[];
  catalog: readonly ItemSuggestion[];
  settings: ShopSettings;
  todayIso: ISODateString;
  onCreateSale: (values: {
    itemName: string;
    quantity: string;
    price: string;
    date: string;
  }) => Promise<SaleRecord>;
  onInspectSale: (sale: SaleRecord) => void;
  onOpenHistory: () => void;
}

export function AddSaleView({
  sales,
  catalog,
  settings,
  todayIso,
  onCreateSale,
  onInspectSale,
  onOpenHistory,
}: AddSaleViewProps) {
  const [itemName, setItemName] = useState('');
  const [quantity, setQuantity] = useState('');
  const [price, setPrice] = useState('');
  const [date, setDate] = useState<string>(todayIso);
  const [errors, setErrors] = useState<SaleFieldErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submittingRef = useRef(false);
  const dateTouchedRef = useRef(false);
  const itemInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!dateTouchedRef.current) setDate(todayIso);
  }, [todayIso]);

  const liveTotal = useMemo(() => {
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

  const todaySales = useMemo(() => {
    return sales
      .filter((s) => s.date === todayIso)
      .sort((a, b) => (a.createdAt > b.createdAt ? -1 : 1));
  }, [sales, todayIso]);

  const todayTotals = useMemo(() => computePeriodTotals(todaySales), [todaySales]);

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
    setIsSubmitting(true);

    try {
      await onCreateSale({ itemName, quantity, price, date });
      setItemName('');
      setQuantity('');
      setPrice('');
      setDate(todayIso);
      dateTouchedRef.current = false;
      window.requestAnimationFrame(() => itemInputRef.current?.focus());
    } catch (err) {
      setErrors({
        form:
          err instanceof Error
            ? err.message
            : 'Unable to save sale to local storage. Please try again.',
      });
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Strictly 4 primary data fields */}
      <section aria-labelledby="quick-sale-heading" className="ui-card p-6 sm:p-8 lg:col-span-7">
        <div className="mb-6">
          <h2 id="quick-sale-heading" className="text-lg font-semibold text-ink">
            Quick sales entry
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            Record a sale to save it immediately to your local ledger. Total updates automatically.
          </p>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-5">
          <div>
            <label htmlFor="sale-item-name" className="mb-1.5 block text-sm font-medium text-ink">
              Item Name
            </label>
            <ItemAutocomplete
              id="sale-item-name"
              inputRef={itemInputRef}
              value={itemName}
              onChange={(next) => {
                setItemName(next);
                if (errors.itemName) setErrors((prev) => ({ ...prev, itemName: undefined }));
              }}
              catalog={catalog}
              currencyDisplay={settings.currencyDisplay}
              disabled={isSubmitting}
              hasError={Boolean(errors.itemName)}
              ariaDescribedBy={errors.itemName ? 'sale-item-error' : undefined}
              placeholder="e.g. Rice"
            />
            {errors.itemName && (
              <p id="sale-item-error" className="mt-1.5 text-xs text-danger-ink">
                {errors.itemName}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="sale-quantity" className="mb-1.5 block text-sm font-medium text-ink">
                Quantity
              </label>
              <input
                id="sale-quantity"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={quantity}
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.quantity) || undefined}
                aria-describedby={errors.quantity ? 'sale-quantity-error' : undefined}
                placeholder="e.g. 5"
                onChange={(e) => {
                  setQuantity(e.target.value);
                  if (errors.quantity) setErrors((prev) => ({ ...prev, quantity: undefined }));
                }}
                className={`ui-input h-10 px-3 font-mono text-sm tabular-nums ${
                  errors.quantity ? 'ui-input-error' : ''
                }`}
              />
              {errors.quantity && (
                <p id="sale-quantity-error" className="mt-1.5 text-xs text-danger-ink">
                  {errors.quantity}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="sale-price" className="mb-1.5 block text-sm font-medium text-ink">
                Price ({settings.currencyDisplay})
              </label>
              <input
                id="sale-price"
                type="text"
                inputMode="decimal"
                autoComplete="off"
                value={price}
                disabled={isSubmitting}
                aria-invalid={Boolean(errors.price) || undefined}
                aria-describedby={errors.price ? 'sale-price-error' : undefined}
                placeholder="e.g. 250"
                onChange={(e) => {
                  setPrice(e.target.value);
                  if (errors.price) setErrors((prev) => ({ ...prev, price: undefined }));
                }}
                className={`ui-input h-10 px-3 font-mono text-sm tabular-nums ${
                  errors.price ? 'ui-input-error' : ''
                }`}
              />
              {errors.price && (
                <p id="sale-price-error" className="mt-1.5 text-xs text-danger-ink">
                  {errors.price}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="sale-date" className="mb-1.5 block text-sm font-medium text-ink">
              Date
            </label>
            <DateInput
              id="sale-date"
              value={date}
              onChange={(next) => {
                dateTouchedRef.current = next !== todayIso;
                setDate(next);
                if (errors.date) setErrors((prev) => ({ ...prev, date: undefined }));
              }}
              dateFormat={settings.dateFormat}
              disabled={isSubmitting}
              hasError={Boolean(errors.date)}
              ariaDescribedBy={errors.date ? 'sale-date-error' : undefined}
            />
            {errors.date ? (
              <p id="sale-date-error" className="mt-1.5 text-xs text-danger-ink">
                {errors.date}
              </p>
            ) : (
              <p className="mt-1.5 text-xs text-ink-muted">
                Format: {settings.dateFormat} ({settings.timezone})
              </p>
            )}
          </div>

          <div className="ui-divider-t pt-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-ink-secondary">Total Sale</p>
                <p className="mt-0.5 font-mono text-xs tabular-nums text-ink-muted">
                  {liveTotal
                    ? `${formatQuantity(liveTotal.quantity)} × ${formatCurrency(
                        liveTotal.unitPricePaisa,
                        settings.currencyDisplay,
                      )}`
                    : 'Quantity × Unit Price'}
                </p>
              </div>
              <p
                data-testid="live-sale-total"
                aria-live="polite"
                className={`font-mono text-3xl font-semibold tracking-tight tabular-nums ${
                  liveTotal ? 'text-accent-ink' : 'text-ink-muted'
                }`}
              >
                {liveTotal
                  ? formatCurrency(liveTotal.totalPaisa, settings.currencyDisplay)
                  : `${settings.currencyDisplay} 0`}
              </p>
            </div>
          </div>

          {errors.form && (
            <div
              role="alert"
              className="rounded-[var(--t-radius-control)] border border-danger-line bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger-ink"
            >
              {errors.form}
            </div>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="ui-btn-primary min-h-[46px] w-full px-5 py-3 text-sm tracking-wide"
          >
            <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{isSubmitting ? 'Saving sale…' : 'SAVE SALE'}</span>
          </button>
        </form>
      </section>

      <aside className="ui-card p-6 lg:col-span-5">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-ink">Today&apos;s totals</h2>
          <span className="font-mono text-xs tabular-nums text-ink-muted">
            {formatDisplayDate(todayIso, settings.dateFormat)}
          </span>
        </div>

        <div className="mt-4">
          <p className="text-xs font-medium text-ink-muted">Recorded sales</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-ink">
            {formatCurrency(todayTotals.revenuePaisa, settings.currencyDisplay)}
          </p>
          <div className="mt-3 flex items-center gap-3 text-xs text-ink-secondary">
            <span className="font-mono tabular-nums">
              {todayTotals.transactionCount}{' '}
              {todayTotals.transactionCount === 1 ? 'transaction' : 'transactions'}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">
              {formatQuantity(todayTotals.quantity)}{' '}
              {todayTotals.quantity === 1 ? 'item' : 'items'} sold
            </span>
          </div>
        </div>

        <div className="ui-divider-t mt-6 pt-5">
          <div className="mb-3 flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-ink">Entered today</h3>
            <button
              type="button"
              onClick={onOpenHistory}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-ink hover:underline"
            >
              <span>All history</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {todaySales.length === 0 ? (
            <p className="py-6 text-center text-sm text-ink-muted">
              No sales recorded yet for today.
            </p>
          ) : (
            <ul className="divide-y divide-line">
              {todaySales.slice(0, 8).map((sale) => (
                <li key={sale.id}>
                  <button
                    type="button"
                    onClick={() => onInspectSale(sale)}
                    className="flex w-full items-center justify-between gap-3 py-2.5 text-left transition-colors hover:bg-hover/60"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-ink">{sale.itemName}</p>
                      <p className="font-mono text-xs tabular-nums text-ink-muted">
                        {formatQuantity(sale.quantity)} ×{' '}
                        {formatCurrency(sale.unitPricePaisa, settings.currencyDisplay)} ·{' '}
                        {formatTimestamp(sale.createdAt, settings.timezone, settings.dateFormat).split(', ')[1] ?? ''}
                      </p>
                    </div>
                    <span className="shrink-0 font-mono text-sm font-semibold tabular-nums text-ink">
                      {formatCurrency(sale.totalPaisa, settings.currencyDisplay)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
