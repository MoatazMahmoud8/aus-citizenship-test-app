/**
 * Sentry crash reporting configuration.
 *
 * This module is the SINGLE place Sentry is initialised. app/_layout.tsx
 * calls initSentry() once at startup; do not call Sentry.init anywhere
 * else — a second init can produce duplicate-init warnings and split
 * events between two configurations.
 *
 * The DSN comes from app.json `extra.sentryDsn` (or the
 * EXPO_PUBLIC_SENTRY_DSN env var). A Sentry DSN is public — it only
 * allows sending errors, not reading data.
 */

import * as Sentry from '@sentry/react-native';
import Constants from 'expo-constants';

const SENTRY_DSN =
  (Constants.expoConfig?.extra?.sentryDsn as string | undefined) ||
  process.env.EXPO_PUBLIC_SENTRY_DSN ||
  ''; // ← paste your DSN here as fallback

export const initSentry = () => {
  if (!SENTRY_DSN) {
    if (__DEV__) console.warn('[Sentry] No DSN configured, skipping init');
    return;
  }

  Sentry.init({
    dsn: SENTRY_DSN,
    debug: __DEV__,
    enabled: !__DEV__, // Only report crashes in production
    sendDefaultPii: false, // Never attach default PII (kept from the old _layout init)
    tracesSampleRate: 0.2, // 20% of transactions for performance monitoring
    environment: __DEV__ ? 'development' : 'production',
    release: Constants.expoConfig?.version || 'unknown',
    dist: String(
      Constants.expoConfig?.ios?.buildNumber ||
        Constants.expoConfig?.android?.versionCode ||
        '0'
    ),
    beforeSend(event) {
      // Strip PII
      if (event.user) delete event.user.email;
      return event;
    },
  });
};

export const captureException = (
  error: unknown,
  context?: Record<string, any>
) => {
  if (__DEV__) console.error('[Sentry]', error, context);
  Sentry.captureException(error, { extra: context });
};

export const captureMessage = (message: string, level: Sentry.SeverityLevel = 'info') => {
  Sentry.captureMessage(message, level);
};

export const addBreadcrumb = (message: string, category = 'app', data?: Record<string, any>) => {
  Sentry.addBreadcrumb({ message, category, data, level: 'info' });
};

export const setUserContext = (id: string | null) => {
  Sentry.setUser(id ? { id } : null);
};

export { Sentry };
