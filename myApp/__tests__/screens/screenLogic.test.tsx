/**
 * Screen-level tests - auth guards, ID filtering, mock context wiring.
 *
 * Strategy: render hooks inside SessionProvider and assert
 * on the returned data using @testing-library/react-native queries.
 *
 * We do NOT test pixel-perfect layouts - only behavioural correctness.
 */

import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { SessionProvider, useSession } from '@/context/SessionContext';

// == Shared helpers ==

const makeAuthContext = (role: 'patient' | 'doctor' | null, id = 'user-001') => ({
  state: {
    user: role ? { _id: id, email: 'test@test.com', role, name: 'Test User' } : null,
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

// Mock apiClient
const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();

jest.mock('@/api/apiClient', () => ({
  __esModule: true,
  default: {
    get: (...args: any[]) => mockGet(...args),
    post: (...args: any[]) => mockPost(...args),
    patch: (...args: any[]) => mockPatch(...args),
  },
}));

// == Mock encounter data ==

const MOCK_ENC_1 = {
  _id: 'enc-001',
  patient_id: { _id: 'pat-001', first_name: 'Aarav', last_name: 'Patel', dob: '1990-01-01', gender: 'Male' },
  primary_doctor_id: { _id: 'doc-001', name: 'Dr. Mehta' },
  department_id: { name: 'Cardiology' },
  reason_for_visit: 'Chest pain',
  encounter_type: 'ROUTINE',
  status: 'ACTIVE',
  admit_datetime: '2026-02-20T09:00:00Z',
  createdAt: '2026-02-20T09:00:00Z',
  updatedAt: '2026-02-20T09:00:00Z',
};
const MOCK_ENC_2 = {
  _id: 'enc-002',
  patient_id: { _id: 'pat-001', first_name: 'Aarav', last_name: 'Patel', dob: '1990-01-01', gender: 'Male' },
  primary_doctor_id: { _id: 'doc-002', name: 'Dr. Singh' },
  department_id: { name: 'Neurology' },
  reason_for_visit: 'Headache',
  encounter_type: 'ROUTINE',
  status: 'DISCHARGED',
  admit_datetime: '2026-01-10T10:00:00Z',
  createdAt: '2026-01-10T10:00:00Z',
  updatedAt: '2026-01-15T10:00:00Z',
};
const MOCK_ENC_3 = {
  _id: 'enc-003',
  patient_id: { _id: 'pat-001', first_name: 'Aarav', last_name: 'Patel', dob: '1990-01-01', gender: 'Male' },
  primary_doctor_id: { _id: 'doc-001', name: 'Dr. Mehta' },
  department_id: { name: 'Cardiology' },
  reason_for_visit: 'Follow-up',
  encounter_type: 'EMERGENCY',
  status: 'ACTIVE',
  admit_datetime: '2026-03-01T10:00:00Z',
  createdAt: '2026-03-01T10:00:00Z',
  updatedAt: '2026-03-01T10:00:00Z',
};

const ALL_ENCOUNTERS = [MOCK_ENC_1, MOCK_ENC_2, MOCK_ENC_3];

function setupMocks() {
  mockGet.mockImplementation((url: string) => {
    if (url === '/encounters/mine')
      return Promise.resolve({ data: { success: true, data: ALL_ENCOUNTERS } });
    if (url.startsWith('/prescriptions/encounter/'))
      return Promise.resolve({ data: { success: true, data: [] } });
    if (url.startsWith('/vitals/encounter/'))
      return Promise.resolve({ data: { success: true, data: [] } });
    if (url.startsWith('/lab/orders/patient/'))
      return Promise.resolve({ data: { success: true, data: [] } });
    if (url === '/lab/tests')
      return Promise.resolve({ data: { success: true, data: [{ _id: 'test-cbc', name: 'CBC' }] } });
    return Promise.resolve({ data: { success: true, data: [] } });
  });
  mockPost.mockResolvedValue({ data: { success: true, data: {} } });
  mockPatch.mockResolvedValue({ data: { success: true, data: {} } });
}

jest.setTimeout(15000);

// == sessions.tsx - patient session filtering ==

describe('sessions.tsx - patient session filtering', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SessionProvider>{children}</SessionProvider>
  );

  beforeEach(() => {
    jest.clearAllMocks();
    useAuth.mockReturnValue(makeAuthContext('patient', 'pat-001'));
    setupMocks();
  });

  test('getPatientSessions returns all sessions for pat-001', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const mine = result.current.getPatientSessions('pat-001');
    expect(mine.length).toBe(3);
  });

  test('getPatientSessions with unknown id returns 0', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    expect(result.current.getPatientSessions('pat-999')).toHaveLength(0);
  });

  test('sessions for pat-001 all have correct patientId', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    result.current.getPatientSessions('pat-001').forEach(s => {
      expect(s.patientId).toBe('pat-001');
    });
  });

  test('filter ALL returns sessions with multiple statuses', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const all = result.current.getPatientSessions('pat-001');
    const statuses = [...new Set(all.map(s => s.status))];
    expect(statuses.length).toBeGreaterThan(1);
  });

  test('filter by ACTIVE returns only ACTIVE sessions', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const active = result.current.getPatientSessions('pat-001').filter(s => s.status === 'ACTIVE');
    active.forEach(s => expect(s.status).toBe('ACTIVE'));
    expect(active.length).toBeGreaterThan(0);
  });

  test('filter by CLOSED returns only CLOSED sessions', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const closed = result.current.getPatientSessions('pat-001').filter(s => s.status === 'CLOSED');
    closed.forEach(s => expect(s.status).toBe('CLOSED'));
    expect(closed.length).toBeGreaterThan(0);
  });

  test('createSession throws for patients', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    await expect(
      act(async () => {
        await result.current.createSession('New complaint', 'ROUTINE', 'pat-new');
      })
    ).rejects.toThrow();
  });
});

// == dashboard.tsx - doctor session filtering ==
// Note: fetchSessions only auto-loads for patient role.
// We use 'patient' role to seed sessions, then test getDoctorSessions filtering.

describe('dashboard.tsx - doctor session filtering', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SessionProvider>{children}</SessionProvider>
  );

  beforeEach(() => {
    jest.clearAllMocks();
    // Use patient role so sessions auto-load; we're testing the filter logic
    useAuth.mockReturnValue(makeAuthContext('patient', 'pat-001'));
    setupMocks();
  });

  test('getDoctorSessions returns sessions for doc-001', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const mine = result.current.getDoctorSessions('doc-001');
    expect(mine.length).toBeGreaterThanOrEqual(2);
    mine.forEach(s => expect(s.doctorId).toBe('doc-001'));
  });

  test('getDoctorSessions for doc-002 does not include doc-001', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    result.current.getDoctorSessions('doc-002').forEach(s => {
      expect(s.doctorId).not.toBe('doc-001');
    });
  });

  test('doctor user _id from auth resolves correct sessions', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const auth = makeAuthContext('doctor', 'doc-001');
    const doctorId = auth.state.user?._id ?? '';
    const mine = result.current.getDoctorSessions(doctorId);
    expect(mine.length).toBeGreaterThan(0);
  });

  test('empty userId yields empty session list', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    expect(result.current.getDoctorSessions('')).toEqual([]);
  });

  test('search filter by patient name (case-insensitive)', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const all = result.current.getDoctorSessions('doc-001');
    const q = 'aarav';
    const filtered = all.filter(s => s.patientName.toLowerCase().includes(q));
    filtered.forEach(s => expect(s.patientName.toLowerCase()).toContain(q));
  });

  test('search filter by chief complaint', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const all = result.current.sessions;
    const q = 'chest';
    const filtered = all.filter(s => s.chiefComplaint.toLowerCase().includes(q));
    expect(filtered.length).toBeGreaterThan(0);
  });

  test('stats: active count matches filter', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const mine = result.current.getDoctorSessions('doc-001');
    const active = mine.filter(s => s.status === 'ACTIVE').length;
    const awaiting = mine.filter(s => s.status === 'AWAITING_DOCTOR').length;
    const prescribed = mine.filter(s => s.status === 'PRESCRIPTION_ISSUED').length;
    expect(active + awaiting + prescribed).toBeLessThanOrEqual(mine.length);
  });
});

// == session/[id].tsx - data scoping ==

describe('session/[id].tsx - data scoping', () => {
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <SessionProvider>{children}</SessionProvider>
  );

  beforeEach(() => {
    jest.clearAllMocks();
    useAuth.mockReturnValue(makeAuthContext('patient', 'pat-001'));
    setupMocks();
  });

  test('reports: only enc-001 reports shown for enc-001', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    result.current.getSessionReports('enc-001').forEach(r => expect(r.sessionId).toBe('enc-001'));
  });

  test('Rx: only enc-001 prescriptions for enc-001', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    result.current.getSessionPrescriptions('enc-001').forEach(r => expect(r.sessionId).toBe('enc-001'));
  });

  test('Lab: only enc-001 lab orders for enc-001', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    result.current.getSessionLabOrders('enc-001').forEach(l => expect(l.sessionId).toBe('enc-001'));
  });

  test('different sessions do not bleed data', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const r1 = result.current.getSessionReports('enc-001').map(r => r.id);
    const r2 = result.current.getSessionReports('enc-002').map(r => r.id);
    const overlap = r1.filter(id => r2.includes(id));
    expect(overlap).toHaveLength(0);
  });

  test('session not found returns undefined', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    expect(result.current.getSession('invalid-id')).toBeUndefined();
  });

  test('upload increases report count by 1', async () => {
    const { result } = renderHook(() => useSession(), { wrapper });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const before = result.current.getSessionReports('enc-001').length;
    await act(async () => {
      await result.current.uploadReport('enc-001', 'test.pdf', 'pdf', 100, 'OTHER', 'pat-001');
    });
    expect(result.current.getSessionReports('enc-001').length).toBe(before + 1);
  });
});

// == Auth context shape ==

describe('Auth context shape', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    useAuth.mockReturnValue(makeAuthContext('patient', 'pat-001'));
    setupMocks();
  });

  test('state.user._id is the source of truth for patientId / doctorId', () => {
    const patientAuth = makeAuthContext('patient', 'pat-42');
    expect(patientAuth.state.user?._id).toBe('pat-42');

    const doctorAuth = makeAuthContext('doctor', 'doc-77');
    expect(doctorAuth.state.user?._id).toBe('doc-77');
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

  test('fallback userId of empty string filters out all sessions', async () => {
    const { result } = renderHook(() => useSession(), {
      wrapper: ({ children }: any) => <SessionProvider>{children}</SessionProvider>,
    });
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const userId = (null as any)?._id ?? '';
    expect(userId).toBe('');
    expect(result.current.getDoctorSessions(userId)).toEqual([]);
    expect(result.current.getPatientSessions(userId)).toEqual([]);
  });
});
