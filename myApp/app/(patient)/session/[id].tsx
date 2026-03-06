/**
 * Patient — Session Detail Screen
 * Scoped to a single DiagnosisSession (sessionId from route params).
 * All data (reports, prescriptions, labs, AI chat) is fetched via
 * SessionContext — replace context calls with API calls when backend is ready.
 */
import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Alert,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import { useSession } from '@/context/SessionContext';
import { useAuth } from '@/context/AuthContext';
import { LoadingScreen } from '@/components/ui/StateScreens';
import {
  SESSION_STATUS_CONFIG,
  MedicalReport,
  Prescription,
  LabOrder,
  VitalRecord,
  AIChatMessage,
} from '@/types/session';
import { ragbotApi, ConversationTurn } from '@/api/ragbotApi';

// ── Palette ─────────────────────────────────────────────────
const C = {
  bg:          '#F8FAFC',
  surface:     '#FFFFFF',
  primary:     '#1B4F8A',
  primarySoft: '#EFF6FF',
  info:        '#0369A1',   // light blue — awaiting/info states
  infoSoft:    '#E0F2FE',
  text:        '#0F172A',
  sub:         '#475569',
  muted:       '#94A3B8',
  border:      '#E2E8F0',
  divider:     '#F1F5F9',
  red:         '#B91C1C',
  redSoft:     '#FEF2F2',
  green:       '#15803D',   // success / issued / completed
  greenSoft:   '#DCFCE7',
};

type TabKey = 'reports' | 'vitals' | 'ai' | 'rx' | 'lab';

const TABS: { key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'reports', label: 'Reports',  icon: 'document-text-outline' },
  { key: 'vitals',  label: 'Vitals',   icon: 'pulse-outline' },
  { key: 'ai',      label: 'AI Chat',  icon: 'chatbubbles-outline' },
  { key: 'rx',      label: 'Rx',       icon: 'medical-outline' },
  { key: 'lab',     label: 'Lab',      icon: 'flask-outline' },
];

// ── Reports Tab ──────────────────────────────────────────────
function ReportsTab({
  sessionId,
  reports,
  onUpload,
  onDelete,
}: {
  sessionId: string;
  reports: MedicalReport[];
  onUpload: () => void;
  onDelete: (id: string) => void;
}) {
  const FILE_ICON: Record<MedicalReport['fileType'], keyof typeof Ionicons.glyphMap> = {
    pdf:   'document-outline',
    jpg:   'image-outline',
    png:   'image-outline',
    dicom: 'pulse-outline',
  };

  const CATEGORY_COLOR: Record<MedicalReport['category'], string> = {
    BLOOD_TEST: C.primary,       // primary blue
    IMAGING:    C.info,          // light blue
    ECG:        C.sub,           // slate
    PATHOLOGY:  C.sub,           // slate
    OTHER:      C.muted,         // gray
  };

  function shortDate(iso: string) {
    return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function sizeLabel(kb: number) {
    return kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`;
  }

  return (
    <View style={ts.tabPane}>
      {/* Upload button — TODO: integrate file picker + upload API */}
      <TouchableOpacity style={ts.uploadBtn} onPress={onUpload} activeOpacity={0.8}>
        <Ionicons name="cloud-upload-outline" size={18} color={C.primary} />
        <Text style={ts.uploadBtnText}>Upload Report</Text>
      </TouchableOpacity>
      <Text style={ts.uploadHint}>Accepted: PDF, JPG, PNG, DICOM</Text>

      {reports.length === 0 ? (
        <View style={ts.emptyPane}>
          <Ionicons name="document-text-outline" size={36} color={C.border} />
          <Text style={ts.emptyPaneText}>No reports uploaded yet</Text>
        </View>
      ) : (
        reports.map((r) => (
          <View key={r.id} style={ts.reportCard}>
            <View style={[ts.reportIconWrap, { backgroundColor: CATEGORY_COLOR[r.category] + '18' }]}>
              <Ionicons name={FILE_ICON[r.fileType]} size={22} color={CATEGORY_COLOR[r.category]} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={ts.reportName} numberOfLines={1}>{r.fileName}</Text>
              <Text style={ts.reportMeta}>
                {r.category.replace('_', ' ')} · {sizeLabel(r.fileSizeKB)} · {shortDate(r.uploadedAt)}
              </Text>
            </View>
            <TouchableOpacity
              style={ts.reportDelete}
              onPress={() =>
                Alert.alert(
                  'Delete Report',
                  `Remove "${r.fileName}"?`,
                  [
                    { text: 'Cancel', style: 'cancel' },
                    { text: 'Delete', style: 'destructive', onPress: () => onDelete(r.id) },
                  ]
                )
              }
            >
              <Ionicons name="trash-outline" size={18} color={C.red} />
            </TouchableOpacity>
          </View>
        ))
      )}
    </View>
  );
}

// ── AI Chat Tab (patient mode) — backed by medical-ragbot microservice ──────
function AIChatTab({
  sessionId,
  patientId,
}: {
  sessionId: string;
  patientId: string;
}) {
  const [messages, setMessages] = useState<AIChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  // Keep conversation history for multi-turn context (last 10 turns max)
  const historyRef = useRef<ConversationTurn[]>([]);
  const scrollRef = useRef<ScrollView>(null);

  const scrollToBottom = () =>
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);

  const appendMsg = (role: AIChatMessage['role'], content: string) => {
    const msg: AIChatMessage = {
      id: `${role}-${Date.now()}`,
      sessionId,
      role,
      content,
      timestamp: new Date().toISOString(),
      mode: 'patient',
    };
    setMessages((prev) => [...prev, msg]);
    return msg;
  };

  const handleSend = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);

    appendMsg('user', text);
    // Optimistically add to history
    historyRef.current = [...historyRef.current, { role: 'user', content: text }];

    try {
      // Send last 10 turns to avoid token overflow
      const history = historyRef.current.slice(-10);
      const { answer, sources } = await ragbotApi.query(patientId, text, history);

      // Append source filenames as a footer if any
      let display = answer;
      if (sources?.length > 0) {
        const srcNames = [...new Set(sources.map((s) => s.filename))].join(', ');
        display += `\n\n📄 Sources: ${srcNames}`;
      }

      historyRef.current = [...historyRef.current, { role: 'assistant', content: answer }];
      appendMsg('assistant', display);
    } catch (err: any) {
      // Pop the user turn from history since the exchange failed
      historyRef.current = historyRef.current.slice(0, -1);
      const errText =
        err?.message?.includes('No medical records')
          ? 'No documents found. Please upload your medical reports in the Reports tab first.'
          : err?.message || 'Something went wrong. Please try again.';
      appendMsg('assistant', errText);
    } finally {
      setBusy(false);
      scrollToBottom();
    }
  };

  const suggestions = ['What does my LDL mean?', 'Explain my ECG result', 'What is Aspirin for?'];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={140}
    >
      {/* Disclaimer banner */}
      <View style={ts.disclaimer}>
        <Ionicons name="information-circle-outline" size={14} color={C.info} />
        <Text style={ts.disclaimerText}>
          AI responses are based on your uploaded medical documents. Always follow your doctor's advice.
        </Text>
      </View>

      {/* Messages */}
      <ScrollView
        ref={scrollRef}
        style={ts.chatScroll}
        contentContainerStyle={ts.chatScrollContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
      >
        {messages.length === 0 && (
          <View style={ts.chatEmpty}>
            <Ionicons name="chatbubbles-outline" size={36} color={C.border} />
            <Text style={ts.emptyPaneText}>Ask about your reports, medicines…</Text>
            <Text style={[ts.emptyPaneHint, { marginTop: 4 }]}>
              Upload your medical PDFs in the Reports tab to get personalised answers.
            </Text>
            <View style={ts.suggestionRow}>
              {suggestions.map((s) => (
                <TouchableOpacity key={s} style={ts.suggestion} onPress={() => setInput(s)}>
                  <Text style={ts.suggestionText}>{s}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        )}
        {messages.map((m) => (
          <View key={m.id} style={[ts.bubble, m.role === 'user' ? ts.bubbleUser : ts.bubbleAI]}>
            {m.role === 'assistant' && (
              <View style={ts.bubbleAIHeader}>
                <Ionicons name="sparkles" size={12} color={C.primary} />
                <Text style={ts.bubbleAILabel}>MediVault AI</Text>
              </View>
            )}
            <Text style={[ts.bubbleText, m.role === 'user' && ts.bubbleTextUser]}>
              {m.content}
            </Text>
            <Text style={[ts.bubbleTime, m.role === 'user' && ts.bubbleTimeUser]}>
              {new Date(m.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
        ))}
        {busy && (
          <View style={[ts.bubble, ts.bubbleAI]}>
            <ActivityIndicator size="small" color={C.primary} />
            <Text style={[ts.bubbleText, { marginTop: 4 }]}>Thinking…</Text>
          </View>
        )}
      </ScrollView>

      {/* Input row */}
      <View style={ts.chatInputRow}>
        <TextInput
          style={ts.chatInput}
          placeholder="Ask about your reports, medicines…"
          placeholderTextColor={C.muted}
          value={input}
          onChangeText={setInput}
          multiline
          maxLength={500}
          editable={!busy}
        />
        <TouchableOpacity
          style={[ts.sendBtn, (!input.trim() || busy) && ts.sendBtnDisabled]}
          onPress={handleSend}
          disabled={!input.trim() || busy}
        >
          <Ionicons name="send" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// ── Rx Tab (read-only) ────────────────────────────────────────
function RxTab({ prescriptions }: { prescriptions: Prescription[] }) {
  if (prescriptions.length === 0) {
    return (
      <View style={ts.emptyPane}>
        <Ionicons name="medical-outline" size={36} color={C.border} />
        <Text style={ts.emptyPaneText}>No prescriptions issued yet</Text>
        <Text style={ts.emptyPaneHint}>
          Your doctor will issue a prescription once your session is reviewed.
        </Text>
      </View>
    );
  }

  return (
    <View style={ts.tabPane}>
      {prescriptions.map((rx) => (
        <View key={rx.id} style={ts.rxCard}>
          <View style={ts.rxHeader}>
            <View style={ts.rxHeaderLeft}>
              <Ionicons name="medical" size={16} color={C.primary} />
              <Text style={ts.rxTitle}>Prescription</Text>
            </View>
            <Text style={ts.rxDate}>
              {new Date(rx.issuedAt).toLocaleDateString('en-IN', {
                day: '2-digit', month: 'short', year: 'numeric',
              })}
            </Text>
          </View>
          <Text style={ts.rxDoctor}>{rx.doctorName}</Text>

          {rx.medicines.map((m, i) => (
            <View key={m.id} style={[ts.medicineRow, i > 0 && ts.medicineRowBorder]}>
              <View style={ts.medicineIndex}>
                <Text style={ts.medicineIndexText}>{i + 1}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={ts.medicineName}>{m.name}</Text>
                <Text style={ts.medicineDosage}>{m.dosage} · {m.frequency} · {m.duration}</Text>
                <Text style={ts.medicineRoute}>Route: {m.route}</Text>
                {m.instructions && (
                  <Text style={ts.medicineInstructions}>⚠️ {m.instructions}</Text>
                )}
              </View>
            </View>
          ))}

          {rx.notes && (
            <View style={ts.rxNotes}>
              <Text style={ts.rxNotesLabel}>Doctor's Notes</Text>
              <Text style={ts.rxNotesText}>{rx.notes}</Text>
            </View>
          )}

          {rx.followUpDate && (
            <View style={ts.followUp}>
              <Ionicons name="calendar-outline" size={14} color={C.info} />
              <Text style={ts.followUpText}>
                Follow-up:{' '}
                {new Date(rx.followUpDate).toLocaleDateString('en-IN', {
                  day: '2-digit', month: 'short', year: 'numeric',
                })}
              </Text>
            </View>
          )}

          <View style={ts.rxDisclaimer}>
            <Text style={ts.rxDisclaimerText}>
              ⚠️ Read-only. Do not self-medicate. Consult your doctor for any changes.
            </Text>
          </View>
        </View>
      ))}
    </View>
  );
}

// ── Lab Tab (read-only) ───────────────────────────────────────
const LAB_STATUS_CONFIG = {
  ORDERED:          { label: 'Ordered',          bg: '#E0F2FE', text: '#0369A1' },
  SAMPLE_COLLECTED: { label: 'Sample Collected',  bg: '#EFF6FF', text: '#1B4F8A' },
  PROCESSING:       { label: 'Processing',        bg: '#EFF6FF', text: '#1B4F8A' },
  COMPLETED:        { label: 'Completed',          bg: '#DCFCE7', text: '#15803D' },
} as const;

function LabTab({ labOrders }: { labOrders: LabOrder[] }) {
  if (labOrders.length === 0) {
    return (
      <View style={ts.emptyPane}>
        <Ionicons name="flask-outline" size={36} color={C.border} />
        <Text style={ts.emptyPaneText}>No lab orders yet</Text>
        <Text style={ts.emptyPaneHint}>
          Lab orders placed by your doctor will appear here.
        </Text>
      </View>
    );
  }

  return (
    <View style={ts.tabPane}>
      {labOrders.map((order) => {
        const sc = LAB_STATUS_CONFIG[order.status];
        const isAbnormal =
          order.result?.interpretation === 'ABNORMAL' ||
          order.result?.interpretation === 'CRITICAL';
        return (
          <View key={order.id} style={[ts.labCard, isAbnormal && ts.labCardAbnormal]}>
            <View style={ts.labCardTop}>
              <View style={{ flex: 1 }}>
                <Text style={ts.labTestName}>{order.testName}</Text>
                <Text style={ts.labDate}>
                  Ordered:{' '}
                  {new Date(order.orderedAt).toLocaleDateString('en-IN', {
                    day: '2-digit', month: 'short', year: 'numeric',
                  })}
                </Text>
              </View>
              <View style={ts.labRightCol}>
                <View style={[ts.labStatusBadge, { backgroundColor: sc.bg }]}>
                  <Text style={[ts.labStatusText, { color: sc.text }]}>{sc.label}</Text>
                </View>
                <View
                  style={[
                    ts.priorityBadge,
                    order.priority === 'STAT'   ? ts.priorityStat :
                    order.priority === 'URGENT' ? ts.priorityUrgent : ts.priorityRoutine,
                  ]}
                >
                  <Text
                    style={[
                      ts.priorityText,
                      order.priority === 'STAT'   ? { color: C.red } :
                      order.priority === 'URGENT' ? { color: C.red } : { color: C.sub },
                    ]}
                  >
                    {order.priority}
                  </Text>
                </View>
              </View>
            </View>

            {order.result && (
              <View style={[ts.labResult, isAbnormal && ts.labResultAbnormal]}>
                <View style={ts.labResultRow}>
                  <Text style={ts.labResultLabel}>Result</Text>
                  <Text style={[ts.labResultValue, isAbnormal && { color: C.red }]}>
                    {order.result.value}
                  </Text>
                </View>
                <View style={ts.labResultRow}>
                  <Text style={ts.labResultLabel}>Reference</Text>
                  <Text style={ts.labResultRef}>{order.result.referenceRange}</Text>
                </View>
                <View
                  style={[
                    ts.interpretationBadge,
                    { backgroundColor: isAbnormal ? C.redSoft : C.greenSoft },
                  ]}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: isAbnormal ? C.red : C.green,
                    }}
                  >
                    {order.result.interpretation}
                  </Text>
                </View>
              </View>
            )}

            {isAbnormal && (
              <View style={ts.abnormalNote}>
                <Ionicons name="warning-outline" size={13} color={C.red} />
                <Text style={ts.abnormalNoteText}>
                  This result is outside normal range. Please discuss with your doctor.
                </Text>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

// ── Patient Vitals Tab (read-only) ────────────────────────────
function PatientVitalsTab({ vitals }: { vitals: VitalRecord[] }) {
  function VitalChip({ label, value, unit }: { label: string; value: string; unit: string }) {
    return (
      <View style={ts.vitalChip}>
        <Text style={ts.vitalChipLabel}>{label}</Text>
        <Text style={ts.vitalChipValue}>{value}</Text>
        <Text style={ts.vitalChipUnit}>{unit}</Text>
      </View>
    );
  }

  return (
    <View style={ts.tabPane}>
      {vitals.length === 0 ? (
        <View style={ts.emptyPane}>
          <Ionicons name="pulse-outline" size={36} color={C.border} />
          <Text style={ts.emptyPaneText}>No vitals recorded yet</Text>
          <Text style={ts.emptyPaneHint}>Your doctor will record vitals during your visit.</Text>
        </View>
      ) : (
        vitals.map((v) => (
          <View key={v.id} style={ts.vitalCard}>
            <View style={ts.vitalDateRow}>
              <Ionicons name="time-outline" size={13} color={C.muted} />
              <Text style={ts.vitalDate}>
                {new Date(v.recordedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                {' · '}
                {new Date(v.recordedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
              </Text>
            </View>
            <View style={ts.vitalGrid}>
              {(v.bpSystolic && v.bpDiastolic) ? <VitalChip label="BP"    value={`${v.bpSystolic}/${v.bpDiastolic}`} unit="mmHg" /> : null}
              {v.pulse  ? <VitalChip label="Pulse" value={String(v.pulse)}      unit="bpm" /> : null}
              {v.temp   ? <VitalChip label="Temp"  value={String(v.temp)}       unit="°C" /> : null}
              {v.spo2   ? <VitalChip label="SpO₂"  value={String(v.spo2)}       unit="%" /> : null}
              {v.weight ? <VitalChip label="Wt"    value={String(v.weight)}     unit="kg" /> : null}
              {v.height ? <VitalChip label="Ht"    value={String(v.height)}     unit="cm" /> : null}
            </View>
          </View>
        ))
      )}
    </View>
  );
}

// ── Main Screen ──────────────────────────────────────────────
export default function PatientSessionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useAuth();
  const userId = state.user?._id ?? '';
  const {
    getSession,
    getSessionReports,
    getSessionPrescriptions,
    getSessionLabOrders,
    getSessionVitals,
    patientChats,
    uploadReport,
    deleteReport,
    removeSession,
    sendPatientAiMessage,
    loadSessionDetails,
    detailsLoading,
    isLoading,
  } = useSession();
  const [activeTab, setActiveTab] = useState<TabKey>('reports');
  // Ragbot-backed reports (uploaded PDFs ingested into the vector store)
  const [ragDocs, setRagDocs] = useState<MedicalReport[]>([]);

  // Load prescriptions, labs, vitals from backend on mount
  useEffect(() => {
    if (id) loadSessionDetails(id);
  }, [id]);

  // Load patient documents from the RAG bot on mount (and after uploads/deletes)
  const loadRagDocs = useCallback(async () => {
    if (!userId) return;
    try {
      const docs = await ragbotApi.getDocuments(userId);
      setRagDocs(
        docs.map((doc) => ({
          id: doc.doc_id,
          sessionId: id,
          fileName: doc.filename,
          fileType: (doc.filename.toLowerCase().endsWith('.png')
            ? 'png'
            : doc.filename.toLowerCase().match(/\.(jpg|jpeg)$/)
            ? 'jpg'
            : 'pdf') as MedicalReport['fileType'],
          // Rough size estimate from chunk count (each chunk ~5 KB)
          fileSizeKB: doc.chunks * 5,
          uploadedAt: doc.ingested_at ?? new Date().toISOString(),
          uploadedBy: userId,
          category: (doc.document_type === 'lab_report'
            ? 'BLOOD_TEST'
            : doc.document_type === 'imaging'
            ? 'IMAGING'
            : 'OTHER') as MedicalReport['category'],
        }))
      );
    } catch {
      // RAG bot may be offline — silently ignore so the rest of the screen still works
    }
  }, [userId, id]);

  useEffect(() => {
    loadRagDocs();
  }, [loadRagDocs]);

  if (!id) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={styles.centrePane}>
          <Text style={{ color: C.sub }}>Invalid session ID</Text>
        </View>
      </SafeAreaView>
    );
  }

  const session      = getSession(id);
  const reports      = getSessionReports(id);
  const prescriptions = getSessionPrescriptions(id);
  const labOrders    = getSessionLabOrders(id);
  const vitals       = getSessionVitals ? getSessionVitals(id) : [];
  const aiMessages   = patientChats[id] ?? [];

  if (!session) {
    // Still loading — show spinner instead of "not found"
    if (isLoading || detailsLoading.has(id)) {
      return (
        <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
          <LoadingScreen message="Loading session..." />
        </SafeAreaView>
      );
    }
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={styles.centrePane}>
          <Ionicons name="alert-circle-outline" size={48} color={C.muted} />
          <Text style={{ color: C.sub, marginTop: 12 }}>Session not found</Text>
          <TouchableOpacity style={{ marginTop: 16 }} onPress={() => router.back()}>
            <Text style={{ color: C.primary, fontWeight: '600' }}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const cfg = SESSION_STATUS_CONFIG[session.status];

  // Upload report — ingests into the RAG bot vector store
  const handleUpload = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (!result.canceled && result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        // Auto-detect document type from filename keywords
        const nameLower = file.name.toLowerCase();
        const documentType =
          nameLower.includes('lab') || nameLower.includes('result') || nameLower.includes('blood')
            ? 'lab_report'
            : nameLower.includes('prescription') || nameLower.includes('rx')
            ? 'prescription'
            : nameLower.includes('discharge')
            ? 'discharge_summary'
            : nameLower.includes('consult') || nameLower.includes('note')
            ? 'consultation_note'
            : 'other';

        const data = await ragbotApi.ingestPdf(
          userId,
          { uri: file.uri, name: file.name, mimeType: file.mimeType, size: file.size },
          documentType,
          id, // source_encounter_id = current sessionId
        );

        // Add to local state immediately (no need to reload from server)
        const ext = (file.name.split('.').pop() ?? 'pdf').toLowerCase();
        const newReport: MedicalReport = {
          id: data.doc_id,
          sessionId: id,
          fileName: file.name,
          fileType: ext === 'png' ? 'png' : ext === 'jpg' || ext === 'jpeg' ? 'jpg' : 'pdf',
          fileSizeKB: Math.round((file.size ?? 0) / 1024) || 100,
          uploadedAt: new Date().toISOString(),
          uploadedBy: userId,
          category: documentType === 'lab_report' ? 'BLOOD_TEST' : 'OTHER',
        };
        setRagDocs((prev) => [newReport, ...prev]);
      }
    } catch (err: any) {
      const msg = err?.message || 'Failed to upload file';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Upload Failed', msg);
      }
    }
  };

  // Delete a ragbot document by its doc_id
  const handleDeleteRagDoc = async (docId: string) => {
    try {
      await ragbotApi.deleteDocument(userId, docId);
      setRagDocs((prev) => prev.filter((r) => r.id !== docId));
    } catch (err: any) {
      const msg = err?.message || 'Failed to delete report';
      if (Platform.OS === 'web') {
        window.alert(msg);
      } else {
        Alert.alert('Delete Failed', msg);
      }
    }
  };

  // Delete session
  const handleDeleteSession = async () => {
    const doDelete = async () => {
      await removeSession(id);
      router.replace('/(patient)/sessions' as any);
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Delete this session? This cannot be undone.')) {
        await doDelete();
      }
      return;
    }
    Alert.alert(
      'Delete Session',
      'Are you sure you want to delete this session? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ]
    );
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.primary }}>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: C.bg }}>

        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.push('/(patient)/sessions' as any)}
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerDoctorRow}>
            <View style={styles.doctorAvatar}>
              <Text style={styles.doctorAvatarText}>{session.doctorInitials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.doctorName}>{session.doctorName}</Text>
              <Text style={styles.doctorSpecialty}>{session.doctorSpecialty}</Text>
            </View>
            <View style={[styles.statusBadge, { backgroundColor: cfg.bgColor }]}>
              <Text style={[styles.statusBadgeText, { color: cfg.textColor }]}>{cfg.label}</Text>
            </View>
          </View>
          {/* Delete session */}
          <TouchableOpacity style={styles.deleteSessionBtn} onPress={handleDeleteSession}>
            <Ionicons name="trash-outline" size={20} color="rgba(255,255,255,0.75)" />
          </TouchableOpacity>
        </View>

        {/* Chief complaint strip */}
        <View style={styles.complaintStrip}>
          <Text style={styles.complaintText} numberOfLines={2}>{session.chiefComplaint}</Text>
          <Text style={styles.mrnText}>{session.patientMRN}</Text>
        </View>

        {/* ── Tab bar ── */}
        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            const badge =
              tab.key === 'reports' ? reports.length :
              tab.key === 'vitals'  ? vitals.length  :
              tab.key === 'rx'      ? prescriptions.length :
              tab.key === 'lab'     ? labOrders.length : 0;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tab, isActive && styles.tabActive]}
                onPress={() => setActiveTab(tab.key)}
              >
                <Ionicons name={tab.icon} size={18} color={isActive ? C.primary : C.muted} />
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>
                  {tab.label}
                </Text>
                {badge > 0 && (
                  <View style={[styles.tabBadge, isActive && styles.tabBadgeActive]}>
                    <Text style={[styles.tabBadgeText, isActive && styles.tabBadgeTextActive]}>
                      {badge}
                    </Text>
                  </View>
                )}
                {isActive && <View style={styles.tabUnderline} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Tab content ── */}
        <View style={{ flex: 1 }}>
          {activeTab === 'reports' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
              <ReportsTab
                sessionId={id}
                reports={ragDocs}
                onUpload={handleUpload}
                onDelete={handleDeleteRagDoc}
              />
            </ScrollView>
          )}
          {activeTab === 'vitals' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
              <PatientVitalsTab vitals={vitals} />
            </ScrollView>
          )}
          {activeTab === 'ai' && (
            <AIChatTab
              sessionId={id}
              patientId={userId}
            />
          )}
          {activeTab === 'rx' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
              <RxTab prescriptions={prescriptions} />
            </ScrollView>
          )}
          {activeTab === 'lab' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 40 }} showsVerticalScrollIndicator={false}>
              <LabTab labOrders={labOrders} />
            </ScrollView>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

// ── Screen-level styles ────────────────────────────────────────
const styles = StyleSheet.create({
  centrePane: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    backgroundColor: C.primary,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  backBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', marginTop: 2 },
  deleteSessionBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', marginTop: 2 },
  headerDoctorRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  doctorAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  doctorAvatarText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  doctorName:       { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: 2 },
  doctorSpecialty:  { fontSize: 12, color: 'rgba(255,255,255,0.8)' },
  statusBadge:      { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  statusBadgeText:  { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },
  complaintStrip: {
    backgroundColor: C.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  complaintText: { flex: 1, fontSize: 12, color: C.primary, lineHeight: 16, fontWeight: '500' },
  mrnText:       { fontSize: 11, color: C.muted, marginLeft: 8 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    position: 'relative',
    gap: 3,
  },
  tabActive:         {},
  tabLabel:          { fontSize: 11, fontWeight: '500', color: C.muted },
  tabLabelActive:    { color: C.primary, fontWeight: '700' },
  tabBadge: {
    position: 'absolute',
    top: 6,
    right: '22%',
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: C.border,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  tabBadgeActive:     { backgroundColor: C.primarySoft },
  tabBadgeText:       { fontSize: 9, fontWeight: '700', color: C.sub },
  tabBadgeTextActive: { color: C.primary },
  tabUnderline: {
    position: 'absolute',
    bottom: 0,
    left: 8,
    right: 8,
    height: 2,
    backgroundColor: C.primary,
    borderRadius: 2,
  },
});

// ── Tab-shared styles ─────────────────────────────────────────
const ts = StyleSheet.create({
  tabPane:      { padding: 16, gap: 12 },
  emptyPane:    { alignItems: 'center', paddingTop: 48, paddingHorizontal: 32 },
  emptyPaneText:{ fontSize: 14, fontWeight: '600', color: C.sub, marginTop: 12 },
  emptyPaneHint:{ fontSize: 12, color: C.muted, textAlign: 'center', lineHeight: 16, marginTop: 6 },

  /* Reports */
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: C.primary,
    borderRadius: 10,
    paddingVertical: 12,
    justifyContent: 'center',
    backgroundColor: C.primarySoft,
  },
  uploadBtnText: { fontSize: 14, fontWeight: '600', color: C.primary },
  uploadHint:    { fontSize: 11, color: C.muted, textAlign: 'center', marginTop: 4, marginBottom: 4 },
  reportCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  reportIconWrap: { width: 44, height: 44, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  reportName:     { fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 3 },
  reportMeta:     { fontSize: 11, color: C.muted },
  reportDelete:   { width: 32, height: 32, justifyContent: 'center', alignItems: 'center' },

  /* AI Chat */
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: C.infoSoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  disclaimerText:    { flex: 1, fontSize: 11, color: C.info, lineHeight: 15 },
  chatScroll:        { flex: 1, backgroundColor: C.bg },
  chatScrollContent: { padding: 14, gap: 10 },
  chatEmpty:         { alignItems: 'center', paddingTop: 32, gap: 8 },
  suggestionRow:     { flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 8 },
  suggestion: {
    backgroundColor: C.surface,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: C.border,
  },
  suggestionText:  { fontSize: 12, color: C.primary },
  bubble: {
    maxWidth: '85%',
    borderRadius: 14,
    padding: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  bubbleUser:     { alignSelf: 'flex-end', backgroundColor: C.primary, borderBottomRightRadius: 4 },
  bubbleAI:       { alignSelf: 'flex-start', backgroundColor: '#FFFFFF', borderBottomLeftRadius: 4 },
  bubbleAIHeader: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 4 },
  bubbleAILabel:  { fontSize: 10, fontWeight: '700', color: C.primary, letterSpacing: 0.3 },
  bubbleText:     { fontSize: 13, color: C.text, lineHeight: 18 },
  bubbleTextUser: { color: '#FFFFFF' },
  bubbleTime:     { fontSize: 10, color: C.muted, marginTop: 4 },
  bubbleTimeUser: { color: 'rgba(255,255,255,0.6)', textAlign: 'right' },
  chatInputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    gap: 8,
    backgroundColor: C.surface,
    borderTopWidth: 1,
    borderTopColor: C.border,
  },
  chatInput: {
    flex: 1,
    backgroundColor: C.divider,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 14,
    color: C.text,
    maxHeight: 100,
  },
  sendBtn:         { width: 40, height: 40, borderRadius: 20, backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center' },
  sendBtnDisabled: { opacity: 0.4 },

  /* Rx */
  rxCard:           { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, borderWidth: 1, borderColor: C.border },
  rxHeader:         { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  rxHeaderLeft:     { flexDirection: 'row', alignItems: 'center', gap: 6 },
  rxTitle:          { fontSize: 14, fontWeight: '700', color: C.primary },
  rxDate:           { fontSize: 12, color: C.muted },
  rxDoctor:         { fontSize: 13, color: C.sub, marginBottom: 12, fontStyle: 'italic' },
  medicineRow:      { paddingVertical: 10, flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  medicineRowBorder:{ borderTopWidth: 1, borderTopColor: C.divider },
  medicineIndex: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: C.primarySoft,
    justifyContent: 'center',
    alignItems: 'center',
  },
  medicineIndexText:    { fontSize: 11, fontWeight: '700', color: C.primary },
  medicineName:         { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 2 },
  medicineDosage:       { fontSize: 12, color: C.sub, marginBottom: 1 },
  medicineRoute:        { fontSize: 11, color: C.muted },
  medicineInstructions: { fontSize: 11, color: C.info, marginTop: 2 },
  rxNotes:     { backgroundColor: C.divider, borderRadius: 8, padding: 10, marginTop: 10 },
  rxNotesLabel:{ fontSize: 11, fontWeight: '700', color: C.sub, marginBottom: 4 },
  rxNotesText: { fontSize: 13, color: C.text, lineHeight: 18 },
  followUp: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    backgroundColor: C.infoSoft,
    padding: 8,
    borderRadius: 8,
  },
  followUpText:    { fontSize: 12, color: C.info, fontWeight: '500' },
  rxDisclaimer:    { marginTop: 12, padding: 10, backgroundColor: C.infoSoft, borderRadius: 8 },
  rxDisclaimerText:{ fontSize: 11, color: C.info, lineHeight: 15 },

  /* Lab */
  labCard:        { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: C.border },
  labCardAbnormal:{ borderColor: '#FCA5A5' },
  labCardTop:     { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  labRightCol:    { alignItems: 'flex-end', gap: 4 },
  labTestName:    { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 3 },
  labDate:        { fontSize: 11, color: C.muted },
  labStatusBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  labStatusText:  { fontSize: 10, fontWeight: '700' },
  priorityBadge:  { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  priorityStat:   { backgroundColor: C.redSoft },
  priorityUrgent: { backgroundColor: C.redSoft },
  priorityRoutine:{ backgroundColor: C.divider },
  priorityText:   { fontSize: 10, fontWeight: '700' },
  labResult:          { backgroundColor: C.divider, borderRadius: 8, padding: 10, gap: 6 },
  labResultAbnormal:  { backgroundColor: C.redSoft },
  labResultRow:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  labResultLabel:     { fontSize: 11, color: C.sub, fontWeight: '600' },
  labResultValue:     { fontSize: 13, fontWeight: '700', color: C.text },
  labResultRef:       { fontSize: 12, color: C.muted },
  interpretationBadge:{ alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, marginTop: 4 },
  abnormalNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 8,
    backgroundColor: C.redSoft,
    padding: 8,
    borderRadius: 8,
  },
  abnormalNoteText:{ flex: 1, fontSize: 11, color: C.red, lineHeight: 15 },

  /* Vitals */
  vitalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: C.border,
    gap: 8,
  },
  vitalDateRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  vitalDate:    { fontSize: 11, color: C.muted, fontWeight: '500' },
  vitalGrid:    { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  vitalChip: {
    backgroundColor: C.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    minWidth: 60,
  },
  vitalChipLabel: { fontSize: 9,  fontWeight: '700', color: C.muted },
  vitalChipValue: { fontSize: 16, fontWeight: '800', color: C.primary },
  vitalChipUnit:  { fontSize: 9,  color: C.muted },
});
