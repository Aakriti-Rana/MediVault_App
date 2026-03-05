/**
 * AddReminderModal
 * Production-level modal for adding / editing a medicine reminder.
 * Supports: frequency presets, dynamic time inputs, lead-time selection.
 */
import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FrequencyKey, Reminder } from '@/context/RemindersContext';

// ─── Constants ────────────────────────────────────────────────────────────

const FREQUENCY_OPTIONS: { key: FrequencyKey; label: string; count: number; defaultTimes: string[] }[] = [
  { key: 'once',    label: 'Once Daily',      count: 1, defaultTimes: ['08:00'] },
  { key: 'twice',   label: 'Twice Daily',     count: 2, defaultTimes: ['08:00', '20:00'] },
  { key: 'thrice',  label: '3 Times Daily',   count: 3, defaultTimes: ['08:00', '14:00', '20:00'] },
  { key: 'every6h', label: 'Every 6 Hours',   count: 4, defaultTimes: ['06:00', '12:00', '18:00', '00:00'] },
  { key: 'custom',  label: 'Custom',          count: 0, defaultTimes: ['08:00'] },
];

const LEAD_TIME_OPTIONS: { label: string; value: number }[] = [
  { label: 'None',    value: 0 },
  { label: '5 min',  value: 5 },
  { label: '10 min', value: 10 },
  { label: '15 min', value: 15 },
  { label: '30 min', value: 30 },
  { label: '1 hr',   value: 60 },
];

// ─── Props ────────────────────────────────────────────────────────────────

interface Props {
  visible: boolean;
  onClose: () => void;
  onSave: (reminder: Omit<Reminder, 'id'>) => void;
  editingReminder?: Reminder | null; // pass to pre-fill for editing
}

// ─── Helpers ──────────────────────────────────────────────────────────────

function validateTime(t: string): boolean {
  return /^\d{2}:\d{2}$/.test(t) && parseInt(t.split(':')[0]) < 24 && parseInt(t.split(':')[1]) < 60;
}

// ─── Component ────────────────────────────────────────────────────────────

export function AddReminderModal({ visible, onClose, onSave, editingReminder }: Props) {
  const [medicineName, setMedicineName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequencyKey, setFrequencyKey] = useState<FrequencyKey>('once');
  const [times, setTimes] = useState(['08:00']);
  const [leadTime, setLeadTime] = useState(15);
  const [errors, setErrors] = useState<{ name?: string; times?: string[] }>({});

  // Pre-fill when editing
  useEffect(() => {
    if (visible && editingReminder) {
      setMedicineName(editingReminder.medicineName);
      setDosage(editingReminder.dosage);
      setFrequencyKey(editingReminder.frequencyKey ?? 'custom');
      setTimes(editingReminder.times);
      setLeadTime(editingReminder.leadTime ?? 15);
    } else if (visible && !editingReminder) {
      setMedicineName('');
      setDosage('');
      setFrequencyKey('once');
      setTimes(['08:00']);
      setLeadTime(15);
      setErrors({});
    }
  }, [visible, editingReminder]);

  // When frequency preset changes, apply default times
  const handleFrequencyChange = (key: FrequencyKey) => {
    setFrequencyKey(key);
    const opt = FREQUENCY_OPTIONS.find((o) => o.key === key)!;
    if (key !== 'custom') {
      setTimes(opt.defaultTimes);
    }
    setErrors({});
  };

  const updateTime = (index: number, value: string) => {
    setTimes((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  const addCustomTime = () => {
    setTimes((prev) => [...prev, '08:00']);
  };

  const removeTime = (index: number) => {
    if (times.length <= 1) return;
    setTimes((prev) => prev.filter((_, i) => i !== index));
  };

  const validate = (): boolean => {
    const errs: typeof errors = {};
    if (!medicineName.trim()) errs.name = 'Medicine name is required.';
    const timeErrs = times.map((t) => (validateTime(t) ? '' : 'Use HH:MM format (e.g. 08:30)'));
    if (timeErrs.some(Boolean)) errs.times = timeErrs;
    setErrors(errs);
    return !errs.name && !timeErrs.some(Boolean);
  };

  const handleSave = () => {
    if (!validate()) return;
    const opt = FREQUENCY_OPTIONS.find((o) => o.key === frequencyKey)!;
    onSave({
      medicineName: medicineName.trim(),
      dosage: dosage.trim(),
      frequencyKey,
      frequency: opt.label,
      times: times.map((t) => t.trim()),
      leadTime,
      enabled: true,
      sessionId: '',
      doctorName: '',
    });
    onClose();
  };

  const selectedFreq = FREQUENCY_OPTIONS.find((o) => o.key === frequencyKey)!;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.sheet}>
          {/* ── Header ────────────────────────────── */}
          <View style={styles.sheetHeader}>
            <View>
              <Text style={styles.sheetTitle}>
                {editingReminder ? 'Edit Reminder' : 'Add Medicine Reminder'}
              </Text>
              <Text style={styles.sheetSub}>Schedule your daily medication</Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <Ionicons name="close" size={22} color="#64748B" />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

            {/* ── Medicine Name ──────────────────── */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Medicine Name <Text style={styles.required}>*</Text></Text>
              <View style={[styles.inputRow, errors.name && styles.inputError]}>
                <Ionicons name="medical-outline" size={16} color="#64748B" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.input}
                  value={medicineName}
                  onChangeText={(v) => { setMedicineName(v); setErrors((e) => ({ ...e, name: undefined })); }}
                  placeholder="e.g. Metformin, Aspirin…"
                  placeholderTextColor="#94A3B8"
                  autoFocus
                />
              </View>
              {errors.name && <Text style={styles.errorText}>{errors.name}</Text>}
            </View>

            {/* ── Dose ──────────────────────────── */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Dose <Text style={styles.optional}>(optional)</Text></Text>
              <View style={styles.inputRow}>
                <Ionicons name="flask-outline" size={16} color="#64748B" style={{ marginRight: 8 }} />
                <TextInput
                  style={styles.input}
                  value={dosage}
                  onChangeText={setDosage}
                  placeholder="e.g. 500mg, 1 tablet"
                  placeholderTextColor="#94A3B8"
                />
              </View>
            </View>

            {/* ── Frequency ─────────────────────── */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>How often?</Text>
              <View style={styles.chipRow}>
                {FREQUENCY_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.chip, frequencyKey === opt.key && styles.chipActive]}
                    onPress={() => handleFrequencyChange(opt.key)}
                  >
                    <Text style={[styles.chipText, frequencyKey === opt.key && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* ── Times ─────────────────────────── */}
            <View style={styles.fieldGroup}>
              <View style={styles.fieldLabelRow}>
                <Text style={styles.fieldLabel}>
                  {frequencyKey === 'custom' ? 'Times' : `Times (${selectedFreq.count})`}
                </Text>
                {frequencyKey === 'custom' && (
                  <TouchableOpacity style={styles.addTimeBtn} onPress={addCustomTime}>
                    <Ionicons name="add-circle-outline" size={15} color="#1B4F8A" />
                    <Text style={styles.addTimeBtnText}>Add time</Text>
                  </TouchableOpacity>
                )}
              </View>

              {times.map((t, i) => (
                <View key={i} style={styles.timeRow}>
                  <View style={[styles.timeInputWrap, errors.times?.[i] && styles.inputError]}>
                    <Ionicons name="time-outline" size={15} color="#64748B" style={{ marginRight: 6 }} />
                    <TextInput
                      style={styles.timeInput}
                      value={t}
                      onChangeText={(v) => updateTime(i, v)}
                      placeholder="HH:MM"
                      placeholderTextColor="#94A3B8"
                      maxLength={5}
                      keyboardType="numbers-and-punctuation"
                    />
                  </View>
                  {errors.times?.[i] ? (
                    <Text style={[styles.errorText, { flex: 1, marginLeft: 8 }]}>{errors.times[i]}</Text>
                  ) : (
                    <Text style={styles.timeLabel}>
                      {i === 0 ? 'Morning' : i === 1 ? 'Evening' : i === 2 ? 'Night' : `Dose ${i + 1}`}
                    </Text>
                  )}
                  {frequencyKey === 'custom' && times.length > 1 && (
                    <TouchableOpacity onPress={() => removeTime(i)} style={styles.removeTimeBtn}>
                      <Ionicons name="close-circle" size={18} color="#CBD5E1" />
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </View>

            {/* ── Lead Time ─────────────────────── */}
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Remind me before</Text>
              <View style={styles.chipRow}>
                {LEAD_TIME_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    style={[styles.chip, leadTime === opt.value && styles.chipActive]}
                    onPress={() => setLeadTime(opt.value)}
                  >
                    <Text style={[styles.chipText, leadTime === opt.value && styles.chipTextActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {leadTime > 0 && (
                <View style={styles.leadTimePreview}>
                  <Ionicons name="information-circle-outline" size={13} color="#0369A1" />
                  <Text style={styles.leadTimePreviewText}>
                    You'll get a heads-up {leadTime === 60 ? '1 hour' : `${leadTime} min`} before each dose.
                  </Text>
                </View>
              )}
            </View>

          </ScrollView>

          {/* ── Footer Buttons ────────────────── */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Ionicons name="checkmark" size={17} color="#FFFFFF" />
              <Text style={styles.saveBtnText}>
                {editingReminder ? 'Save Changes' : 'Add Reminder'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15,23,42,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 24,
    elevation: 20,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  sheetSub: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fieldGroup: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  required: { color: '#EF4444' },
  optional: { color: '#94A3B8', fontWeight: '400' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 12 : 0,
    backgroundColor: '#FAFAFA',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#0F172A',
    paddingVertical: Platform.OS === 'android' ? 10 : 0,
    outlineStyle: 'none',
  } as any,
  errorText: {
    fontSize: 11,
    color: '#EF4444',
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    backgroundColor: '#F8FAFC',
  },
  chipActive: {
    backgroundColor: '#1B4F8A',
    borderColor: '#1B4F8A',
  },
  chipText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#475569',
  },
  chipTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  timeInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: Platform.OS === 'ios' ? 10 : 0,
    backgroundColor: '#FAFAFA',
    width: 110,
  },
  timeInput: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    letterSpacing: 1.5,
    paddingVertical: Platform.OS === 'android' ? 8 : 0,
    outlineStyle: 'none',
  } as any,
  timeLabel: {
    fontSize: 12,
    color: '#94A3B8',
    flex: 1,
  },
  removeTimeBtn: {
    padding: 2,
  },
  addTimeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  addTimeBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1B4F8A',
  },
  leadTimePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 8,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 8,
  },
  leadTimePreviewText: {
    fontSize: 12,
    color: '#0369A1',
    flex: 1,
  },
  footer: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 20,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  saveBtn: {
    flex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    borderRadius: 12,
    backgroundColor: '#1B4F8A',
  },
  saveBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
