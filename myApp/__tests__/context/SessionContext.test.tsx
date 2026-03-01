/**
 * Tests for context/SessionContext.tsx
 *
 * Coverage targets:
 *  ✓ All 7 selectors
 *  ✓ All 10 patient + doctor actions
 *  ✓ State immutability after each mutation
 *  ✓ Edge cases: unknown IDs, empty inputs, concurrent calls
 *  ✓ Domain invariants: status transitions, referential integrity
 */

import React from 'react';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { SessionProvider, useSession } from '@/context/SessionContext';

// ── Test helper ───────────────────────────────────────────────────────────────
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <SessionProvider>{children}</SessionProvider>
);

const renderSession = () => renderHook(() => useSession(), { wrapper });

// ── SELECTORS ─────────────────────────────────────────────────────────────────
describe('Selectors', () => {
  describe('getSession', () => {
    test('returns existing session by id', () => {
      const { result } = renderSession();
      const session = result.current.getSession('sess-001');
      expect(session).toBeDefined();
      expect(session?.id).toBe('sess-001');
    });

    test('returns undefined for an unknown id', () => {
      const { result } = renderSession();
      expect(result.current.getSession('does-not-exist')).toBeUndefined();
    });

    test('returns undefined for empty string id', () => {
      const { result } = renderSession();
      expect(result.current.getSession('')).toBeUndefined();
    });
  });

  describe('getSessionReports', () => {
    test('returns only reports belonging to the requested session', () => {
      const { result } = renderSession();
      const reports = result.current.getSessionReports('sess-001');
      expect(reports.length).toBeGreaterThan(0);
      reports.forEach((r) => expect(r.sessionId).toBe('sess-001'));
    });

    test('returns empty array for a session with no reports', () => {
      const { result } = renderSession();
      const reports = result.current.getSessionReports('sess-004'); // vitalIds:[] reportIds:[]
      expect(reports).toEqual([]);
    });

    test('returns empty array for completely unknown session', () => {
      const { result } = renderSession();
      expect(result.current.getSessionReports('ghost')).toEqual([]);
    });
  });

  describe('getSessionPrescriptions', () => {
    test('returns prescriptions with matching sessionId', () => {
      const { result } = renderSession();
      const rxs = result.current.getSessionPrescriptions('sess-001');
      expect(rxs.length).toBeGreaterThan(0);
      rxs.forEach((r) => expect(r.sessionId).toBe('sess-001'));
    });

    test('returns empty array for unknown sessionId', () => {
      const { result } = renderSession();
      expect(result.current.getSessionPrescriptions('nope')).toEqual([]);
    });
  });

  describe('getSessionLabOrders', () => {
    test('returns lab orders scoped to sessionId', () => {
      const { result } = renderSession();
      const labs = result.current.getSessionLabOrders('sess-001');
      expect(labs.length).toBeGreaterThan(0);
      labs.forEach((l) => expect(l.sessionId).toBe('sess-001'));
    });
  });

  describe('getSessionVitals', () => {
    test('returns vitals scoped to sessionId', () => {
      const { result } = renderSession();
      const vitals = result.current.getSessionVitals('sess-001');
      expect(vitals.length).toBeGreaterThan(0);
      vitals.forEach((v) => expect(v.sessionId).toBe('sess-001'));
    });
  });

  describe('getPatientSessions', () => {
    test('filters sessions by patientId', () => {
      const { result } = renderSession();
      const sessions = result.current.getPatientSessions('pat-001');
      expect(sessions.length).toBeGreaterThan(0);
      sessions.forEach((s) => expect(s.patientId).toBe('pat-001'));
    });

    test('returns empty array for unknown patient', () => {
      const { result } = renderSession();
      expect(result.current.getPatientSessions('ghost-patient')).toEqual([]);
    });
  });

  describe('getDoctorSessions', () => {
    test('filters sessions by doctorId', () => {
      const { result } = renderSession();
      const sessions = result.current.getDoctorSessions('doc-001');
      expect(sessions.length).toBeGreaterThan(0);
      sessions.forEach((s) => expect(s.doctorId).toBe('doc-001'));
    });

    test('returns empty array for unknown doctor', () => {
      const { result } = renderSession();
      expect(result.current.getDoctorSessions('ghost-doc')).toEqual([]);
    });
  });
});

// ── PATIENT ACTIONS ───────────────────────────────────────────────────────────
describe('Patient actions', () => {
  // ── createSession ──────────────────────────────────────────
  describe('createSession', () => {
    test('adds new session to state', async () => {
      const { result } = renderSession();
      const before = result.current.sessions.length;

      await act(async () => {
        await result.current.createSession('Headache since 3 days', 'ROUTINE', 'pat-002');
      });

      expect(result.current.sessions.length).toBe(before + 1);
    });

    test('new session has status CREATED', async () => {
      const { result } = renderSession();
      let created: any;

      await act(async () => {
        created = await result.current.createSession('Fever', 'URGENT', 'pat-002');
      });

      expect(created.status).toBe('CREATED');
    });

    test('new session stores the supplied patientId', async () => {
      const { result } = renderSession();
      let created: any;

      await act(async () => {
        created = await result.current.createSession('Knee pain', 'ROUTINE', 'pat-xyz');
      });

      expect(created.patientId).toBe('pat-xyz');
    });

    test('new session stores the supplied chiefComplaint', async () => {
      const { result } = renderSession();
      let created: any;
      const complaint = 'Severe abdominal pain radiating to the back';

      await act(async () => {
        created = await result.current.createSession(complaint, 'URGENT', 'pat-003');
      });

      expect(created.chiefComplaint).toBe(complaint);
    });

    test('new session has empty id arrays', async () => {
      const { result } = renderSession();
      let created: any;

      await act(async () => {
        created = await result.current.createSession('Cough', 'ROUTINE', 'pat-002');
      });

      expect(created.reportIds).toEqual([]);
      expect(created.prescriptionIds).toEqual([]);
      expect(created.labOrderIds).toEqual([]);
      expect(created.vitalIds).toEqual([]);
    });

    test('concurrent creates both resolve without race condition', async () => {
      const { result } = renderSession();
      const before = result.current.sessions.length;

      await act(async () => {
        await Promise.all([
          result.current.createSession('Complaint A', 'ROUTINE', 'pat-a'),
          result.current.createSession('Complaint B', 'URGENT', 'pat-b'),
        ]);
      });

      // At least 2 new sessions added
      expect(result.current.sessions.length).toBeGreaterThanOrEqual(before + 2);
    });

    // Edge: empty chiefComplaint
    test('accepts empty chiefComplaint string (validation is frontend responsibility)', async () => {
      const { result } = renderSession();
      let created: any;

      await act(async () => {
        created = await result.current.createSession('', 'ROUTINE', 'pat-002');
      });

      expect(created).toBeDefined();
      expect(created.status).toBe('CREATED');
    });
  });

  // ── uploadReport ───────────────────────────────────────────
  describe('uploadReport', () => {
    test('adds report to reports state', async () => {
      const { result } = renderSession();
      const before = result.current.reports.length;

      await act(async () => {
        await result.current.uploadReport('sess-001', 'test.pdf', 'pdf', 100, 'BLOOD_TEST', 'pat-001');
      });

      expect(result.current.reports.length).toBe(before + 1);
    });

    test('appends report id to session.reportIds', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.uploadReport('sess-001', 'ecg.pdf', 'pdf', 200, 'ECG', 'pat-001');
      });

      const session = result.current.getSession('sess-001');
      const reported = result.current.getSessionReports('sess-001');
      expect(session?.reportIds.length).toBe(reported.length);
    });

    test('stores correct uploadedBy', async () => {
      const { result } = renderSession();
      let newReport: any;

      await act(async () => {
        newReport = await result.current.uploadReport('sess-001', 'r.pdf', 'pdf', 50, 'OTHER', 'pat-unique');
      });

      expect(newReport.uploadedBy).toBe('pat-unique');
    });

    test('does not affect other sessions reportIds', async () => {
      const { result } = renderSession();
      const sess002Before = result.current.getSession('sess-002')!.reportIds.length;

      await act(async () => {
        await result.current.uploadReport('sess-001', 'x.jpg', 'jpg', 300, 'IMAGING', 'pat-001');
      });

      expect(result.current.getSession('sess-002')!.reportIds.length).toBe(sess002Before);
    });

    test('supports all valid fileType values', async () => {
      const { result } = renderSession();
      const types: Array<'pdf' | 'jpg' | 'png' | 'dicom'> = ['pdf', 'jpg', 'png', 'dicom'];

      for (const ft of types) {
        let rep: any;
        await act(async () => { rep = await result.current.uploadReport('sess-001', `file.${ft}`, ft, 10, 'OTHER', 'p'); });
        expect(rep.fileType).toBe(ft);
      }
    });
  });

  // ── deleteReport ───────────────────────────────────────────
  describe('deleteReport', () => {
    test('removes report from reports state', async () => {
      const { result } = renderSession();
      // Upload then delete
      let rep: any;
      await act(async () => { rep = await result.current.uploadReport('sess-001', 'd.pdf', 'pdf', 10, 'OTHER', 'pat-001'); });
      const before = result.current.reports.length;

      await act(async () => { await result.current.deleteReport(rep.id); });

      expect(result.current.reports.length).toBe(before - 1);
      expect(result.current.reports.find((r) => r.id === rep.id)).toBeUndefined();
    });

    test('removes report id from session.reportIds', async () => {
      const { result } = renderSession();
      let rep: any;
      await act(async () => { rep = await result.current.uploadReport('sess-001', 'del.pdf', 'pdf', 10, 'OTHER', 'pat-001'); });

      await act(async () => { await result.current.deleteReport(rep.id); });

      const session = result.current.getSession('sess-001')!;
      expect(session.reportIds).not.toContain(rep.id);
    });

    test('silently ignores unknown reportId (no throw)', async () => {
      const { result } = renderSession();
      await expect(
        act(async () => { await result.current.deleteReport('ghost-rep-999'); })
      ).resolves.not.toThrow();
    });

    test('does not corrupt other reports on delete', async () => {
      const { result } = renderSession();
      const existing = result.current.reports[0].id;
      let rep: any;
      await act(async () => { rep = await result.current.uploadReport('sess-001', 'z.pdf', 'pdf', 10, 'OTHER', 'p'); });
      await act(async () => { await result.current.deleteReport(rep.id); });

      expect(result.current.reports.find((r) => r.id === existing)).toBeDefined();
    });
  });

  // ── sendPatientAiMessage ────────────────────────────────────
  describe('sendPatientAiMessage', () => {
    jest.setTimeout(10000);

    test('immediately adds user message to patientChats', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.sendPatientAiMessage('sess-001', 'What does SpO2 mean?');
      });

      const msgs = result.current.patientChats['sess-001'];
      const userMsgs = msgs.filter((m) => m.role === 'user');
      expect(userMsgs.some((m) => m.content === 'What does SpO2 mean?')).toBe(true);
    });

    test('appends an AI assistant reply after the user message', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.sendPatientAiMessage('sess-001', 'Is Aspirin safe?');
      });

      const msgs = result.current.patientChats['sess-001'];
      const aiMsgs = msgs.filter((m) => m.role === 'assistant');
      expect(aiMsgs.length).toBeGreaterThan(0);
    });

    test('messages have mode="patient"', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.sendPatientAiMessage('sess-001', 'Test message');
      });

      const msgs = result.current.patientChats['sess-001'] ?? [];
      msgs.forEach((m) => expect(m.mode).toBe('patient'));
    });

    test('creates a new chat thread for a session with no prior messages', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.sendPatientAiMessage('sess-004', 'Hello AI');
      });

      expect(result.current.patientChats['sess-004']).toBeDefined();
      expect(result.current.patientChats['sess-004'].length).toBeGreaterThan(0);
    });

    test('each message has a unique id', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.sendPatientAiMessage('sess-001', 'First');
        await result.current.sendPatientAiMessage('sess-001', 'Second');
      });

      const ids = result.current.patientChats['sess-001'].map((m) => m.id);
      const unique = new Set(ids);
      expect(unique.size).toBe(ids.length);
    });
  });
});

// ── DOCTOR ACTIONS ────────────────────────────────────────────────────────────
describe('Doctor actions', () => {
  const MEDICINE = {
    name: 'Paracetamol',
    dosage: '500 mg',
    frequency: 'Twice daily',
    duration: '5 days',
    route: 'Oral',
  };

  // ── createPrescription ─────────────────────────────────────
  describe('createPrescription', () => {
    test('adds prescription to state', async () => {
      const { result } = renderSession();
      const before = result.current.prescriptions.length;

      await act(async () => {
        await result.current.createPrescription('sess-001', [MEDICINE], 'doc-001', 'Dr. Smith');
      });

      expect(result.current.prescriptions.length).toBe(before + 1);
    });

    test('appends prescription id to session.prescriptionIds', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.createPrescription('sess-001', [MEDICINE], 'doc-001', 'Dr. Smith');
      });

      const rxs = result.current.getSessionPrescriptions('sess-001');
      const session = result.current.getSession('sess-001')!;
      expect(session.prescriptionIds.length).toBe(rxs.length);
    });

    test('transitions session status to PRESCRIPTION_ISSUED', async () => {
      const { result } = renderSession();
      // Create a fresh session first (status = CREATED)
      let session: any;
      await act(async () => { session = await result.current.createSession('Back pain', 'ROUTINE', 'pat-test'); });

      await act(async () => {
        await result.current.createPrescription(session.id, [MEDICINE], 'doc-001', 'Dr. Smith');
      });

      expect(result.current.getSession(session.id)!.status).toBe('PRESCRIPTION_ISSUED');
    });

    test('stores doctorId and doctorName on prescription', async () => {
      const { result } = renderSession();
      let rx: any;

      await act(async () => {
        rx = await result.current.createPrescription('sess-001', [MEDICINE], 'doc-99', 'Dr. House');
      });

      expect(rx.doctorId).toBe('doc-99');
      expect(rx.doctorName).toBe('Dr. House');
    });

    test('assigns unique ids to each medicine', async () => {
      const { result } = renderSession();
      let rx: any;
      const meds = [MEDICINE, { ...MEDICINE, name: 'Ibuprofen', dosage: '400 mg' }];

      await act(async () => {
        rx = await result.current.createPrescription('sess-001', meds, 'doc-001', 'Dr. X');
      });

      const medIds = rx.medicines.map((m: any) => m.id);
      const unique = new Set(medIds);
      expect(unique.size).toBe(meds.length);
    });

    test('accepts optional notes and followUpDate', async () => {
      const { result } = renderSession();
      let rx: any;

      await act(async () => {
        rx = await result.current.createPrescription(
          'sess-001', [MEDICINE], 'doc-001', 'Dr. X',
          'Take after meals', '2026-04-01'
        );
      });

      expect(rx.notes).toBe('Take after meals');
      expect(rx.followUpDate).toBe('2026-04-01');
    });

    test('edge: prescribes zero medicines (empty array) without crashing', async () => {
      const { result } = renderSession();

      await expect(
        act(async () => {
          await result.current.createPrescription('sess-001', [], 'doc-001', 'Dr. X');
        })
      ).resolves.not.toThrow();
    });
  });

  // ── orderLab ───────────────────────────────────────────────
  describe('orderLab', () => {
    test('adds lab order to labOrders state', async () => {
      const { result } = renderSession();
      const before = result.current.labOrders.length;

      await act(async () => {
        await result.current.orderLab('sess-001', 'CBC', 'ROUTINE');
      });

      expect(result.current.labOrders.length).toBe(before + 1);
    });

    test('new lab order has status ORDERED and isReviewed false', async () => {
      const { result } = renderSession();
      let lab: any;

      await act(async () => {
        lab = await result.current.orderLab('sess-001', 'LFT', 'URGENT');
      });

      expect(lab.status).toBe('ORDERED');
      expect(lab.isReviewed).toBe(false);
    });

    test('appends lab id to session.labOrderIds', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.orderLab('sess-001', 'Troponin', 'STAT');
      });

      const labs = result.current.getSessionLabOrders('sess-001');
      expect(result.current.getSession('sess-001')!.labOrderIds.length).toBe(labs.length);
    });

    test('supports all priority values: ROUTINE, URGENT, STAT', async () => {
      const { result } = renderSession();
      const priorities: Array<'ROUTINE' | 'URGENT' | 'STAT'> = ['ROUTINE', 'URGENT', 'STAT'];

      for (const p of priorities) {
        let lab: any;
        await act(async () => { lab = await result.current.orderLab('sess-001', 'Test', p); });
        expect(lab.priority).toBe(p);
      }
    });
  });

  // ── recordVitals ───────────────────────────────────────────
  describe('recordVitals', () => {
    const VITAL_DATA = { temp: 37.2, pulse: 72, bpSystolic: 120, bpDiastolic: 80, spo2: 98 };

    test('adds vital to vitals state', async () => {
      const { result } = renderSession();
      const before = result.current.vitals.length;

      await act(async () => {
        await result.current.recordVitals('sess-001', VITAL_DATA);
      });

      expect(result.current.vitals.length).toBe(before + 1);
    });

    test('appends vital id to session.vitalIds', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.recordVitals('sess-001', VITAL_DATA);
      });

      const sessionVitals = result.current.getSessionVitals('sess-001');
      expect(result.current.getSession('sess-001')!.vitalIds.length).toBe(sessionVitals.length);
    });

    test('generates a unique id and stores correct sessionId', async () => {
      const { result } = renderSession();
      let v: any;

      await act(async () => {
        v = await result.current.recordVitals('sess-001', VITAL_DATA);
      });

      expect(v.id).toBeTruthy();
      expect(v.sessionId).toBe('sess-001');
    });

    test('stores only the provided vital fields', async () => {
      const { result } = renderSession();
      let v: any;
      const partial = { pulse: 90 };

      await act(async () => {
        v = await result.current.recordVitals('sess-001', partial);
      });

      expect(v.pulse).toBe(90);
      expect(v.temp).toBeUndefined();
    });

    test('recordedAt is an ISO timestamp', async () => {
      const { result } = renderSession();
      let v: any;

      await act(async () => {
        v = await result.current.recordVitals('sess-001', VITAL_DATA);
      });

      expect(() => new Date(v.recordedAt)).not.toThrow();
      expect(new Date(v.recordedAt).toISOString()).toBe(v.recordedAt);
    });

    // Domain: SpO2 boundary check
    test('domain: accepts SpO2 of 100 (max normal)', async () => {
      const { result } = renderSession();
      let v: any;

      await act(async () => {
        v = await result.current.recordVitals('sess-001', { spo2: 100 });
      });

      expect(v.spo2).toBe(100);
    });
  });

  // ── updateSessionStatus ────────────────────────────────────
  describe('updateSessionStatus', () => {
    test('transitions from CREATED → ACTIVE', async () => {
      const { result } = renderSession();
      let session: any;
      await act(async () => { session = await result.current.createSession('Test', 'ROUTINE', 'pat-x'); });

      await act(async () => { await result.current.updateSessionStatus(session.id, 'ACTIVE'); });

      expect(result.current.getSession(session.id)!.status).toBe('ACTIVE');
    });

    test('transitions from ACTIVE → AWAITING_DOCTOR', async () => {
      const { result } = renderSession();
      await act(async () => { await result.current.updateSessionStatus('sess-001', 'AWAITING_DOCTOR'); });
      expect(result.current.getSession('sess-001')!.status).toBe('AWAITING_DOCTOR');
    });

    test('transitions to CLOSED (terminal state)', async () => {
      const { result } = renderSession();
      await act(async () => { await result.current.updateSessionStatus('sess-001', 'CLOSED'); });
      expect(result.current.getSession('sess-001')!.status).toBe('CLOSED');
    });

    test('does not mutate other sessions when one is updated', async () => {
      const { result } = renderSession();
      const sess002StatusBefore = result.current.getSession('sess-002')!.status;

      await act(async () => { await result.current.updateSessionStatus('sess-001', 'CLOSED'); });

      expect(result.current.getSession('sess-002')!.status).toBe(sess002StatusBefore);
    });

    test('silently ignores unknown sessionId', async () => {
      const { result } = renderSession();
      await expect(
        act(async () => { await result.current.updateSessionStatus('ghost-id', 'CLOSED'); })
      ).resolves.not.toThrow();
    });
  });

  // ── sendDoctorAiMessage ────────────────────────────────────
  describe('sendDoctorAiMessage', () => {
    jest.setTimeout(12000);

    test('adds user message to doctorChats', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.sendDoctorAiMessage('sess-001', 'Differential for chest pain?');
      });

      const msgs = result.current.doctorChats['sess-001'] ?? [];
      expect(msgs.some((m) => m.role === 'user' && m.content === 'Differential for chest pain?')).toBe(true);
    });

    test('appends assistant reply after user message', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.sendDoctorAiMessage('sess-001', 'Next investigation?');
      });

      const msgs = result.current.doctorChats['sess-001'] ?? [];
      expect(msgs.some((m) => m.role === 'assistant')).toBe(true);
    });

    test('messages have mode="doctor"', async () => {
      const { result } = renderSession();

      await act(async () => {
        await result.current.sendDoctorAiMessage('sess-001', 'Drug interaction query');
      });

      const msgs = result.current.doctorChats['sess-001'] ?? [];
      msgs.forEach((m) => expect(m.mode).toBe('doctor'));
    });
  });

  // ── markLabReviewed ────────────────────────────────────────
  describe('markLabReviewed', () => {
    test('sets isReviewed = true on existing lab order', async () => {
      const { result } = renderSession();
      let lab: any;
      await act(async () => { lab = await result.current.orderLab('sess-001', 'CBC', 'ROUTINE'); });
      expect(lab.isReviewed).toBe(false);

      await act(async () => { await result.current.markLabReviewed(lab.id); });

      const updated = result.current.labOrders.find((l) => l.id === lab.id);
      expect(updated?.isReviewed).toBe(true);
    });

    test('does not affect other lab orders', async () => {
      const { result } = renderSession();
      let labA: any, labB: any;
      await act(async () => { labA = await result.current.orderLab('sess-001', 'LFT', 'ROUTINE'); });
      // Small gap ensures distinct Date.now()-based IDs (mock implementation)
      await act(async () => { await new Promise((r) => setTimeout(r, 2)); });
      await act(async () => { labB = await result.current.orderLab('sess-001', 'RFT', 'ROUTINE'); });

      // Guard against ID collision in fast environments
      expect(labA.id).not.toBe(labB.id);

      await act(async () => { await result.current.markLabReviewed(labA.id); });

      expect(result.current.labOrders.find((l: any) => l.id === labB.id)?.isReviewed).toBe(false);
    });

    test('is idempotent — marking twice does not flip back', async () => {
      const { result } = renderSession();
      let lab: any;
      await act(async () => { lab = await result.current.orderLab('sess-001', 'HbA1c', 'ROUTINE'); });

      await act(async () => { await result.current.markLabReviewed(lab.id); });
      await act(async () => { await result.current.markLabReviewed(lab.id); });

      expect(result.current.labOrders.find((l) => l.id === lab.id)?.isReviewed).toBe(true);
    });

    test('silently ignores unknown labOrderId', async () => {
      const { result } = renderSession();
      await expect(
        act(async () => { await result.current.markLabReviewed('ghost-lab'); })
      ).resolves.not.toThrow();
    });
  });
});

// ── REFERENTIAL INTEGRITY ─────────────────────────────────────────────────────
describe('Referential integrity', () => {
  test('all session.reportIds resolve to a real report', () => {
    const { result } = renderSession();
    result.current.sessions.forEach((session) => {
      session.reportIds.forEach((rid) => {
        expect(result.current.reports.find((r) => r.id === rid)).toBeDefined();
      });
    });
  });

  test('all session.prescriptionIds resolve to a real prescription', () => {
    const { result } = renderSession();
    result.current.sessions.forEach((session) => {
      session.prescriptionIds.forEach((pid) => {
        expect(result.current.prescriptions.find((p) => p.id === pid)).toBeDefined();
      });
    });
  });

  test('all session.labOrderIds resolve to a real lab order', () => {
    const { result } = renderSession();
    result.current.sessions.forEach((session) => {
      session.labOrderIds.forEach((lid) => {
        expect(result.current.labOrders.find((l) => l.id === lid)).toBeDefined();
      });
    });
  });

  test('all session.vitalIds resolve to a real vital record', () => {
    const { result } = renderSession();
    result.current.sessions.forEach((session) => {
      session.vitalIds.forEach((vid) => {
        expect(result.current.vitals.find((v) => v.id === vid)).toBeDefined();
      });
    });
  });

  test('all reports have a sessionId matching an existing session', () => {
    const { result } = renderSession();
    const sessionIds = new Set(result.current.sessions.map((s) => s.id));
    result.current.reports.forEach((r) => {
      expect(sessionIds.has(r.sessionId)).toBe(true);
    });
  });
});

// ── STATE ISOLATION ───────────────────────────────────────────────────────────
describe('State isolation between hook instances', () => {
  test('mutations in one render do not bleed into a fresh one', async () => {
    const hookA = renderSession();
    await act(async () => {
      await hookA.result.current.createSession('Isolated complaint', 'ROUTINE', 'pat-iso');
    });

    const hookB = renderSession(); // fresh mount — gets MOCK_SESSIONS
    const countA = hookA.result.current.sessions.length;
    const countB = hookB.result.current.sessions.length;

    // B should be the original mock length, A has one extra
    expect(countA).toBeGreaterThan(countB);
  });
});

// ── useSession hook guard ─────────────────────────────────────────────────────
describe('useSession', () => {
  test('throws if used outside SessionProvider', () => {
    // Suppress the expected console.error from React
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => renderHook(() => useSession())).toThrow();
    spy.mockRestore();
  });
});
