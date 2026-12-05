/**
 * Error reporting. Sentry is loaded lazily and only when SENTRY_DSN is set, so dev and
 * tests don't pay for it. Everything is also logged as structured JSON regardless.
 */
export type ReportError = (err: unknown, context?: Record<string, unknown>) => void;

type SentryLike = {
  captureException: (e: unknown, hint?: { extra?: Record<string, unknown> }) => void;
  flush: (ms: number) => Promise<boolean>;
};

let sentry: SentryLike | null = null;

export async function initErrorReporting(opts: { dsn?: string; environment: string; release?: string }) {
  if (!opts.dsn) return;
  const Sentry = await import("@sentry/node");
  Sentry.init({
    dsn: opts.dsn,
    environment: opts.environment,
    release: opts.release,
    tracesSampleRate: 0,
    // Never ship cookies, auth headers or request bodies (they contain supporter messages/emails).
    beforeSend(event) {
      if (event.request) {
        delete event.request.cookies;
        delete event.request.data;
        if (event.request.headers) {
          for (const h of ["cookie", "authorization", "x-razorpay-signature", "x-mock-signature"]) {
            delete event.request.headers[h];
          }
        }
      }
      return event;
    },
  });
  sentry = Sentry;
}

export const reportError: ReportError = (err, context) => {
  sentry?.captureException(err, context ? { extra: context } : undefined);
};

export async function flushErrorReporting() {
  await sentry?.flush(2000);
}
