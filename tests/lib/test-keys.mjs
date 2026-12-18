// Throwaway API keys for tests: an env object in the DIPLOMATICA_API_KEYS shape
// (src/api/keys.js) and request helpers that send a key.
import { createHash } from 'node:crypto';

export const KEY_BUILDER = 'dpk_test_BuilderBuilderBuilderBuilder0000';
export const KEY_BUSINESS = 'dpk_test_BusinessBusinessBusinessBusine00';
export const KEY_EXPIRED = 'dpk_test_ExpiredExpiredExpiredExpired0000';
const h = (k) => createHash('sha256').update(k).digest('hex');
export const TEST_ENV = { DIPLOMATICA_API_KEYS: JSON.stringify([
  { id: 'test-builder', hash: h(KEY_BUILDER), plan: 'builder', sandbox: true, expires: '2999-12-31' },
  { id: 'test-business', hash: h(KEY_BUSINESS), plan: 'business', sandbox: true, expires: '2999-12-31' },
  { id: 'test-expired', hash: h(KEY_EXPIRED), plan: 'business', sandbox: true, expires: '2000-01-01' },
]) };
export const withKey = (key, init = {}) => ({ ...init, headers: { ...(init.headers ?? {}), authorization: `Bearer ${key}` } });
