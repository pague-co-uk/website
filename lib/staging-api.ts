/** Server-side staging endpoint. Never allow this console to target production. */
export function stagingApiUrl(): string {
  const value = process.env.PAGUE_STAGING_API_URL || 'https://staging.api.co.uk/api';
  const url = new URL(value);
  if (url.protocol !== 'https:' || !url.hostname.startsWith('staging.') || url.username || url.password || url.search || url.hash) {
    throw new Error('PAGUE_STAGING_API_URL must be an HTTPS staging host without credentials, query, or fragment.');
  }
  return url.toString().replace(/\/+$/, '');
}
