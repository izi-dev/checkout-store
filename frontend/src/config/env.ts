/** Single place that touches import.meta.env (Vite only); mocked in Jest. */
export const env = {
  apiUrl: (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, ''),
};
