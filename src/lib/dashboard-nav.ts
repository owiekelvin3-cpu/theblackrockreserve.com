type NavListener = () => void;

const listeners = new Set<NavListener>();

export function beginDashboardNavigation() {
  listeners.forEach((listener) => listener());
}

export function subscribeDashboardNavigation(listener: NavListener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
