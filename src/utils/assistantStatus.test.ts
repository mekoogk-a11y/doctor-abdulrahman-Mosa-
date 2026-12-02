import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveAiConnectionDisplay } from './assistantStatus';
import type { HealthStatus } from '../types/platform';

const baseHealth: HealthStatus = {
  status: 'ok',
  backend: 'fastapi',
  database: 'sqlite',
  fileStorage: 'local-uploads',
  aiConfigured: true,
  aiStatus: 'ready',
  aiProvider: 'google-genai',
  model: 'gemini-4-hydrogen',
};

test('resolveAiConnectionDisplay does not show missing key notice while checking', () => {
  const resAr = resolveAiConnectionDisplay(null, 'ar');
  assert.equal(resAr.state, 'checking');
  assert.equal(resAr.showMissingKeyNotice, false);

  const resEn = resolveAiConnectionDisplay(null, 'en');
  assert.equal(resEn.state, 'checking');
  assert.equal(resEn.showMissingKeyNotice, false);
});

test('resolveAiConnectionDisplay hides missing key notice when connected', () => {
  const res = resolveAiConnectionDisplay(baseHealth, 'ar');
  assert.equal(res.state, 'connected');
  assert.equal(res.showMissingKeyNotice, false);
});

test('resolveAiConnectionDisplay shows missing key notice only when server reports unconfigured', () => {
  const res = resolveAiConnectionDisplay(
    { ...baseHealth, aiConfigured: false, aiStatus: 'missing_api_key' },
    'en'
  );
  assert.equal(res.state, 'unconfigured');
  assert.equal(res.showMissingKeyNotice, true);
});

test('resolveAiConnectionDisplay surfaces auth error state without claiming key is unset', () => {
  const res = resolveAiConnectionDisplay(baseHealth, 'ar', 'GEMINI_AUTH_ERROR');
  assert.equal(res.state, 'error');
  assert.equal(res.showMissingKeyNotice, false);
});
