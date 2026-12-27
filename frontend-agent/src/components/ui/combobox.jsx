import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';

function sameValue(left, right) {
  return String(left ?? '') === String(right ?? '');
}

export function Combobox({
  id,
  value,
  onChange,
  options = [],
  placeholder = 'Cari...',
  className,
  inputClassName,
  name,
  disabled = false,
  required = false,
  allowFreeText = false,
  requireQuery = false,
  emptyMessage = 'Tidak ada opsi',
  onKeyDown,
  onQueryChange,
  ...inputProps
}) {
  const [query, setQuery] = useState(() => String(allowFreeText ? value ?? '' : options.find((option) => sameValue(option.value, value))?.label ?? ''));
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const rootRef = useRef(null);
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const listId = `${inputId}-options`;

  const selectedLabel = useMemo(
    () => options.find((option) => sameValue(option.value, value))?.label ?? '',
    [options, value]
  );

  useEffect(() => {
    setQuery(String(allowFreeText ? value ?? '' : selectedLabel ?? ''));
  }, [allowFreeText, selectedLabel, value]);

  useEffect(() => {
    if (!open || disabled) return undefined;
    function handlePointerDown(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [disabled, open]);

  const filtered = useMemo(() => {
    const needle = String(query ?? '').trim().toLowerCase();
    const selectedNeedle = String(selectedLabel ?? '').trim().toLowerCase();
    const activeQuery = needle === selectedNeedle ? '' : needle;
    if (requireQuery && activeQuery.length < 1) return [];
    return options
      .filter((option) => !activeQuery || String(option.label ?? '').toLowerCase().includes(activeQuery))
      .slice(0, 100);
  }, [options, query, selectedLabel, requireQuery]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [open, query]);

  function choose(option) {
    if (option.disabled) return;
    setQuery(String(option.label ?? ''));
    setActiveIndex(-1);
    setOpen(false);
    onChange?.(option.value);
  }

  function findEnabledIndex(start, step) {
    let index = start;
    for (let count = 0; count < filtered.length; count += 1) {
      if (index >= 0 && index < filtered.length && !filtered[index].disabled) return index;
      index += step;
    }
    return -1;
  }

  function handleKeyDown(event) {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      return;
    }
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!open) setOpen(true);
      setActiveIndex((current) => findEnabledIndex(current + 1, 1));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) setOpen(true);
      setActiveIndex((current) => findEnabledIndex(current < 0 ? filtered.length - 1 : current - 1, -1));
      return;
    }
    if (event.key === 'Enter' && open && filtered.length > 0) {
      event.preventDefault();
      choose(filtered[Math.max(activeIndex, 0)]);
      return;
    }
    if (event.key === 'Tab') setOpen(false);
  }

  return (
    <div ref={rootRef} className={cn('relative w-full', className)}>
      <Input
        {...inputProps}
        id={inputId}
        role="combobox"
        aria-expanded={open && !disabled}
        aria-autocomplete="list"
        aria-controls={listId}
        aria-activedescendant={open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined}
        className={cn('pr-9', inputClassName)}
        value={query}
        placeholder={placeholder}
        disabled={disabled}
        required={required}
        autoComplete="off"
        spellCheck={false}
        onFocus={(event) => {
          inputProps.onFocus?.(event);
          if (!disabled) setOpen(true);
        }}
        onClick={(event) => {
          inputProps.onClick?.(event);
          if (!disabled) setOpen(true);
        }}
        onChange={(event) => {
          const next = event.target.value;
          setQuery(next);
          onQueryChange?.(next);
          setActiveIndex(-1);
          setOpen(true);
          if (allowFreeText) onChange?.(next);
        }}
        onBlur={(event) => {
          inputProps.onBlur?.(event);
          if (!allowFreeText) setQuery(String(selectedLabel ?? ''));
        }}
        onKeyDown={handleKeyDown}
      />
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
      {name && <input type="hidden" name={name} value={String(value ?? '')} disabled={disabled} />}
      {open && !disabled && (
        <div
          id={listId}
          role="listbox"
          className="absolute left-0 right-0 top-full z-50 mt-1 max-h-56 overflow-y-auto rounded-md border border-border bg-popover p-1 text-popover-foreground shadow-lg"
        >
          {filtered.length === 0 ? (
            <p className="px-3 py-2 text-sm text-muted-foreground">{emptyMessage}</p>
          ) : filtered.map((option, index) => (
            <button
              key={`${String(option.value ?? '')}-${index}`}
              id={`${listId}-option-${index}`}
              type="button"
              role="option"
              disabled={option.disabled}
              aria-disabled={option.disabled}
              aria-selected={sameValue(option.value, value)}
              className={cn(
                'flex w-full cursor-pointer items-center rounded px-3 py-2 text-left text-sm',
                index === activeIndex && 'bg-accent text-accent-foreground',
                index !== activeIndex && sameValue(option.value, value) && 'bg-accent/60 text-accent-foreground',
                option.disabled && 'cursor-not-allowed opacity-50'
              )}
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => choose(option)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
