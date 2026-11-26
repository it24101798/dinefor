// Phones use the Vite proxy in development. Production uses the public API
// when no endpoint is supplied or a local development value is left in .env.
export function resolveApiBase(configured = '', development = false) {
  const value = String(configured || '').trim().replace(/\/+$/, '');
  const localBackend = /^https?:\/\/(localhost|127\.0\.0\.1):5000(?:\/api)?$/i.test(value);
  if (!value || localBackend) {
    return development ? '/api' : 'https://api.dinefor.com/api';
  }
  return value;
}
