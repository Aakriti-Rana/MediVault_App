import apiClient from './apiClient';
import {
  SessionDetail,
  Prescription,
  Medicine,
  LabOrder,
  LabResult,
  UploadedReport,
  ChatResponse
} from '@/types/session';

/** Unwrap the backend envelope `{ success, data }` */
function unwrap<T>(res: any): T {
  const body = res.data;
  return body?.data !== undefined ? body.data : body;
}

function extractError(error: any, fallback: string): never {
  const msg = error?.response?.data?.message ?? error?.message ?? fallback;
  throw new Error(msg);
}

// ── Mappers: backend → frontend ──

/** Map backend encounter → frontend SessionDetail */
function mapEncounterToSessionDetail(enc: any): SessionDetail {
  const doc = enc.primary_doctor_id ?? {};
  const dept = enc.department_id ?? {};
  const docName = doc.name ?? 'Doctor';
  const initials = docName
    .split(' ')
    .filter(Boolean)
    .map((w: string) => w[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return {
    id: enc._id,
    doctorName: docName,
    doctorInitials: initials,
    specialty: typeof dept === 'object' ? dept.name ?? '' : '',
    status: enc.status ?? 'ACTIVE',
    chiefComplaint: enc.reason_for_visit ?? enc.notes ?? '',
  };
}

/** Map backend prescription + items → frontend Prescription */
function mapPrescription(rx: any): Prescription {
  const doc = rx.doctor_id ?? rx.encounter_id?.primary_doctor_id ?? {};
  const medicines: Medicine[] = Array.isArray(rx.items)
    ? rx.items.map((item: any) => ({
        id: item._id ?? item.drug_id?._id ?? '',
        name: item.drug_id?.name ?? item.medicine_name ?? '',
        dosage: item.dose ?? '',
        frequency: item.frequency ?? '',
        duration: item.duration ?? '',
        route: item.route ?? 'Oral',
        instructions: item.instructions,
      }))
    : [];

  return {
    id: rx._id,
    sessionId: rx.encounter_id?._id ?? rx.encounter_id ?? '',
    issuedAt: rx.date ?? rx.createdAt ?? '',
    date: rx.date ?? rx.createdAt ?? '',
    doctorName: doc.name ?? '',
    doctorId: doc._id ?? '',
    medicines,
    notes: rx.notes,
  };
}

/** Map backend lab order → frontend LabOrder(s) — one per test */
function mapLabOrders(order: any): LabOrder[] {
  const tests: any[] = Array.isArray(order.tests) ? order.tests : [];
  if (tests.length === 0) {
    // No tests in order — show order itself
    return [
      {
        id: order._id,
        sessionId: order.encounter_id?._id ?? order.encounter_id ?? '',
        testName: 'Lab Order',
        orderedAt: order.createdAt ?? '',
        orderedDate: order.createdAt ?? '',
        priority: 'ROUTINE' as const,
        status: order.status ?? 'ORDERED',
        isReviewed: false,
      },
    ];
  }
  return tests.map((t: any, i: number) => {
    const testInfo = t.test_id ?? t;
    return {
      id: `${order._id}-${i}`,
      sessionId: order.encounter_id?._id ?? order.encounter_id ?? '',
      testName: testInfo.name ?? testInfo.test_name ?? 'Lab Test',
      orderedAt: order.createdAt ?? '',
      orderedDate: order.createdAt ?? '',
      priority: 'ROUTINE' as const,
      status: t.status ?? order.status ?? 'ORDERED',
      isReviewed: false,
    };
  });
}

/** Map backend lab results onto the corresponding LabOrder */
function attachResultsToOrders(
  orders: LabOrder[],
  results: any[],
): LabOrder[] {
  if (!results.length) return orders;
  // results is an array; we attach the first matching result to each order
  const resultMap = new Map<string, any>();
  for (const r of results) {
    const orderId = r.lab_order_id?._id ?? r.lab_order_id ?? '';
    if (!resultMap.has(orderId)) resultMap.set(orderId, r);
  }
  return orders.map((o) => {
    const baseId = o.id.split('-')[0]; // strip test index
    const r = resultMap.get(baseId);
    if (!r) return o;
    const abnormal = r.abnormal_flag ?? 'NORMAL';
    const result: LabResult = {
      value: r.result_value ?? '',
      unit: r.unit ?? '',
      referenceRange: r.reference_range ?? '',
      interpretation:
        abnormal === 'CRITICAL'
          ? 'CRITICAL'
          : abnormal === 'HIGH' || abnormal === 'LOW'
          ? 'ABNORMAL'
          : 'NORMAL',
    };
    return { ...o, result, status: 'COMPLETED' as const };
  });
}

// ─────────────────────────────────────────────────────────────
export const sessionApi = {
  /**
   * GET /encounters/:id → SessionDetail
   */
  getSessionDetail: async (sessionId: string): Promise<SessionDetail> => {
    try {
      const res = await apiClient.get(`/encounters/${sessionId}`);
      return mapEncounterToSessionDetail(unwrap(res));
    } catch (error: any) {
      extractError(error, 'Failed to load session details.');
    }
  },

  /**
   * GET /prescriptions/encounter/:encounterId → Prescription[]
   */
  getPrescriptions: async (sessionId: string): Promise<Prescription[]> => {
    try {
      const res = await apiClient.get(`/prescriptions/encounter/${sessionId}`);
      const data: any[] = unwrap(res);
      return Array.isArray(data) ? data.map(mapPrescription) : [];
    } catch (error: any) {
      // 404 = no prescriptions yet
      if (error?.response?.status === 404) return [];
      extractError(error, 'Failed to load prescriptions.');
    }
  },

  /**
   * GET /lab/orders/patient/:patientId → LabOrder[]
   * We also fetch results for each order that is COMPLETED.
   */
  getLabOrders: async (sessionId: string, patientId?: string): Promise<LabOrder[]> => {
    try {
      // If we have a patientId, use that; otherwise fall back to encounter-based listing
      const url = patientId
        ? `/lab/orders/patient/${patientId}`
        : `/lab/orders/patient/${sessionId}`;
      const res = await apiClient.get(url);
      const rawOrders: any[] = unwrap(res);
      if (!Array.isArray(rawOrders)) return [];

      // Filter orders for this encounter if we had a patientId
      const filtered = patientId
        ? rawOrders.filter(
            (o) => (o.encounter_id?._id ?? o.encounter_id) === sessionId,
          )
        : rawOrders;

      // Flatten to individual test rows
      let labOrders = filtered.flatMap(mapLabOrders);

      // Fetch results for completed orders
      const completedOrderIds = [
        ...new Set(
          filtered
            .filter((o) => o.status === 'COMPLETED')
            .map((o) => o._id),
        ),
      ];
      if (completedOrderIds.length) {
        const resultsArr = await Promise.all(
          completedOrderIds.map(async (id) => {
            try {
              const r = await apiClient.get(`/lab/results/${id}`);
              return unwrap<any[]>(r);
            } catch {
              return [];
            }
          }),
        );
        const allResults = resultsArr.flat();
        labOrders = attachResultsToOrders(labOrders, allResults);
      }

      return labOrders;
    } catch (error: any) {
      if (error?.response?.status === 404) return [];
      extractError(error, 'Failed to load lab orders.');
    }
  },

  /**
   * Reports — the backend doesn't have a per-encounter report upload endpoint.
   * Return empty for now; in the future this could use a file-upload service.
   */
  getReports: async (_sessionId: string): Promise<UploadedReport[]> => {
    return [];
  },

  uploadReport: async (_sessionId: string, _file: any): Promise<UploadedReport> => {
    // Not yet supported by backend
    throw new Error('Report upload is not yet available.');
  },

  deleteReport: async (_sessionId: string, _reportId: string): Promise<void> => {
    throw new Error('Report deletion is not yet available.');
  },

  /**
   * AI Chat — excluded from backend integration scope.
   * Returns a mock response.
   */
  sendChatMessage: async (_sessionId: string, message: string): Promise<ChatResponse> => {
    return {
      reply: `AI chat is not yet connected. Your message: "${message}"`,
    };
  },
};
