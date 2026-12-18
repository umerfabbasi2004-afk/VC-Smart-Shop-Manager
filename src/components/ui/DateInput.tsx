import { useEffect, useRef, useState } from 'react';
import { Calendar } from 'lucide-react';
import {
  formatDisplayDate,
  isValidISODate,
  parseFlexibleDateInput,
} from '../../core/dates';
import type { DateFormatOption } from '../../core/types';

interface DateInputProps {
  id?: string;
  value: string;
  onChange: (nextValue: string) => void;
  dateFormat: DateFormatOption;
  placeholder?: string;
  disabled?: boolean;
  hasError?: boolean;
  ariaLabel?: string;
  ariaDescribedBy?: string;
  className?: string;
}

export function DateInput({
  id,
  value,
  onChange,
  dateFormat,
  placeholder,
  disabled = false,
  hasError = false,
  ariaLabel,
  ariaDescribedBy,
  className = '',
}: DateInputProps) {
  const [text, setText] = useState<string>(() =>
    isValidISODate(value) ? formatDisplayDate(value, dateFormat) : value,
  );
  const isFocusedRef = useRef(false);

  useEffect(() => {
    if (isFocusedRef.current) return;
    setText(isValidISODate(value) ? formatDisplayDate(value, dateFormat) : value);
  }, [value, dateFormat]);

  const handleTextChange = (raw: string) => {
    setText(raw);
    const trimmed = raw.trim();
    if (!trimmed) {
      onChange('');
      return;
    }
    const parsed = parseFlexibleDateInput(trimmed);
    onChange(parsed ?? trimmed);
  };

  const handleBlur = () => {
    isFocusedRef.current = false;
    const trimmed = text.trim();
    if (!trimmed) return;
    const parsed = parseFlexibleDateInput(trimmed);
    if (parsed) {
      setText(formatDisplayDate(parsed, dateFormat));
      if (parsed !== value) onChange(parsed);
    }
  };

  const handleNativeChange = (iso: string) => {
    if (!iso) return;
    if (isValidISODate(iso)) {
      setText(formatDisplayDate(iso, dateFormat));
      onChange(iso);
    }
  };

  const nativeValue = isValidISODate(value) ? value : '';

  return (
    <div className={`relative flex items-center ${className}`}>
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        value={text}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={hasError || undefined}
        aria-describedby={ariaDescribedBy}
        placeholder={placeholder ?? dateFormat}
        onFocus={() => {
          isFocusedRef.current = true;
        }}
        onBlur={handleBlur}
        onChange={(e) => handleTextChange(e.target.value)}
        className={`ui-input h-10 pr-10 pl-3 font-mono text-sm tabular-nums ${
          hasError ? 'ui-input-error' : ''
        }`}
      />
      <div className="absolute right-1 flex h-8 w-8 items-center justify-center">
        <Calendar className="pointer-events-none h-4 w-4 text-ink-secondary" aria-hidden="true" />
        <input
          type="date"
          tabIndex={-1}
          disabled={disabled}
          value={nativeValue}
          aria-label="Open calendar picker"
          onChange={(e) => handleNativeChange(e.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
        />
      </div>
    </div>
  );
}
