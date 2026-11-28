import { useSyncExternalStore } from 'react';

const selectionChange = 'deal-selection-change';

function subscribe(onChange: () => void) {
  window.addEventListener('popstate', onChange);
  window.addEventListener(selectionChange, onChange);
  return () => {
    window.removeEventListener('popstate', onChange);
    window.removeEventListener(selectionChange, onChange);
  };
}

export function useDealSelectionSearch() {
  return useSyncExternalStore(subscribe, () => window.location.search);
}

export function notifyDealSelectionChange() {
  window.dispatchEvent(new Event(selectionChange));
}
