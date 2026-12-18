import { useId, useMemo, useRef, useState } from 'react';
import { getItemSuggestions } from '../../core/calculations';
import { formatCurrency } from '../../core/money';
import type { CurrencyDisplayOption, ItemSuggestion } from '../../core/types';

interface ItemAutocompleteProps {
  id: string;
  value: string;
  onChange: (next: string) => void;
  catalog: readonly ItemSuggestion[];
  currencyDisplay: CurrencyDisplayOption;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  disabled?: boolean;
  hasError?: boolean;
  ariaDescribedBy?: string;
  placeholder?: string;
}

export function ItemAutocomplete({
  id,
  value,
  onChange,
  catalog,
  currencyDisplay,
  inputRef,
  disabled = false,
  hasError = false,
  ariaDescribedBy,
  placeholder = 'e.g. Basmati Rice',
}: ItemAutocompleteProps) {
  const listboxId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const blurTimerRef = useRef<number | null>(null);

  const suggestions = useMemo(() => getItemSuggestions(catalog, value, 8), [catalog, value]);

  const trimmedLower = value.trim().replace(/\s+/g, ' ').toLowerCase();
  const hasVisibleSuggestions =
    isOpen &&
    suggestions.length > 0 &&
    !(suggestions.length === 1 && suggestions[0].normalizedName === trimmedLower);

  const selectSuggestion = (item: ItemSuggestion) => {
    onChange(item.displayName);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!hasVisibleSuggestions) {
      if (e.key === 'ArrowDown' && suggestions.length > 0) {
        e.preventDefault();
        setIsOpen(true);
        setActiveIndex(0);
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < suggestions.length) {
      e.preventDefault();
      selectSuggestion(suggestions[activeIndex]);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const renderHighlighted = (label: string) => {
    const q = value.trim();
    if (!q) return label;
    const idx = label.toLowerCase().indexOf(q.toLowerCase());
    if (idx === -1) return label;
    return (
      <>
        {label.slice(0, idx)}
        <span className="font-semibold text-accent-ink">{label.slice(idx, idx + q.length)}</span>
        {label.slice(idx + q.length)}
      </>
    );
  };

  return (
    <div className="relative">
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={hasVisibleSuggestions}
        aria-controls={listboxId}
        aria-autocomplete="list"
        aria-activedescendant={
          hasVisibleSuggestions && activeIndex >= 0 ? `${listboxId}-opt-${activeIndex}` : undefined
        }
        aria-invalid={hasError || undefined}
        aria-describedby={ariaDescribedBy}
        autoComplete="off"
        maxLength={160}
        disabled={disabled}
        value={value}
        placeholder={placeholder}
        onFocus={() => {
          if (blurTimerRef.current !== null) window.clearTimeout(blurTimerRef.current);
          if (catalog.length > 0) setIsOpen(true);
        }}
        onBlur={() => {
          blurTimerRef.current = window.setTimeout(() => {
            setIsOpen(false);
            setActiveIndex(-1);
          }, 120);
        }}
        onChange={(e) => {
          onChange(e.target.value);
          setActiveIndex(-1);
          if (catalog.length > 0) setIsOpen(true);
        }}
        onKeyDown={handleKeyDown}
        className={`ui-input h-10 px-3 text-sm ${hasError ? 'ui-input-error' : ''}`}
      />

      {hasVisibleSuggestions && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label="Previously entered items"
          className="ui-popover absolute right-0 left-0 z-30 mt-1 max-h-60 overflow-y-auto py-1"
        >
          {suggestions.map((item, idx) => {
            const isActive = idx === activeIndex;
            return (
              <li
                key={item.normalizedName}
                id={`${listboxId}-opt-${idx}`}
                role="option"
                aria-selected={isActive}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectSuggestion(item);
                }}
                onMouseEnter={() => setActiveIndex(idx)}
                className={`flex cursor-pointer items-center justify-between gap-3 px-3 py-2 text-sm text-ink transition-colors ${
                  isActive ? 'bg-hover' : 'hover:bg-subtle'
                }`}
              >
                <span className="truncate">{renderHighlighted(item.displayName)}</span>
                <span className="shrink-0 font-mono text-xs tabular-nums text-ink-muted">
                  {formatCurrency(item.lastUnitPricePaisa, currencyDisplay)} · {item.usageCount}{' '}
                  {item.usageCount === 1 ? 'sale' : 'sales'}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
