import type { ValueTransformer } from 'typeorm';

/** Postgres BIGINT comes back as a string; amounts in cents fit safely in a JS number. */
export const bigintToNumber: ValueTransformer = {
  to: (value: number | null) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};
