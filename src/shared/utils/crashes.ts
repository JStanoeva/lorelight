const listeners = new Set<() => void>();

// For lists that are remembered between visits: shown again after a crash, they'd crash the page again
export function onCrash(listener: () => void) {
  listeners.add(listener);
}

export function reportCrash() {
  listeners.forEach((listener) => listener());
}
