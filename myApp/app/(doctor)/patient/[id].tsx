/**
 * Doctor — Patient Session Screen
 * Full clinical workspace scoped to a single DiagnosisSession.
 * Doctor can: write Rx, order labs, record vitals, use clinical AI.
 * All data from SessionContext — replace with API calls when backend is ready.
 */
import React, { useState, useRef, useMemo, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
  ActivityIndicator,
  Modal,
  FlatList,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useSession } from '@/context/SessionContext';
import { SESSION_STATUS_CONFIG, Prescription, LabOrder, VitalRecord, MedicalReport, AIChatMessage, SessionStatus } from '@/types/session';
import { LoadingScreen } from '@/components/ui/StateScreens';

// ── Palette ─────────────────────────────────────────────────
const C = {
  bg:          '#F8FAFC',
  surface:     '#FFFFFF',
  primary:     '#1B4F8A',
  primarySoft: '#EFF6FF',
  info:        '#0369A1',
  infoSoft:    '#E0F2FE',
  text:        '#0F172A',
  sub:         '#475569',
  muted:       '#94A3B8',
  border:      '#E2E8F0',
  divider:     '#F1F5F9',
  red:         '#B91C1C',
  redSoft:     '#FEF2F2',
  green:       '#15803D',
  greenSoft:   '#DCFCE7',
  urgent:      '#B91C1C',
  urgentSoft:  '#FEF2F2',
};

type TabKey = 'rx' | 'lab' | 'vitals' | 'docs' | 'ai';

const TABS: { key: TabKey; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'rx',     label: 'Rx',     icon: 'medical-outline' },
  { key: 'lab',    label: 'Lab',    icon: 'flask-outline' },
  { key: 'vitals', label: 'Vitals', icon: 'pulse-outline' },
  { key: 'docs',   label: 'Docs',   icon: 'document-text-outline' },
  { key: 'ai',     label: 'AI',     icon: 'sparkles-outline' },
];

// ── Status badge colours ─────────────────────────────────────
const STATUS_ACTIONS: { status: SessionStatus; label: string; color: string }[] = [
  { status: 'ACTIVE',              label: 'Mark Active',              color: '#15803D' },
  { status: 'AWAITING_DOCTOR',     label: 'Mark Awaiting Doctor',     color: '#0369A1' },
  { status: 'PRESCRIPTION_ISSUED', label: 'Mark Rx Issued',           color: '#1B4F8A' },
  { status: 'CLOSED',              label: 'Close Session',            color: C.red    },
];

// ── Rx Tab ────────────────────────────────────────────────────
interface NewMedicine {
  name: string;
  dosage: string;
  frequency: string;
  duration: string;
  route: string;
  instructions: string;
}

const DEFAULT_MEDICINE: NewMedicine = {
  name: '', dosage: '', frequency: '', duration: '', route: 'ORAL', instructions: '',
};

const ROUTES = ['ORAL', 'IV', 'IM', 'TOPICAL', 'INHALED', 'SUBLINGUAL', 'RECTAL'];
const FREQUENCIES = ['Once daily', 'Twice daily', 'Three times daily', 'Four times daily', 'As needed', 'Before meals', 'After meals'];
const DURATIONS = ['3 days', '5 days', '7 days', '10 days', '14 days', '1 month', 'Ongoing'];

function DoctorRxTab({
  sessionId,
  prescriptions,
  onCreatePrescription,
}: {
  sessionId: string;
  prescriptions: Prescription[];
  onCreatePrescription: (medicines: NewMedicine[], notes: string, followUp?: string) => Promise<void>;
}) {
  const [showForm, setShowForm] = useState(false);
  const [medicines, setMedicines] = useState<NewMedicine[]>([{ ...DEFAULT_MEDICINE }]);
  const [notes, setNotes] = useState('');
  const [followUp, setFollowUp] = useState('');
  const [saving, setSaving] = useState(false);

  const addMedicine = () => setMedicines((m) => [...m, { ...DEFAULT_MEDICINE }]);
  const removeMedicine = (i: number) => setMedicines((m) => m.filter((_, idx) => idx !== i));
  const updateMedicine = (i: number, field: keyof NewMedicine, value: string) =>
    setMedicines((m) => m.map((med, idx) => idx === i ? { ...med, [field]: value } : med));

  const handleSave = async () => {
    const validMeds = medicines.filter((m) => m.name.trim());
    if (validMeds.length === 0) {
      Alert.alert('Add Medicine', 'Please add at least one medicine name.');
      return;
    }
    setSaving(true);
    try {
      await onCreatePrescription(validMeds, notes, followUp || undefined);
      setShowForm(false);
      setMedicines([{ ...DEFAULT_MEDICINE }]);
      setNotes('');
      setFollowUp('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={ts.tabPane}>
      {/* New Rx button */}
      <TouchableOpacity
        style={ts.actionBtn}
        onPress={() => setShowForm(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="add-circle-outline" size={18} color={C.primary} />
        <Text style={ts.actionBtnText}>Write New Prescription</Text>
      </TouchableOpacity>

      {/* New Rx form */}
      {showForm && (
        <View style={ts.formCard}>
          <Text style={ts.formTitle}>New Prescription</Text>

          {medicines.map((med, i) => (
            <View key={i} style={ts.medBlock}>
              <View style={ts.medBlockHeader}>
                <Text style={ts.medBlockTitle}>Medicine {i + 1}</Text>
                {medicines.length > 1 && (
                  <TouchableOpacity onPress={() => removeMedicine(i)}>
                    <Ionicons name="trash-outline" size={16} color={C.red} />
                  </TouchableOpacity>
                )}
              </View>
              <TextInput
                style={ts.formInput}
                placeholder="Medicine name *"
                placeholderTextColor={C.muted}
                value={med.name}
                onChangeText={(v) => updateMedicine(i, 'name', v)}
              />
              <View style={ts.formRow}>
                <TextInput
                  style={[ts.formInput, { flex: 1 }]}
                  placeholder="Dosage (e.g. 500mg)"
                  placeholderTextColor={C.muted}
                  value={med.dosage}
                  onChangeText={(v) => updateMedicine(i, 'dosage', v)}
                />
                <TextInput
                  style={[ts.formInput, { flex: 1 }]}
                  placeholder="Duration"
                  placeholderTextColor={C.muted}
                  value={med.duration}
                  onChangeText={(v) => updateMedicine(i, 'duration', v)}
                />
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 4 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {FREQUENCIES.map((f) => (
                    <TouchableOpacity
                      key={f}
                      style={[ts.pill, med.frequency === f && ts.pillActive]}
                      onPress={() => updateMedicine(i, 'frequency', f)}
                    >
                      <Text style={[ts.pillText, med.frequency === f && ts.pillTextActive]}>{f}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 6 }}>
                <View style={{ flexDirection: 'row', gap: 6 }}>
                  {ROUTES.map((r) => (
                    <TouchableOpacity
                      key={r}
                      style={[ts.pill, med.route === r && ts.pillActive]}
                      onPress={() => updateMedicine(i, 'route', r)}
                    >
                      <Text style={[ts.pillText, med.route === r && ts.pillTextActive]}>{r}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </ScrollView>
              <TextInput
                style={ts.formInput}
                placeholder="Special instructions (optional)"
                placeholderTextColor={C.muted}
                value={med.instructions}
                onChangeText={(v) => updateMedicine(i, 'instructions', v)}
              />
            </View>
          ))}

          <TouchableOpacity style={ts.addMedBtn} onPress={addMedicine}>
            <Ionicons name="add" size={16} color={C.info} />
            <Text style={ts.addMedBtnText}>Add Another Medicine</Text>
          </TouchableOpacity>

          <TextInput
            style={[ts.formInput, ts.formTextarea]}
            placeholder="Clinical notes (optional)"
            placeholderTextColor={C.muted}
            value={notes}
            onChangeText={setNotes}
            multiline
            numberOfLines={3}
          />
          <TextInput
            style={ts.formInput}
            placeholder=" Follow-up date (e.g. 2024-03-15)"
            placeholderTextColor={C.muted}
            value={followUp}
            onChangeText={setFollowUp}
          />

          <View style={ts.formActions}>
            <TouchableOpacity
              style={ts.cancelBtn}
              onPress={() => setShowForm(false)}
            >
              <Text style={ts.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[ts.saveBtn, saving && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator size="small" color="#FFF" />
              ) : (
                <Text style={ts.saveBtnText}>Issue Prescription</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Issued prescriptions — read view */}
      {prescriptions.length === 0 && !showForm && (
        <View style={ts.emptyPane}>
          <Ionicons name="medical-outline" size={36} color={C.border} />
          <Text style={ts.emptyPaneText}>No prescriptions issued yet</Text>
        </View>
      )}
      {prescriptions.map((rx) => (
        <View key={rx.id} style={ts.rxIssuedCard}>
          <View style={ts.rxIssuedHeader}>
            <Text style={ts.rxIssuedTitle}>
              {new Date(rx.issuedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
            </Text>
            <View style={ts.rxGreenBadge}>
              <Text style={ts.rxGreenBadgeText}>Issued</Text>
            </View>
          </View>
          {rx.medicines.map((m, i) => (
            <Text key={m.id} style={ts.rxIssuedLine}>
              {i + 1}. {m.name} — {m.dosage} {m.frequency} × {m.duration}
            </Text>
          ))}
          {rx.followUpDate && (
            <Text style={ts.rxFollowUp}>
              Follow-up: {new Date(rx.followUpDate).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
            </Text>
          )}
        </View>
      ))}
    </View>
  );
}

// ── Lab Tab ───────────────────────────────────────────────────
const LAB_PRIORITIES = ['ROUTINE', 'URGENT', 'STAT'] as const;
const COMMON_TESTS = ['CBC', 'LFT', 'KFT', 'Lipid Profile', 'HbA1c', 'TSH', 'ECG', 'Chest X-Ray', 'Echo', 'Urine R/M'];

const LAB_STATUS_CONFIG = {
  ORDERED:          { label: 'Ordered',         bg: '#E0F2FE', text: '#0369A1' },
  SAMPLE_COLLECTED: { label: 'Sample Collected', bg: '#EFF6FF', text: '#1B4F8A' },
  PROCESSING:       { label: 'Processing',       bg: '#EFF6FF', text: '#1B4F8A' },
  COMPLETED:        { label: 'Completed',         bg: '#DCFCE7', text: '#15803D' },
} as const;

function DoctorLabTab({
  labOrders,
  onOrderLab,
}: {
  labOrders: LabOrder[];
  onOrderLab: (testName: string, priority: 'ROUTINE' | 'URGENT' | 'STAT', instructions?: string) => Promise<void>;
}) {
  const [showForm, setShowForm] = useState(false);
  const [testName, setTestName] = useState('');
  const [priority, setPriority] = useState<'ROUTINE' | 'URGENT' | 'STAT'>('ROUTINE');
  const [instructions, setInstructions] = useState('');
  const [saving, setSaving] = useState(false);

  const handleOrder = async () => {
    if (!testName.trim()) {
      Alert.alert('Test Name Required', 'Please enter a test name.');
      return;
    }
    setSaving(true);
    try {
      await onOrderLab(testName.trim(), priority, instructions || undefined);
      setShowForm(false);
      setTestName('');
      setPriority('ROUTINE');
      setInstructions('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={ts.tabPane}>
      <TouchableOpacity style={ts.actionBtn} onPress={() => setShowForm(true)}>
        <Ionicons name="add-circle-outline" size={18} color={C.primary} />
        <Text style={ts.actionBtnText}>Order Lab Test</Text>
      </TouchableOpacity>

      {showForm && (
        <View style={ts.formCard}>
          <Text style={ts.formTitle}>Order Lab Test</Text>

          {/* Quick test picker */}
          <Text style={ts.formLabel}>Common Tests</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 8 }}>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {COMMON_TESTS.map((t) => (
                <TouchableOpacity
                  key={t}
                  style={[ts.pill, testName === t && ts.pillActive]}
                  onPress={() => setTestName(t)}
                >
                  <Text style={[ts.pillText, testName === t && ts.pillTextActive]}>{t}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>

          <TextInput
            style={ts.formInput}
            placeholder="Test name *"
            placeholderTextColor={C.muted}
            value={testName}
            onChangeText={setTestName}
          />

          {/* Priority */}
          <Text style={ts.formLabel}>Priority</Text>
          <View style={{ flexDirection: 'row', gap: 8, marginBottom: 8 }}>
            {LAB_PRIORITIES.map((p) => (
              <TouchableOpacity
                key={p}
                style={[
                  ts.pill,
                  priority === p && ts.pillActive,
                  p === 'STAT' && priority === p && { backgroundColor: C.redSoft },
                ]}
                onPress={() => setPriority(p)}
              >
                <Text style={[ts.pillText, priority === p && ts.pillTextActive, p === 'STAT' && priority === p && { color: C.red }]}>
                  {p}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            style={ts.formInput}
            placeholder="Special instructions (optional)"
            placeholderTextColor={C.muted}
            value={instructions}
            onChangeText={setInstructions}
          />

          <View style={ts.formActions}>
            <TouchableOpacity style={ts.cancelBtn} onPress={() => setShowForm(false)}>
              <Text style={ts.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[ts.saveBtn, saving && { opacity: 0.6 }]} onPress={handleOrder} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={ts.saveBtnText}>Place Order</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {labOrders.length === 0 && !showForm && (
        <View style={ts.emptyPane}>
          <Ionicons name="flask-outline" size={36} color={C.border} />
          <Text style={ts.emptyPaneText}>No lab orders for this session</Text>
        </View>
      )}
      {labOrders.map((order) => {
        const sc = LAB_STATUS_CONFIG[order.status];
        return (
          <View key={order.id} style={ts.labOrderCard}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <Text style={ts.labTestName}>{order.testName}</Text>
                <Text style={ts.labDate}>
                  {new Date(order.orderedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                </Text>
              </View>
              <View style={{ gap: 4, alignItems: 'flex-end' }}>
                <View style={[{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 }, { backgroundColor: sc.bg }]}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: sc.text }}>{sc.label}</Text>
                </View>
                <View style={[
                  { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
                  order.priority === 'STAT' ? { backgroundColor: C.redSoft } :
                  order.priority === 'URGENT' ? { backgroundColor: C.urgentSoft } : { backgroundColor: C.divider },
                ]}>
                  <Text style={{
                    fontSize: 10, fontWeight: '700',
                    color: order.priority === 'STAT' ? C.red : order.priority === 'URGENT' ? C.urgent : C.sub,
                  }}>
                    {order.priority}
                  </Text>
                </View>
              </View>
            </View>
            {order.result && (
              <View style={[ts.labResultBlock, (order.result.interpretation === 'ABNORMAL' || order.result.interpretation === 'CRITICAL') && { backgroundColor: C.redSoft }]}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: C.text }}>{order.result.value}</Text>
                <Text style={{ fontSize: 11, color: C.muted }}>Ref: {order.result.referenceRange}</Text>
                <View style={[{ paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, alignSelf: 'flex-start', marginTop: 4 }, {
                  backgroundColor: order.result.interpretation === 'NORMAL' ? C.greenSoft : C.redSoft,
                }]}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: order.result.interpretation === 'NORMAL' ? C.green : C.red }}>
                    {order.result.interpretation}
                  </Text>
                </View>
              </View>
            )}
          </View>
        );
      })}
    </View>
  );
}

// ── Vitals Tab ────────────────────────────────────────────────
function DoctorVitalsTab({
  vitals,
  onRecord,
}: {
  vitals: VitalRecord[];
  onRecord: (data: Omit<VitalRecord, 'id' | 'sessionId' | 'recordedAt'>) => Promise<void>;
}) {
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    bpSystolic: '', bpDiastolic: '', pulse: '', temp: '', spo2: '', weight: '', height: '',
  });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleRecord = async () => {
    if (!form.bpSystolic && !form.pulse && !form.temp && !form.spo2) {
      Alert.alert('Add Readings', 'Please enter at least one vital reading.');
      return;
    }
    setSaving(true);
    try {
      // TODO: call API — recordVitals(sessionId, vitalData)
      await onRecord({
        bpSystolic:  form.bpSystolic  ? Number(form.bpSystolic)  : undefined,
        bpDiastolic: form.bpDiastolic ? Number(form.bpDiastolic) : undefined,
        pulse:       form.pulse       ? Number(form.pulse)       : undefined,
        temp:        form.temp        ? Number(form.temp)        : undefined,
        spo2:        form.spo2        ? Number(form.spo2)        : undefined,
        weight:      form.weight      ? Number(form.weight)      : undefined,
        height:      form.height      ? Number(form.height)      : undefined,
      });
      setShowForm(false);
      setForm({ bpSystolic: '', bpDiastolic: '', pulse: '', temp: '', spo2: '', weight: '', height: '' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={ts.tabPane}>
      <TouchableOpacity style={ts.actionBtn} onPress={() => setShowForm(true)}>
        <Ionicons name="add-circle-outline" size={18} color={C.primary} />
        <Text style={ts.actionBtnText}>Record Vitals</Text>
      </TouchableOpacity>

      {showForm && (
        <View style={ts.formCard}>
          <Text style={ts.formTitle}>Record Vitals</Text>
          <View style={ts.formRow}>
            <View style={{ flex: 1 }}>
              <Text style={ts.formLabel}>BP Systolic</Text>
              <TextInput style={ts.formInput} placeholder="120" placeholderTextColor={C.muted} keyboardType="numeric" value={form.bpSystolic} onChangeText={(v) => set('bpSystolic', v)} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={ts.formLabel}>BP Diastolic</Text>
              <TextInput style={ts.formInput} placeholder="80" placeholderTextColor={C.muted} keyboardType="numeric" value={form.bpDiastolic} onChangeText={(v) => set('bpDiastolic', v)} />
            </View>
          </View>
          <View style={ts.formRow}>
            <View style={{ flex: 1 }}>
              <Text style={ts.formLabel}>Pulse (bpm)</Text>
              <TextInput style={ts.formInput} placeholder="72" placeholderTextColor={C.muted} keyboardType="numeric" value={form.pulse} onChangeText={(v) => set('pulse', v)} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={ts.formLabel}>Temp (°C)</Text>
              <TextInput style={ts.formInput} placeholder="37.0" placeholderTextColor={C.muted} keyboardType="decimal-pad" value={form.temp} onChangeText={(v) => set('temp', v)} />
            </View>
          </View>
          <View style={ts.formRow}>
            <View style={{ flex: 1 }}>
              <Text style={ts.formLabel}>SpO₂ (%)</Text>
              <TextInput style={ts.formInput} placeholder="98" placeholderTextColor={C.muted} keyboardType="numeric" value={form.spo2} onChangeText={(v) => set('spo2', v)} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={ts.formLabel}>Weight (kg)</Text>
              <TextInput style={ts.formInput} placeholder="70" placeholderTextColor={C.muted} keyboardType="decimal-pad" value={form.weight} onChangeText={(v) => set('weight', v)} />
            </View>
          </View>
          <View style={ts.formRow}>
            <View style={{ flex: 1 }}>
              <Text style={ts.formLabel}>Height (cm)</Text>
              <TextInput style={ts.formInput} placeholder="170" placeholderTextColor={C.muted} keyboardType="numeric" value={form.height} onChangeText={(v) => set('height', v)} />
            </View>
            <View style={{ flex: 1 }} />
          </View>
          <View style={ts.formActions}>
            <TouchableOpacity style={ts.cancelBtn} onPress={() => setShowForm(false)}>
              <Text style={ts.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[ts.saveBtn, saving && { opacity: 0.6 }]} onPress={handleRecord} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={ts.saveBtnText}>Save Vitals</Text>}
            </TouchableOpacity>
          </View>
        </View>
      )}

      {vitals.length === 0 && !showForm && (
        <View style={ts.emptyPane}>
          <Ionicons name="pulse-outline" size={36} color={C.border} />
          <Text style={ts.emptyPaneText}>No vitals recorded</Text>
        </View>
      )}
      {vitals.map((v) => (
        <View key={v.id} style={ts.vitalCard}>
          <Text style={ts.vitalDate}>
            {new Date(v.recordedAt).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
            {' '}·{' '}
            {new Date(v.recordedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </Text>
          <View style={ts.vitalGrid}>
            {(v.bpSystolic && v.bpDiastolic) && <VitalChip label="BP"   value={`${v.bpSystolic}/${v.bpDiastolic}`} unit="mmHg" />}
            {v.pulse      && <VitalChip label="Pulse" value={String(v.pulse)}  unit="bpm" />}
            {v.temp       && <VitalChip label="Temp"  value={String(v.temp)}   unit="°C" />}
            {v.spo2       && <VitalChip label="SpO₂"  value={String(v.spo2)}   unit="%" />}
            {v.weight     && <VitalChip label="Wt"    value={String(v.weight)} unit="kg" />}
            {v.height     && <VitalChip label="Ht"    value={String(v.height)} unit="cm" />}
          </View>

        </View>
      ))}
    </View>
  );
}

function VitalChip({ label, value, unit }: { label: string; value: string; unit: string }) {
  return (
    <View style={ts.vitalChip}>
      <Text style={ts.vitalChipLabel}>{label}</Text>
      <Text style={ts.vitalChipValue}>{value}</Text>
      <Text style={ts.vitalChipUnit}>{unit}</Text>
    </View>
  );
}

// ── Doctor Documents Tab ──────────────────────────────────────
function DoctorDocsTab({ reports }: { reports: MedicalReport[] }) {
  const FILE_ICON: Record<string, keyof typeof Ionicons.glyphMap> = {
    pdf:   'document-outline',
    jpg:   'image-outline',
    png:   'image-outline',
    dicom: 'pulse-outline',
  };
  const CATEGORY_COLOR: Record<string, string> = {
    BLOOD_TEST: C.primary,
    IMAGING:    C.info,
    ECG:        C.sub,
    PATHOLOGY:  C.sub,
    OTHER:      C.muted,
  };

  function shortDate(iso: string) {
    return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  function sizeLabel(kb: number) {
    return kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`;
  }

  return (
    <View style={ts.tabPane}>
      {reports.length === 0 ? (
        <View style={ts.emptyPane}>
          <Ionicons name="document-text-outline" size={36} color={C.border} />
          <Text style={ts.emptyPaneText}>No documents uploaded by patient</Text>
        </View>
      ) : (
        reports.map((r) => {
          const catColor = CATEGORY_COLOR[r.category] ?? C.muted;
          return (
            <View key={r.id} style={ts.docCard}>
              <View style={[ts.docIconWrap, { backgroundColor: catColor + '18' }]}>
                <Ionicons name={FILE_ICON[r.fileType] ?? 'document-outline'} size={22} color={catColor} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={ts.docName} numberOfLines={1}>{r.fileName}</Text>
                <Text style={ts.docMeta}>
                  {r.category.replace('_', ' ')} · {sizeLabel(r.fileSizeKB)} · {shortDate(r.uploadedAt)}
                </Text>
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

// ── Doctor AI Chat Tab ────────────────────────────────────────
function DoctorAIChatTab({
  sessionId,
  messages,
  onSend,
}: {
  sessionId: string;
  messages: AIChatMessage[];
  onSend: (msg: string) => Promise<void>;
}) {
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<ScrollView>(null);

  const handleSend = async () => {
    const text = input.trim();
    if (!text || busy) return;
    setInput('');
    setBusy(true);
    try { await onSend(text); } finally { setBusy(false); }
    setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 100);
  };

  const suggestions = [
    'Differential for chest pain + elevated troponin?',
    'Standard dosing for Metformin in T2DM?',
    'Interpret this LFT pattern',
  ];

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={140}
    >
      {/* Clinical AI disclaimer */}
      <View style={ts.disclaimer}>
        <Ionicons name="shield-checkmark-outline" size={14} color={C.primary} />
        <Text style={[ts.disclaimerText, { color: C.primary }]}>
          Clinical AI — for decision support only. Final clinical judgment rests with the treating physician.
        </Text>
      </View>

      <ScrollView
        ref={scrollRef}
        style={ts.chatScroll}
        contentContainerStyle={ts.chatScrollContent}
        showsVerticalScrollIndicator={false}
        onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: false })}
      >
        {messages.length === 0 && (
          <View style={ts.chatEmpty}>
            <Ionicons name="sparkles-outline" size={36} color={C.border} />
            <Text style={ts.emptyPaneText}>Clinical AI Assistant</Text>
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
                <Text style={ts.bubbleAILabel}>Clinical AI</Text>
              </View>
            )}
            <Text style={[ts.bubbleText, m.role === 'user' && ts.bubbleTextUser]}>{m.content}</Text>
            <Text style={[ts.bubbleTime, m.role === 'user' && ts.bubbleTimeUser]}>
              {new Date(m.timestamp).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
            </Text>
          </View>
        ))}
        {busy && (
          <View style={[ts.bubble, ts.bubbleAI]}>
            <ActivityIndicator size="small" color={C.primary} />
          </View>
        )}
      </ScrollView>

      <View style={ts.chatInputRow}>
        <TextInput
          style={ts.chatInput}
          placeholder="Ask a clinical question…"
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
          <Ionicons name="send" size={18} color="#FFF" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

// ── Main Screen ──────────────────────────────────────────────
export default function DoctorPatientSessionScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const {
    getSession,
    getSessionPrescriptions,
    getSessionLabOrders,
    getSessionVitals,
    getSessionReports,
    doctorChats,
    createPrescription,
    orderLab,
    recordVitals,
    updateSessionStatus,
    sendDoctorAiMessage,
    loadSessionDetails,
    detailsLoading,
    isLoading,
  } = useSession();
  const [activeTab, setActiveTab] = useState<TabKey>('rx');
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  // Load prescriptions, labs, vitals from backend on mount
  useEffect(() => {
    if (id) loadSessionDetails(id);
  }, [id]);

  if (!id) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
        <View style={styles.centrePane}><Text style={{ color: C.sub }}>Invalid session</Text></View>
      </SafeAreaView>
    );
  }

  const session      = getSession(id);
  const prescriptions = getSessionPrescriptions(id);
  const labOrders    = getSessionLabOrders(id);
  const vitals       = getSessionVitals ? getSessionVitals(id) : [];
  const reports      = getSessionReports ? getSessionReports(id) : [];
  const aiMessages   = doctorChats[id] ?? [];

  if (!session) {
    // Still loading — show spinner instead of "not found".
    // Check both the original ID (appointment _id) and any alias (encounter _id)
    // because detailsLoading tracks the original route param.
    if (isLoading || detailsLoading.has(id) || detailsLoading.size > 0) {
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
          <TouchableOpacity
            style={{ marginTop: 16 }}
            onPress={() => {
              // Retry loading session details before going back
              loadSessionDetails(id);
            }}
          >
            <Text style={{ color: C.primary, fontWeight: '600' }}>Retry</Text>
          </TouchableOpacity>
          <TouchableOpacity style={{ marginTop: 8 }} onPress={() => router.back()}>
            <Text style={{ color: C.muted, fontWeight: '600' }}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const cfg = SESSION_STATUS_CONFIG[session.status];

  const handleCreatePrescription = async (meds: NewMedicine[], notes: string, followUp?: string) => {
    // TODO: call API — createPrescription(sessionId, medicines, notes, followUpDate)
    // TODO: call API — pass meds without id (context assigns id)
    await createPrescription(
      id,
      meds.map((m) => ({
        name: m.name.trim(),
        dosage: m.dosage || 'As directed',
        frequency: m.frequency || 'As directed',
        duration: m.duration || 'As directed',
        route: m.route,
        instructions: m.instructions || undefined,
      })),
      session.doctorId,
      session.doctorName,
      notes || undefined,
      followUp || undefined
    );
  };

  const handleOrderLab = async (testName: string, priority: 'ROUTINE' | 'URGENT' | 'STAT', instructions?: string) => {
    // TODO: call API — orderLab(sessionId, testName, priority, instructions)
    await orderLab(id, testName, priority); // TODO: pass instructions when API supports it
  };

  const handleRecordVitals = async (data: any) => {
    // TODO: call API — recordVitals(sessionId, vitalData)
    await recordVitals(id, data);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.primary }}>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: C.bg }}>

        {/* ── Header ── */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => router.push('/(doctor)/dashboard' as any)}
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerPatientRow}>
            <View style={[styles.patientAvatar, { backgroundColor: 'rgba(255,255,255,0.25)' }]}>
              <Text style={styles.patientAvatarText}>{session.patientInitials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.patientName}>{session.patientName}</Text>
              <Text style={styles.patientMeta}>
                {session.patientAge}y · {session.patientGender.charAt(0)} · {session.patientBloodGroup} · {session.patientMRN}
              </Text>
            </View>
            {/* Status toggle */}
            <TouchableOpacity
              style={[styles.statusBtn, { backgroundColor: cfg.bgColor }]}
              onPress={() => setStatusMenuOpen(true)}
            >
              <Text style={[styles.statusBtnText, { color: cfg.textColor }]}>{cfg.label}</Text>
              <Ionicons name="chevron-down" size={12} color={cfg.textColor} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Chief complaint strip */}
        <View style={styles.complaintStrip}>
          <Ionicons name="chatbubble-outline" size={13} color={C.primary} />
          <Text style={styles.complaintText} numberOfLines={2}>{session.chiefComplaint}</Text>
          <View style={[styles.visitBadge, { backgroundColor: session.sessionType === 'URGENT' ? C.redSoft : C.primarySoft }]}>
            <Text style={[styles.visitBadgeText, { color: session.sessionType === 'URGENT' ? C.red : C.primary }]}>
              {session.sessionType}
            </Text>
          </View>
        </View>

        {/* ── Tab bar ── */}
        <View style={styles.tabBar}>
          {TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            const badge =
              tab.key === 'rx'  ? prescriptions.length :
              tab.key === 'lab' ? labOrders.length     :
              tab.key === 'vitals' ? vitals.length     :
              tab.key === 'docs'   ? reports.length    : 0;
            return (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tab, isActive && styles.tabActive]}
                onPress={() => setActiveTab(tab.key)}
              >
                <Ionicons name={tab.icon} size={18} color={isActive ? C.primary : C.muted} />
                <Text style={[styles.tabLabel, isActive && styles.tabLabelActive]}>{tab.label}</Text>
                {badge > 0 && (
                  <View style={[styles.tabBadge, isActive && styles.tabBadgeActive]}>
                    <Text style={[styles.tabBadgeText, isActive && styles.tabBadgeTextActive]}>{badge}</Text>
                  </View>
                )}
                {isActive && <View style={styles.tabUnderline} />}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Tab content ── */}
        <View style={{ flex: 1 }}>
          {activeTab === 'rx' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
              <DoctorRxTab
                sessionId={id}
                prescriptions={prescriptions}
                onCreatePrescription={handleCreatePrescription}
              />
            </ScrollView>
          )}
          {activeTab === 'lab' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
              <DoctorLabTab
                labOrders={labOrders}
                onOrderLab={handleOrderLab}
              />
            </ScrollView>
          )}
          {activeTab === 'vitals' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
              <DoctorVitalsTab
                vitals={vitals}
                onRecord={handleRecordVitals}
              />
            </ScrollView>
          )}
          {activeTab === 'docs' && (
            <ScrollView contentContainerStyle={{ paddingBottom: 48 }} showsVerticalScrollIndicator={false}>
              <DoctorDocsTab reports={reports} />
            </ScrollView>
          )}
          {activeTab === 'ai' && (
            <DoctorAIChatTab
              sessionId={id}
              messages={aiMessages}
              onSend={(msg) => sendDoctorAiMessage(id, msg)}
            />
          )}
        </View>

        {/* ── Status change modal ── */}
        <Modal
          visible={statusMenuOpen}
          transparent
          animationType="fade"
          onRequestClose={() => setStatusMenuOpen(false)}
        >
          <TouchableOpacity
            style={styles.modalBackdrop}
            activeOpacity={1}
            onPress={() => setStatusMenuOpen(false)}
          >
            <View style={styles.statusMenu}>
              <Text style={styles.statusMenuTitle}>Change Session Status</Text>
              {STATUS_ACTIONS.map((action) => (
                <TouchableOpacity
                  key={action.status}
                  style={[styles.statusMenuItem, session.status === action.status && styles.statusMenuItemCurrent]}
                  onPress={async () => {
                    setStatusMenuOpen(false);
                    // TODO: call API — updateSessionStatus(sessionId, newStatus)
                    await updateSessionStatus(id, action.status);
                  }}
                >
                  <Text style={[styles.statusMenuItemText, { color: action.color }]}>{action.label}</Text>
                  {session.status === action.status && (
                    <Ionicons name="checkmark" size={16} color={action.color} />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </TouchableOpacity>
        </Modal>
      </View>
    </SafeAreaView>
  );
}

// ── Styles ────────────────────────────────────────────────────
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
  backBtn:        { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', marginTop: 2 },
  headerPatientRow:{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  patientAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  patientAvatarText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  patientName:       { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: 2 },
  patientMeta:       { fontSize: 11, color: 'rgba(255,255,255,0.8)' },
  statusBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusBtnText:  { fontSize: 10, fontWeight: '700' },
  complaintStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.primarySoft,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  complaintText:  { flex: 1, fontSize: 12, color: C.primary, fontWeight: '500' },
  visitBadge:     { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 8 },
  visitBadgeText: { fontSize: 10, fontWeight: '700' },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  tab:           { flex: 1, alignItems: 'center', paddingVertical: 10, position: 'relative', gap: 3 },
  tabActive:     {},
  tabLabel:      { fontSize: 11, fontWeight: '500', color: C.muted },
  tabLabelActive:{ color: C.primary, fontWeight: '700' },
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

  // Status modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  statusMenu: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    width: '100%',
    gap: 8,
  },
  statusMenuTitle:       { fontSize: 14, fontWeight: '800', color: C.text, marginBottom: 4 },
  statusMenuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
    borderBottomColor: C.divider,
  },
  statusMenuItemCurrent: { backgroundColor: C.divider, borderRadius: 8, paddingHorizontal: 8 },
  statusMenuItemText:    { fontSize: 14, fontWeight: '600' },
});

// ── Tab-shared styles ─────────────────────────────────────────
const ts = StyleSheet.create({
  tabPane:      { padding: 16, gap: 12 },
  emptyPane:    { alignItems: 'center', paddingTop: 40, gap: 10 },
  emptyPaneText:{ fontSize: 14, fontWeight: '600', color: C.sub },

  actionBtn: {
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
  actionBtnText: { fontSize: 14, fontWeight: '600', color: C.primary },

  // Form card
  formCard:  { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 16, gap: 8, borderWidth: 1, borderColor: C.border },
  formTitle: { fontSize: 15, fontWeight: '800', color: C.text, marginBottom: 4 },
  formLabel: { fontSize: 11, fontWeight: '600', color: C.sub, marginBottom: 2 },
  formRow:   { flexDirection: 'row', gap: 8 },
  formInput: {
    backgroundColor: C.divider,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: C.text,
    borderWidth: 1,
    borderColor: C.border,
  },
  formTextarea: { minHeight: 72, textAlignVertical: 'top' },
  formActions:  { flexDirection: 'row', gap: 10, marginTop: 4 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: C.divider,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: C.sub },
  saveBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: C.primary,
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },

  medBlock:       { backgroundColor: C.divider, borderRadius: 10, padding: 12, gap: 6 },
  medBlockHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  medBlockTitle:  { fontSize: 12, fontWeight: '700', color: C.sub },
  addMedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  addMedBtnText: { fontSize: 13, fontWeight: '600', color: C.info },

  pill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  pillActive:     { backgroundColor: C.primary, borderColor: C.primary },
  pillText:       { fontSize: 12, fontWeight: '500', color: C.sub },
  pillTextActive: { color: '#FFFFFF', fontWeight: '700' },

  rxIssuedCard:   { backgroundColor: '#F0FDF4', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: '#BBF7D0' },
  rxIssuedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  rxIssuedTitle:  { fontSize: 12, fontWeight: '700', color: C.text },
  rxGreenBadge:   { backgroundColor: '#DCFCE7', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 },
  rxGreenBadgeText:{ fontSize: 10, fontWeight: '700', color: '#15803D' },
  rxIssuedLine:   { fontSize: 13, color: C.text, lineHeight: 18 },
  rxFollowUp:     { fontSize: 11, color: C.info, marginTop: 6 },

  labOrderCard:   { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.border, gap: 8 },
  labTestName:    { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 2 },
  labDate:        { fontSize: 11, color: C.muted },
  labResultBlock: { backgroundColor: C.divider, borderRadius: 8, padding: 10 },

  vitalCard:      { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: C.border, gap: 8 },
  vitalDate:      { fontSize: 11, color: C.muted, fontWeight: '500' },
  vitalGrid:      { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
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
  vitalNotes:     { fontSize: 12, color: C.sub, fontStyle: 'italic' },

  // Document vault (read-only for doctor)
  docCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: C.border,
  },
  docIconWrap: { width: 44, height: 44, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  docName:     { fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 3 },
  docMeta:     { fontSize: 11, color: C.muted },

  // AI chat
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: C.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#BFDBFE',
  },
  disclaimerText:    { flex: 1, fontSize: 11, lineHeight: 15 },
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
});
