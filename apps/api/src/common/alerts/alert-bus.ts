// A tiny hook so code that isn't wired through Nest's dependency injection
// (the global error filter, background loops) can raise an alert. The
// AlertsService plugs itself in at start-up.
type AlertHandler = (key: string, subject: string, details: string) => void;

let handler: AlertHandler | null = null;

export const alertBus = {
  connect(h: AlertHandler) {
    handler = h;
  },
  raise(key: string, subject: string, details: string) {
    try {
      handler?.(key, subject, details);
    } catch {
      /* alerting must never break the request that failed */
    }
  },
};
