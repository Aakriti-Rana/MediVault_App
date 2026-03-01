/**
 * Tests for context/SessionContext.tsx - API-backed version.
 *
 * Strategy:
 *  - Mock useAuth to provide an authenticated user
 *  - Mock apiClient (axios) to return controlled data
 *  - Verify all selectors, patient actions, doctor actions
 */

import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { SessionProvider, useSession } from '@/context/SessionContext';

// == Mocks ==

const mockAuthState = {
  user: { _id: 'pat-001', role: 'patient', name: 'Test Patient', email: 'test@test.com' },
  isAuthenticated: true,
  isLoading: false,
};

jest.mock('@/context/AuthContext', () => ({
  useAuth: jest.fn(() => ({
    state: mockAuthState,
    login: jest.fn(),
    logout: jest.fn(),
    restoreToken: jest.fn(),
  })),
  AuthProvider: ({ children }: any) => children,
}));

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

// == Helpers ==

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SessionProvider>{children}</SessionProvider>
);
const renderSession = () => renderHook(() => useSession(), { wrapper });

const MOCK_ENC_1 = {
  _id: 'enc-001',
  patient_id: {
    _id: 'pat-001', first_name: 'Aarav', last_name: 'Patel',
    dob: '1990-01-01', gender: 'Male', patient_id: 'MV-2025-0001',
  },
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
  patient_id: {
    _id: 'pat-001', first_name: 'Aarav', last_name: 'Patel',
    dob: '1990-01-01', gender: 'Male', patient_id: 'MV-2025-0002',
  },
  primary_doctor_id: { _id: 'doc-002', name: 'Dr. Singh' },
  department_id: { name: 'Neurology' },
  reason_for_visit: 'Headache',
  encounter_type: 'ROUTINE',
  status: 'DISCHARGED',
  admit_datetime: '2026-01-10T10:00:00Z',
  createdAt: '2026-01-10T10:00:00Z',
  updatedAt: '2026-01-15T10:00:00Z',
};

function setupDefaultMocks() {
  mockGet.mockImplementation((url: string) => {
    if (url === '/encounters/mine')
      return Promise.resolve({ data: { success: true, data: [MOCK_ENC_1, MOCK_ENC_2] } });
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

beforeEach(() => {
  jest.clearAllMocks();
  setupDefaultMocks();
});

jest.setTimeout(15000);

// ======== SELECTORS ========
describe('Selectors', () => {
  describe('getSession', () => {
    test('returns existing session by id', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      const s = result.current.getSession('enc-001');
      expect(s).toBeDefined();
      expect(s?.id).toBe('enc-001');
    });

    test('returns undefined for unknown id', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      expect(result.current.getSession('does-not-exist')).toBeUndefined();
    });

    test('returns undefined for empty string id', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      expect(result.current.getSession('')).toBeUndefined();
    });
  });

  describe('getSessionReports', () => {
    test('returns empty array for session with no reports', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      expect(result.current.getSessionReports('enc-001')).toEqual([]);
    });

    test('returns empty array for unknown session', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      expect(result.current.getSessionReports('ghost')).toEqual([]);
    });
  });

  describe('getSessionPrescriptions', () => {
    test('returns empty array for unknown sessionId', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      expect(result.current.getSessionPrescriptions('nope')).toEqual([]);
    });
  });

  describe('getSessionLabOrders', () => {
    test('returns empty array initially', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      expect(result.current.getSessionLabOrders('enc-001')).toEqual([]);
    });
  });

  describe('getSessionVitals', () => {
    test('returns empty array initially', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      expect(result.current.getSessionVitals('enc-001')).toEqual([]);
    });
  });

  describe('getPatientSessions', () => {
    test('filters sessions by patientId', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      const sessions = result.current.getPatientSessions('pat-001');
      expect(sessions.length).toBe(2);
      sessions.forEach(s => expect(s.patientId).toBe('pat-001'));
    });

    test('returns empty for unknown patient', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      expect(result.current.getPatientSessions('ghost')).toEqual([]);
    });
  });

  describe('getDoctorSessions', () => {
    test('filters sessions by doctorId', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      const doc1 = result.current.getDoctorSessions('doc-001');
      expect(doc1.length).toBe(1);
      doc1.forEach(s => expect(s.doctorId).toBe('doc-001'));
    });

    test('returns empty for unknown doctor', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      expect(result.current.getDoctorSessions('ghost')).toEqual([]);
    });
  });
});

// ======== PATIENT ACTIONS ========
describe('Patient actions', () => {
  describe('createSession', () => {
    test('throws because patients cannot create encounters', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await expect(
        act(async () => {
          await result.current.createSession('Headache', 'ROUTINE', 'pat-001');
        })
      ).rejects.toThrow();
    });
  });

  describe('uploadReport', () => {
    test('adds report to local state', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      const before = result.current.reports.length;
      await act(async () => {
        await result.current.uploadReport('enc-001', 'test.pdf', 'pdf', 100, 'BLOOD_TEST', 'pat-001');
      });
      expect(result.current.reports.length).toBe(before + 1);
    });

    test('stores correct uploadedBy', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      let rep: any;
      await act(async () => {
        rep = await result.current.uploadReport('enc-001', 'r.pdf', 'pdf', 50, 'OTHER', 'pat-unique');
      });
      expect(rep.uploadedBy).toBe('pat-unique');
    });

    test('supports all valid fileType values', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      const types: Array<'pdf' | 'jpg' | 'png' | 'dicom'> = ['pdf', 'jpg', 'png', 'dicom'];
      for (const ft of types) {
        let r: any;
        await act(async () => {
          r = await result.current.uploadReport('enc-001', 'f.' + ft, ft, 10, 'OTHER', 'p');
        });
        expect(r.fileType).toBe(ft);
      }
    });
  });

  describe('deleteReport', () => {
    test('removes report after upload', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      let rep: any;
      await act(async () => {
        rep = await result.current.uploadReport('enc-001', 'd.pdf', 'pdf', 10, 'OTHER', 'pat-001');
      });
      const before = result.current.reports.length;
      await act(async () => { await result.current.deleteReport(rep.id); });
      expect(result.current.reports.length).toBe(before - 1);
    });

    test('silently ignores unknown reportId', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await expect(
        act(async () => { await result.current.deleteReport('ghost-999'); })
      ).resolves.not.toThrow();
    });
  });

  describe('sendPatientAiMessage', () => {
    test('adds user message to patientChats', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await act(async () => {
        await result.current.sendPatientAiMessage('enc-001', 'What does SpO2 mean?');
      });
      const msgs = result.current.patientChats['enc-001'];
      expect(msgs.some(m => m.role === 'user' && m.content === 'What does SpO2 mean?')).toBe(true);
    });

    test('appends AI assistant reply', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await act(async () => {
        await result.current.sendPatientAiMessage('enc-001', 'Is Aspirin safe?');
      });
      const msgs = result.current.patientChats['enc-001'];
      expect(msgs.some(m => m.role === 'assistant')).toBe(true);
    });

    test('messages have mode=patient', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await act(async () => {
        await result.current.sendPatientAiMessage('enc-001', 'Test');
      });
      (result.current.patientChats['enc-001'] ?? []).forEach(m => expect(m.mode).toBe('patient'));
    });

    test('each message has unique id', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await act(async () => {
        await result.current.sendPatientAiMessage('enc-001', 'First');
        await result.current.sendPatientAiMessage('enc-001', 'Second');
      });
      const ids = result.current.patientChats['enc-001'].map(m => m.id);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });
});

// ======== DOCTOR ACTIONS ========
describe('Doctor actions', () => {
  const MED = { name: 'Paracetamol', dosage: '500 mg', frequency: 'Twice daily', duration: '5 days', route: 'Oral' };

  describe('createPrescription', () => {
    test('adds prescription to state via API', async () => {
      mockPost.mockImplementation((url: string) => {
        if (url === '/prescriptions')
          return Promise.resolve({ data: { success: true, data: { _id: 'rx-new', date: '2026-03-01' } } });
        return Promise.resolve({ data: { success: true, data: {} } });
      });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      const before = result.current.prescriptions.length;
      await act(async () => {
        await result.current.createPrescription('enc-001', [MED], 'doc-001', 'Dr. Smith');
      });
      expect(result.current.prescriptions.length).toBe(before + 1);
    });

    test('accepts optional notes and followUpDate', async () => {
      mockPost.mockResolvedValue({ data: { success: true, data: { _id: 'rx-notes', date: '2026-03-01' } } });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      let rx: any;
      await act(async () => {
        rx = await result.current.createPrescription('enc-001', [MED], 'doc-001', 'Dr. X', 'Take after meals', '2026-04-01');
      });
      expect(rx).toBeDefined();
      expect(rx.notes).toBe('Take after meals');
      expect(rx.followUpDate).toBe('2026-04-01');
    });
  });

  describe('orderLab', () => {
    test('adds lab order to state', async () => {
      mockPost.mockResolvedValue({ data: { success: true, data: { _id: 'lab-new' } } });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      const before = result.current.labOrders.length;
      await act(async () => {
        await result.current.orderLab('enc-001', 'CBC', 'ROUTINE');
      });
      expect(result.current.labOrders.length).toBe(before + 1);
    });

    test('new lab order has ORDERED status and isReviewed false', async () => {
      mockPost.mockResolvedValue({ data: { success: true, data: { _id: 'lab-lft' } } });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      let lab: any;
      await act(async () => {
        lab = await result.current.orderLab('enc-001', 'LFT', 'URGENT');
      });
      expect(lab.status).toBe('ORDERED');
      expect(lab.isReviewed).toBe(false);
    });
  });

  describe('recordVitals', () => {
    const VD = { temp: 37.2, pulse: 72, bpSystolic: 120, bpDiastolic: 80, spo2: 98 };

    test('adds vital to state via API', async () => {
      mockPost.mockResolvedValue({
        data: { success: true, data: { _id: 'v-new', recorded_at: '2026-03-01T10:00:00Z', temperature: 37.2, pulse: 72, bp_systolic: 120, bp_diastolic: 80, spo2: 98 } },
      });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      const before = result.current.vitals.length;
      await act(async () => { await result.current.recordVitals('enc-001', VD); });
      expect(result.current.vitals.length).toBe(before + 1);
    });

    test('returns vital with correct sessionId', async () => {
      mockPost.mockResolvedValue({
        data: { success: true, data: { _id: 'v-2', recorded_at: '2026-03-01T10:00:00Z' } },
      });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      let v: any;
      await act(async () => { v = await result.current.recordVitals('enc-001', VD); });
      expect(v.sessionId).toBe('enc-001');
      expect(v.id).toBeTruthy();
    });

    test('accepts SpO2 of 100 (max normal)', async () => {
      mockPost.mockResolvedValue({
        data: { success: true, data: { _id: 'v-spo2', recorded_at: '2026-03-01T10:00:00Z', spo2: 100 } },
      });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      let v: any;
      await act(async () => { v = await result.current.recordVitals('enc-001', { spo2: 100 }); });
      expect(v).toBeDefined();
    });
  });

  describe('updateSessionStatus', () => {
    test('calls PATCH for CLOSED (maps to DISCHARGED)', async () => {
      mockPatch.mockResolvedValue({ data: { success: true, data: {} } });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await act(async () => {
        await result.current.updateSessionStatus('enc-001', 'CLOSED');
      });
      expect(mockPatch).toHaveBeenCalledWith(
        '/encounters/enc-001/status',
        expect.objectContaining({ status: 'DISCHARGED' })
      );
    });

    test('updates local session status', async () => {
      mockPatch.mockResolvedValue({ data: { success: true, data: {} } });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await act(async () => {
        await result.current.updateSessionStatus('enc-001', 'CLOSED');
      });
      expect(result.current.getSession('enc-001')?.status).toBe('CLOSED');
    });

    test('silently handles unknown sessionId', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await expect(
        act(async () => { await result.current.updateSessionStatus('ghost', 'CLOSED'); })
      ).resolves.not.toThrow();
    });
  });

  describe('sendDoctorAiMessage', () => {
    test('adds user message to doctorChats', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await act(async () => {
        await result.current.sendDoctorAiMessage('enc-001', 'Differential?');
      });
      const msgs = result.current.doctorChats['enc-001'] ?? [];
      expect(msgs.some(m => m.role === 'user' && m.content === 'Differential?')).toBe(true);
    });

    test('appends assistant reply', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await act(async () => {
        await result.current.sendDoctorAiMessage('enc-001', 'Next step?');
      });
      const msgs = result.current.doctorChats['enc-001'] ?? [];
      expect(msgs.some(m => m.role === 'assistant')).toBe(true);
    });

    test('messages have mode=doctor', async () => {
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await act(async () => {
        await result.current.sendDoctorAiMessage('enc-001', 'Query');
      });
      (result.current.doctorChats['enc-001'] ?? []).forEach(m => expect(m.mode).toBe('doctor'));
    });
  });

  describe('markLabReviewed', () => {
    test('sets isReviewed = true on existing lab order', async () => {
      mockPost.mockImplementation((url: string) => {
        if (url === '/lab/orders') return Promise.resolve({ data: { success: true, data: { _id: 'lab-mark' } } });
        if (url.includes('/review')) return Promise.resolve({ data: { success: true, data: {} } });
        return Promise.resolve({ data: { success: true, data: {} } });
      });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      let lab: any;
      await act(async () => { lab = await result.current.orderLab('enc-001', 'CBC', 'ROUTINE'); });
      expect(lab.isReviewed).toBe(false);
      await act(async () => { await result.current.markLabReviewed(lab.id); });
      const updated = result.current.labOrders.find(l => l.id === lab.id);
      expect(updated?.isReviewed).toBe(true);
    });

    test('silently ignores unknown labOrderId', async () => {
      mockPost.mockResolvedValue({ data: { success: true, data: {} } });
      const { result } = renderSession();
      await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
      await expect(
        act(async () => { await result.current.markLabReviewed('ghost-lab'); })
      ).resolves.not.toThrow();
    });
  });
});

// ======== DATA LOADING ========
describe('Data loading', () => {
  test('sessions are fetched on mount', async () => {
    const { result } = renderSession();
    await waitFor(() => expect(result.current.sessions.length).toBe(2));
    expect(mockGet).toHaveBeenCalledWith('/encounters/mine');
  });

  test('maps encounter fields correctly', async () => {
    const { result } = renderSession();
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    const s = result.current.getSession('enc-001');
    expect(s?.patientName).toBe('Aarav Patel');
    expect(s?.doctorName).toBe('Dr. Mehta');
    expect(s?.doctorId).toBe('doc-001');
    expect(s?.status).toBe('ACTIVE');
  });

  test('DISCHARGED maps to CLOSED status', async () => {
    const { result } = renderSession();
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    expect(result.current.getSession('enc-002')?.status).toBe('CLOSED');
  });

  test('loadSessionDetails fetches prescriptions, vitals, labs', async () => {
    const mockRx = { _id: 'rx-ld', date: '2026-03-01', items: [], createdAt: '2026-03-01T10:00:00Z' };
    const mockV = { _id: 'v-ld', recorded_at: '2026-03-01T10:00:00Z', temperature: 37.0, pulse: 72 };
    mockGet.mockImplementation((url: string) => {
      if (url === '/encounters/mine') return Promise.resolve({ data: { success: true, data: [MOCK_ENC_1] } });
      if (url === '/prescriptions/encounter/enc-001') return Promise.resolve({ data: { success: true, data: [mockRx] } });
      if (url === '/vitals/encounter/enc-001') return Promise.resolve({ data: { success: true, data: [mockV] } });
      if (url.startsWith('/lab/orders/patient/')) return Promise.resolve({ data: { success: true, data: [] } });
      return Promise.resolve({ data: { success: true, data: [] } });
    });
    const { result } = renderSession();
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    await act(async () => { await result.current.loadSessionDetails('enc-001'); });
    expect(result.current.prescriptions.length).toBeGreaterThanOrEqual(1);
    expect(result.current.vitals.length).toBeGreaterThanOrEqual(1);
  });
});

// ======== STATE ========
describe('State isolation', () => {
  test('uploaded report persists in state', async () => {
    const { result } = renderSession();
    await waitFor(() => expect(result.current.sessions.length).toBeGreaterThan(0));
    await act(async () => {
      await result.current.uploadReport('enc-001', 'iso.pdf', 'pdf', 10, 'OTHER', 'pat-001');
    });
    expect(result.current.reports.length).toBeGreaterThan(0);
  });
});

// ======== GUARD ========
describe('useSession', () => {
  test('throws if used outside SessionProvider', () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useSession())).toThrow();
    spy.mockRestore();
  });
});
