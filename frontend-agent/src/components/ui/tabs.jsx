import { useId, useRef } from 'react';
import { cn } from '@/lib/utils';

export function Tabs({ value, onValueChange, tabs, className }) {
  const id = useId();
  const tabRefs = useRef({});
  const active = tabs.find((tab) => tab.value === value) ?? tabs[0];
  const panelIds = tabs.map((tab) => tab.panelId ?? `${id}-${tab.value}-panel`);
  const activeIndex = tabs.findIndex((tab) => tab.value === active?.value);
  const activePanelId = activeIndex >= 0 ? panelIds[activeIndex] : null;

  function handleKeyDown(event) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    if (tabs.length === 0) return;
    const current = Math.max(0, activeIndex);
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? tabs.length - 1
        : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    const next = tabs[nextIndex];
    onValueChange(next.value);
    tabRefs.current[next.value]?.focus();
  }

  return (
    <div className={cn('space-y-4', className)}>
      <div role="tablist" className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1" onKeyDown={handleKeyDown}>
        {tabs.map((tab, index) => (
          <button
            key={tab.value}
            ref={(node) => { tabRefs.current[tab.value] = node; }}
            id={`${id}-${tab.value}-tab`}
            type="button"
            role="tab"
            aria-selected={active?.value === tab.value}
            aria-controls={panelIds[index]}
            tabIndex={active?.value === tab.value ? 0 : -1}
            onClick={() => onValueChange(tab.value)}
            className={cn(
              'rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              active?.value === tab.value
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:bg-background/60 hover:text-foreground'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>
      {tabs.map((tab, index) => {
        if (panelIds.indexOf(panelIds[index]) !== index) return null;
        const isActive = panelIds[index] === activePanelId;
        const labelTab = isActive ? active : tab;
        return (
          <div
            key={panelIds[index]}
            id={panelIds[index]}
            role="tabpanel"
            aria-labelledby={`${id}-${labelTab.value}-tab`}
            hidden={!isActive}
          >
            {tab.content}
          </div>
        );
      })}
    </div>
  );
}
