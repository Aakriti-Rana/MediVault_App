import { useState, useEffect, useCallback } from 'react';
import { Alert } from 'react-native';
import { doctorApi } from '@/api/doctorApi';
import {
  PatientSessionHeader,
  Prescription,
  LabOrder,
  VitalRecord,
  ChatMessage,
  NewPrescriptionData,
  OrderLabsData,
  RecordVitalsData,
} from '@/types/doctor';

export interface UsePatientSessionReturn {
  // Header
  header: PatientSessionHeader | null;
  headerLoading: boolean;
  headerError: string | null;

  // Prescriptions
  prescriptions: Prescription[];
  prescriptionsLoading: boolean;
  prescriptionsError: string | null;
  fetchPrescriptions: () => Promise<void>;
  addPrescription: (data: NewPrescriptionData) => Promise<void>;

  // Labs
  labs: LabOrder[];
  labsLoading: boolean;
  labsError: string | null;
  fetchLabs: () => Promise<void>;
  orderLabs: (data: OrderLabsData) => Promise<void>;
  markLabReviewed: (labId: string) => Promise<void>;

  // Vitals
  vitals: VitalRecord[];
  vitalsLoading: boolean;
  vitalsError: string | null;
  fetchVitals: () => Promise<void>;
  recordVitals: (data: RecordVitalsData) => Promise<void>;

  // Chat
  messages: ChatMessage[];
  messagesLoading: boolean;
  messagesError: string | null;
  sendMessage: (message: string) => Promise<void>;

  // General
  refetch: () => Promise<void>;
}

export function usePatientSession(patientId: string): UsePatientSessionReturn {
  // Header state
  const [header, setHeader] = useState<PatientSessionHeader | null>(null);
  const [headerLoading, setHeaderLoading] = useState(true);
  const [headerError, setHeaderError] = useState<string | null>(null);

  // Prescriptions state
  const [prescriptions, setPrescriptions] = useState<Prescription[]>([]);
  const [prescriptionsLoading, setPrescriptionsLoading] = useState(false);
  const [prescriptionsError, setPrescriptionsError] = useState<string | null>(null);
  const [prescriptionsFetched, setPrescriptionsFetched] = useState(false);

  // Labs state
  const [labs, setLabs] = useState<LabOrder[]>([]);
  const [labsLoading, setLabsLoading] = useState(false);
  const [labsError, setLabsError] = useState<string | null>(null);
  const [labsFetched, setLabsFetched] = useState(false);

  // Vitals state
  const [vitals, setVitals] = useState<VitalRecord[]>([]);
  const [vitalsLoading, setVitalsLoading] = useState(false);
  const [vitalsError, setVitalsError] = useState<string | null>(null);
  const [vitalsFetched, setVitalsFetched] = useState(false);

  // Chat state
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);

  // Fetch header on mount
  useEffect(() => {
    fetchHeader();
  }, [patientId]);

  const fetchHeader = async () => {
    setHeaderLoading(true);
    setHeaderError(null);
    try {
      const data = await doctorApi.getPatientHeader(patientId);
      setHeader(data);
      
      // Initialize chat with welcome message
      const welcomeMessage: ChatMessage = {
        id: 'welcome',
        role: 'assistant',
        content: `Hello Dr.! I'm your AI assistant. I can help you with clinical insights for ${data.name}. Ask me about drug interactions, differential diagnoses, treatment guidelines, or anything else.`,
        timestamp: new Date().toISOString(),
      };
      setMessages([welcomeMessage]);
    } catch (error: any) {
      setHeaderError(error.message);
    } finally {
      setHeaderLoading(false);
    }
  };

  // Fetch prescriptions (lazy)
  const fetchPrescriptions = useCallback(async () => {
    if (prescriptionsFetched) return;
    
    setPrescriptionsLoading(true);
    setPrescriptionsError(null);
    try {
      const data = await doctorApi.getPrescriptions(patientId);
      setPrescriptions(data);
      setPrescriptionsFetched(true);
    } catch (error: any) {
      setPrescriptionsError(error.message);
    } finally {
      setPrescriptionsLoading(false);
    }
  }, [patientId, prescriptionsFetched]);

  // Add prescription
  const addPrescription = useCallback(async (data: NewPrescriptionData) => {
    try {
      const newPrescription = await doctorApi.addPrescription(patientId, data);
      setPrescriptions(prev => [newPrescription, ...prev]);
    } catch (error: any) {
      Alert.alert('Error', error.message);
      throw error;
    }
  }, [patientId]);

  // Fetch labs (lazy)
  const fetchLabs = useCallback(async () => {
    if (labsFetched) return;
    
    setLabsLoading(true);
    setLabsError(null);
    try {
      const data = await doctorApi.getLabs(patientId);
      setLabs(data);
      setLabsFetched(true);
    } catch (error: any) {
      setLabsError(error.message);
    } finally {
      setLabsLoading(false);
    }
  }, [patientId, labsFetched]);

  // Order labs
  const orderLabs = useCallback(async (data: OrderLabsData) => {
    try {
      const newLabs = await doctorApi.orderLabs(patientId, data);
      setLabs(prev => [...newLabs, ...prev]);
    } catch (error: any) {
      Alert.alert('Error', error.message);
      throw error;
    }
  }, [patientId]);

  // Mark lab reviewed (optimistic)
  const markLabReviewed = useCallback(async (labId: string) => {
    // Optimistic update
    const prevLabs = [...labs];
    setLabs(prev => prev.map(lab => 
      lab.id === labId ? { ...lab, isReviewed: true } : lab
    ));

    try {
      await doctorApi.markLabReviewed(patientId, labId);
    } catch (error: any) {
      // Revert on error
      setLabs(prevLabs);
      Alert.alert('Error', error.message);
    }
  }, [patientId, labs]);

  // Fetch vitals (lazy)
  const fetchVitals = useCallback(async () => {
    if (vitalsFetched) return;
    
    setVitalsLoading(true);
    setVitalsError(null);
    try {
      const data = await doctorApi.getVitals(patientId);
      setVitals(data);
      setVitalsFetched(true);
    } catch (error: any) {
      setVitalsError(error.message);
    } finally {
      setVitalsLoading(false);
    }
  }, [patientId, vitalsFetched]);

  // Record vitals
  const recordVitals = useCallback(async (data: RecordVitalsData) => {
    try {
      const newVital = await doctorApi.recordVitals(patientId, data);
      setVitals(prev => [newVital, ...prev]);
    } catch (error: any) {
      Alert.alert('Error', error.message);
      throw error;
    }
  }, [patientId]);

  // Send AI message
  const sendMessage = useCallback(async (message: string) => {
    if (!message.trim()) return;

    // Add user message
    const userMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      role: 'doctor',
      content: message,
      timestamp: new Date().toISOString(),
    };
    setMessages(prev => [...prev, userMessage]);

    // Show loading
    setMessagesLoading(true);
    setMessagesError(null);

    try {
      const response = await doctorApi.sendAIMessage(patientId, message);
      
      // Add AI response
      const aiMessage: ChatMessage = {
        id: `ai-${Date.now()}`,
        role: 'assistant',
        content: response.reply,
        timestamp: new Date().toISOString(),
      };
      setMessages(prev => [...prev, aiMessage]);
    } catch (error: any) {
      setMessagesError(error.message);
      Alert.alert('Error', error.message);
    } finally {
      setMessagesLoading(false);
    }
  }, [patientId]);

  // Refetch all loaded data
  const refetch = useCallback(async () => {
    await fetchHeader();
    if (prescriptionsFetched) {
      setPrescriptionsFetched(false);
      await fetchPrescriptions();
    }
    if (labsFetched) {
      setLabsFetched(false);
      await fetchLabs();
    }
    if (vitalsFetched) {
      setVitalsFetched(false);
      await fetchVitals();
    }
  }, [prescriptionsFetched, labsFetched, vitalsFetched]);

  return {
    header,
    headerLoading,
    headerError,
    prescriptions,
    prescriptionsLoading,
    prescriptionsError,
    fetchPrescriptions,
    addPrescription,
    labs,
    labsLoading,
    labsError,
    fetchLabs,
    orderLabs,
    markLabReviewed,
    vitals,
    vitalsLoading,
    vitalsError,
    fetchVitals,
    recordVitals,
    messages,
    messagesLoading,
    messagesError,
    sendMessage,
    refetch,
  };
}
