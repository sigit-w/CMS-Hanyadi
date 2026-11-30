import { Children, isValidElement } from 'react';
import { Combobox } from '@/components/ui/combobox';
import { cn } from '@/lib/utils';

function textOf(node) {
  if (node === null || node === undefined) return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement(node)) return textOf(node.props.children);
  return '';
}

function splitWidthClasses(className) {
  const tokens = String(className ?? '').split(/\s+/).filter(Boolean);
  const width = tokens.filter((token) => /^(w-|min-w-|max-w-|flex-)/.test(token));
  const rest = tokens.filter((token) => !/^(w-|min-w-|max-w-|flex-)/.test(token));
  return { width: width.join(' '), rest: rest.join(' ') };
}

function collectOptions(children) {
  const options = [];
  Children.forEach(children, (child) => {
    if (!isValidElement(child)) return;
    if (child.type === 'option') {
      options.push({
        value: child.props.value ?? textOf(child.props.children),
        label: textOf(child.props.children),
        disabled: Boolean(child.props.disabled)
      });
      return;
    }
    if (child.props?.children) options.push(...collectOptions(child.props.children));
  });
  return options;
}

export function SelectNative({ className, children, value, onChange, placeholder, onKeyDown, ...props }) {
  const options = collectOptions(children);
  const emptyLabel = options.find((option) => String(option.value ?? '') === '')?.label;
  const resolvedPlaceholder = placeholder ?? emptyLabel ?? 'Pilih...';
  const { width, rest } = splitWidthClasses(className);

  return (
    <Combobox
      {...props}
      value={value}
      onChange={(nextValue) => onChange?.({ target: { value: nextValue, name: props.name }, currentTarget: { value: nextValue, name: props.name } })}
      options={options}
      placeholder={resolvedPlaceholder}
      className={cn('relative', width || 'w-full')}
      inputClassName={cn(
        'flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50',
        rest
      )}
      onKeyDown={onKeyDown}
    />
  );
}
