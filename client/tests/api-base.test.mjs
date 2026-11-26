import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveApiBase } from '../src/services/apiBase.js';

test('production builds use the public API when development settings are absent or left behind', () => {
  for (const value of [undefined, '', 'http://localhost:5000/api', 'http://127.0.0.1:5000/']) {
    assert.equal(resolveApiBase(value, false), 'https://api.dinefor.com/api');
  }
});

test('development uses the phone-accessible proxy and explicit endpoints stay configured', () => {
  assert.equal(resolveApiBase('', true), '/api');
  assert.equal(resolveApiBase('http://localhost:5000/api', true), '/api');
  assert.equal(resolveApiBase(' https://api.dinefor.com/api/ ', false), 'https://api.dinefor.com/api');
  assert.equal(resolveApiBase('/api', false), '/api');
  assert.equal(resolveApiBase('https://staging.example.com/api', true), 'https://staging.example.com/api');
});
