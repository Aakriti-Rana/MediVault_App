import { useState, useEffect, useCallback } from 'react';
import {
  SessionDetail,
  Prescription,
  LabOrder,
  UploadedReport,
} from '@/types/session';
import { sessionApi } from '@/api/sessionApi';

interface UseSessionDataReturn {
  sessionDetail: SessionDetail | null;
  prescriptions: Prescription[];
  labOrders: LabOrder[];
  reports: UploadedReport[];
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  uploadReport: (file: any) => Promise<void>;
  deleteReport: (reportId: string) => Promise<void>;
}

export const useSessionData = (sessionId: string): UseSessionDataReturn => {
  const [sessionDetail, setSessionDetail] = useState<SessionDetail | null>(null);
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [labOrders, setLabOrders] = useState<LabOrder[]>([]);
  const [reports, setReports] = useState<UploadedReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!sessionId) return;

    try {
      setLoading(true);
      setError(null);

      // Fetch all data in parallel
      const [detailData, rxData, labData, reportsData] = await Promise.all([
        sessionApi.getSessionDetail(sessionId),
        sessionApi.getPrescriptions(sessionId),
        sessionApi.getLabOrders(sessionId),
        sessionApi.getReports(sessionId),
      ]);

      setSessionDetail(detailData);
      setPrescriptions(rxData);
      setLabOrders(labData);
      setReports(reportsData);
    } catch (err: any) {
      setError(err.message || 'Failed to load session data');
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const uploadReport = useCallback(
    async (file: any) => {
      try {
        const newReport = await sessionApi.uploadReport(sessionId, file);
        setReports((prev) => [newReport, ...prev]);
      } catch (err: any) {
        throw new Error(err.message || 'Failed to upload report');
      }
    },
    [sessionId]
  );

  const deleteReport = useCallback(
    async (reportId: string) => {
      try {
        await sessionApi.deleteReport(sessionId, reportId);
        setReports((prev) => prev.filter((r) => r.id !== reportId));
      } catch (err: any) {
        throw new Error(err.message || 'Failed to delete report');
      }
    },
    [sessionId]
  );

  return {
    sessionDetail,
    prescriptions,
    labOrders,
    reports,
    loading,
    error,
    refetch: fetchData,
    uploadReport,
    deleteReport,
  };
};
