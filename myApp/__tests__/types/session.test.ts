/**
 * Tests for types/session.ts — domain type integrity.
 *
 * What we verify:
 *  • SESSION_STATUS_CONFIG is exhaustive (covers every SessionStatus value)
 *  • Every config entry has required display fields
 *  • Type-level constants compile and are well-formed
 */

import {
  SESSION_STATUS_CONFIG,
  SessionStatus,
  SessionStatusConfig,
} from '@/types/session';

// All values the discriminated union permits
const ALL_STATUSES: SessionStatus[] = [
  'CREATED',
  'ACTIVE',
  'AWAITING_DOCTOR',
  'PRESCRIPTION_ISSUED',
  'CLOSED',
];

// ── Exhaustiveness ────────────────────────────────────────────────────────────
describe('SESSION_STATUS_CONFIG — exhaustiveness', () => {
  test('config has an entry for every SessionStatus', () => {
    ALL_STATUSES.forEach((status) => {
      expect(SESSION_STATUS_CONFIG).toHaveProperty(status);
    });
  });

  test('no extra / undeclared keys in config', () => {
    const configKeys = Object.keys(SESSION_STATUS_CONFIG);
    expect(configKeys.sort()).toEqual([...ALL_STATUSES].sort());
  });
});

// ── Shape of each config entry ────────────────────────────────────────────────
describe.each(ALL_STATUSES)('SESSION_STATUS_CONFIG["%s"]', (status) => {
  let config: SessionStatusConfig;

  beforeAll(() => {
    config = SESSION_STATUS_CONFIG[status];
  });

  test('has a non-empty label', () => {
    expect(typeof config.label).toBe('string');
    expect(config.label.length).toBeGreaterThan(0);
  });

  test('bgColor is a valid CSS hex string', () => {
    expect(config.bgColor).toMatch(/^#[0-9A-Fa-f]{3,8}$/);
  });

  test('textColor is a valid CSS hex string', () => {
    expect(config.textColor).toMatch(/^#[0-9A-Fa-f]{3,8}$/);
  });

  test('icon is a non-empty string (Ionicons name)', () => {
    expect(typeof config.icon).toBe('string');
    expect(config.icon.length).toBeGreaterThan(0);
  });

  test('bgColor and textColor are distinct (accessibility contrast)', () => {
    expect(config.bgColor).not.toBe(config.textColor);
  });
});

// ── Lifecycle ordering ────────────────────────────────────────────────────────
describe('SessionStatus — lifecycle ordering sanity', () => {
  /**
   * MediVault session lifecycle:
   *   CREATED → ACTIVE → AWAITING_DOCTOR → PRESCRIPTION_ISSUED → CLOSED
   *
   * We just verify the config keys represent a sensible clinical flow
   * by checking each terminal state has the expected label.
   */
  test('CREATED label reflects initial state', () => {
    expect(SESSION_STATUS_CONFIG.CREATED.label).toBe('Created');
  });

  test('ACTIVE label reflects open clinical episode', () => {
    expect(SESSION_STATUS_CONFIG.ACTIVE.label).toBe('Active');
  });

  test('CLOSED label reflects terminal state', () => {
    expect(SESSION_STATUS_CONFIG.CLOSED.label).toBe('Closed');
  });
});
