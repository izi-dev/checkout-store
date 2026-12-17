const REQUIRED = [
  'DATABASE_URL',
  'PAYMENT_GATEWAY_URL',
  'PAYMENT_PUBLIC_KEY',
  'PAYMENT_PRIVATE_KEY',
  'PAYMENT_INTEGRITY_SECRET',
] as const;

/** Fails fast at boot when required configuration is missing. */
export const validateEnv = (config: Record<string, unknown>): Record<string, unknown> => {
  const missing = REQUIRED.filter((key) => !config[key]);
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  return config;
};
