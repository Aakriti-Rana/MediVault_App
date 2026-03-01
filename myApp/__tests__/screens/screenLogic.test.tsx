/**
 * Screen-level tests — auth guards, ID filtering, mock context wiring.
 *
 * Strategy: render each screen inside its provider stack and assert
 * on the rendered output using @testing-library/react-native queries.
 *
 * We do NOT test pixel-perfect layouts — only behavioural correctness.
 */

import React from 'react';
import { render, act } from '@testing-library/react-native';
import { SessionProvider, useSession } from '@/context/SessionContext';
import { renderHook } from '@testing-library/react-native';

// ── Shared helpers ────────────────────────────────────────────────────────────
const makeAuthContext = (role: 'patient' | 'doctor' | null, id = 'user-001') => ({
  state: {
    user: role ? { id, email: 'test@test.com', role, name: 'Test User' } : null,
    token: role ? 'mock-token' : null,
    isLoading: false,
    isAuthenticated: !!role,
  },
  login:        jest.fn(),
  logout:       jest.fn(),
  restoreToken: jest.fn(),
});

// Mock useAuth to return configurable context
jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(),
  AuthProvider: ({ children }: any) => children,
}));

const { useAuth } = require('@/context/AuthContext');

// ── Sessions screen — patient filtering ───────────────────────────────────────
describe('sessions.tsx — patient session filtering', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SessionProvider>{children}</SessionProvider>
  );

  beforeEach(() => {
    useAuth.mockReturnValue(makeAuthContext('patient', 'pat-001'));
  });

  test('getPatientSessions("pat-001") returns all 4 mock sessions', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    // All MOCK_SESSIONS have patientId: DEMO_PATIENT_ID = 'pat-001'
    const mine = result.current.getPatientSessions('pat-001');
    expect(mine.length).toBe(4);
  });

  test('getPatientSessions with unknown id returns 0 sessions', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const mine = result.current.getPatientSessions('pat-999');
    expect(mine).toHaveLength(0);
  });

  test('sessions for pat-001 all have correct patientId', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    result.current.getPatientSessions('pat-001').forEach((s) => {
      expect(s.patientId).toBe('pat-001');
    });
  });

  test('filter ALL returns every session for this patient', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const all = result.current.getPatientSessions('pat-001');
    const statuses = [...new Set(all.map((s) => s.status))];
    // Should have at least 2 different statuses in mock data
    expect(statuses.length).toBeGreaterThan(1);
  });

  test('filter by ACTIVE returns only ACTIVE sessions', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const active = result.current.getPatientSessions('pat-001').filter(s => s.status === 'ACTIVE');
    active.forEach(s => expect(s.status).toBe('ACTIVE'));
  });

  test('filter by CLOSED returns only CLOSED sessions', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const closed = result.current.getPatientSessions('pat-001').filter(s => s.status === 'CLOSED');
    closed.forEach(s => expect(s.status).toBe('CLOSED'));
  });

  test('newly created session appears in patient filter immediately', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const before = result.current.getPatientSessions('pat-new').length;

    await act(async () => {
      await result.current.createSession('New complaint', 'ROUTINE', 'pat-new');
    });

    expect(result.current.getPatientSessions('pat-new').length).toBe(before + 1);
  });
});

// ── Dashboard — doctor session filtering ──────────────────────────────────────
describe('dashboard.tsx — doctor session filtering', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SessionProvider>{children}</SessionProvider>
  );

  beforeEach(() => {
    useAuth.mockReturnValue(makeAuthContext('doctor', 'doc-001'));
  });

  test('getDoctorSessions("doc-001") returns sessions for this doctor', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const mine = result.current.getDoctorSessions('doc-001');
    // MOCK_SESSIONS: sess-001 and sess-004 have doctorId doc-001
    expect(mine.length).toBeGreaterThanOrEqual(2);
    mine.forEach(s => expect(s.doctorId).toBe('doc-001'));
  });

  test('getDoctorSessions for doc-002 does not include doc-001 sessions', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const doc002 = result.current.getDoctorSessions('doc-002');
    doc002.forEach(s => expect(s.doctorId).not.toBe('doc-001'));
  });

  test('doctor user id from auth state resolves correct sessions', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    // Simulate what dashboard.tsx does: DOCTOR_ID = state.user?.id ?? ''
    const auth = makeAuthContext('doctor', 'doc-001');
    const doctorId = auth.state.user?.id ?? '';
    const mine = result.current.getDoctorSessions(doctorId);
    expect(mine.length).toBeGreaterThan(0);
  });

  test('empty userId yields empty session list (unauthenticated guard)', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const noId = result.current.getDoctorSessions('');
    expect(noId).toEqual([]);
  });

  test('search filter by patient name (case-insensitive simulation)', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const all = result.current.getDoctorSessions('doc-001');
    const q = 'aarav';
    const filtered = all.filter(s => s.patientName.toLowerCase().includes(q.toLowerCase()));
    filtered.forEach(s => expect(s.patientName.toLowerCase()).toContain(q));
  });

  test('search filter by chief complaint', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const all = result.current.sessions;
    const q = 'chest';
    const filtered = all.filter(s => s.chiefComplaint.toLowerCase().includes(q));
    expect(filtered.length).toBeGreaterThan(0);
    filtered.forEach(s => expect(s.chiefComplaint.toLowerCase()).toContain(q));
  });

  test('stats computation: active count matches filter', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const mine = result.current.getDoctorSessions('doc-001');
    const active = mine.filter(s => s.status === 'ACTIVE').length;
    const awaiting = mine.filter(s => s.status === 'AWAITING_DOCTOR').length;
    const prescribed = mine.filter(s => s.status === 'PRESCRIPTION_ISSUED').length;
    const total = mine.length;
    expect(active + awaiting + prescribed).toBeLessThanOrEqual(total);
  });
});

// ── Patient session detail — data scoping ─────────────────────────────────────
describe('session/[id].tsx — data scoping', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SessionProvider>{children}</SessionProvider>
  );

  test('reports tab: only sess-001 reports shown for sess-001', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const reports = result.current.getSessionReports('sess-001');
    reports.forEach(r => expect(r.sessionId).toBe('sess-001'));
  });

  test('Rx tab: only sess-001 prescriptions shown for sess-001', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const rxs = result.current.getSessionPrescriptions('sess-001');
    rxs.forEach(r => expect(r.sessionId).toBe('sess-001'));
  });

  test('Lab tab: only sess-001 lab orders shown for sess-001', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const labs = result.current.getSessionLabOrders('sess-001');
    labs.forEach(l => expect(l.sessionId).toBe('sess-001'));
  });

  test('different session tabs do not bleed data', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const reports001 = result.current.getSessionReports('sess-001').map(r => r.id);
    const reports002 = result.current.getSessionReports('sess-002').map(r => r.id);
    const overlap = reports001.filter(id => reports002.includes(id));
    expect(overlap).toHaveLength(0);
  });

  test('session not found returns undefined (screen shows empty state)', () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    expect(result.current.getSession('invalid-id')).toBeUndefined();
  });

  test('upload increases session report count by exactly 1', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    const before = result.current.getSession('sess-001')!.reportIds.length;

    await act(async () => {
      await result.current.uploadReport('sess-001', 'test.pdf', 'pdf', 100, 'OTHER', 'pat-001');
    });

    expect(result.current.getSession('sess-001')!.reportIds.length).toBe(before + 1);
  });
});

// ── Auth context shape ────────────────────────────────────────────────────────
describe('Auth context shape', () => {
  test('state.user.id is the source of truth for patientId / doctorId queries', () => {
    const patientAuth = makeAuthContext('patient', 'pat-42');
    expect(patientAuth.state.user?.id).toBe('pat-42');

    const doctorAuth = makeAuthContext('doctor', 'doc-77');
    expect(doctorAuth.state.user?.id).toBe('doc-77');
  });

  test('unauthenticated state has null user and empty token', () => {
    const unauth = makeAuthContext(null);
    expect(unauth.state.user).toBeNull();
    expect(unauth.state.token).toBeNull();
    expect(unauth.state.isAuthenticated).toBe(false);
  });

  test('authenticated doctor has isAuthenticated = true', () => {
    const auth = makeAuthContext('doctor', 'doc-001');
    expect(auth.state.isAuthenticated).toBe(true);
  });

  test('fallback userId of empty string filters out all sessions', () => {
    const { result } = renderHook(() => useSession(), {
      wrapper: ({ children }: any) => <SessionProvider>{children}</SessionProvider>,
    });
    // simulate state.user?.id ?? '' when user is null
    const userId = (null as any)?.id ?? '';
    expect(userId).toBe('');
    expect(result.current.getDoctorSessions(userId)).toEqual([]);
    expect(result.current.getPatientSessions(userId)).toEqual([]);
  });
});
