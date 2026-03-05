import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

const C = {
  bg:         '#F8FAFC',
  surface:    '#FFFFFF',
  primary:    '#1B4F8A',
  text:       '#0F172A',
  sub:        '#475569',
  muted:      '#94A3B8',
  border:     '#E2E8F0',
  divider:    '#F1F5F9',
  urgent:     '#B91C1C',
  urgentSoft: '#FEF2F2',
};

export interface NewSessionModalProps {
  visible: boolean;
  onClose: () => void;
  onCreate: (complaint: string, type: 'ROUTINE' | 'URGENT') => Promise<void>;
}

export function NewSessionModal({ visible, onClose, onCreate }: NewSessionModalProps) {
  const [complaint, setComplaint] = useState('');
  const [type, setType] = useState<'ROUTINE' | 'URGENT'>('ROUTINE');
  const [busy, setBusy] = useState(false);

  const handleSubmit = async () => {
    if (!complaint.trim()) return;
    setBusy(true);
    try {
      await onCreate(complaint.trim(), type);
      setComplaint('');
      setType('ROUTINE');
      onClose();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalSheet}>
          {/* Handle */}
          <View style={styles.modalHandle} />

          <Text style={styles.modalTitle}>Start New Session</Text>
          <Text style={styles.modalSubtitle}>
            Describe your main complaint. A doctor will be assigned to this session.
          </Text>

          {/* Chief complaint input */}
          <Text style={styles.fieldLabel}>Chief Complaint *</Text>
          <TextInput
            style={styles.textArea}
            placeholder="E.g. Chest pain on exertion for the past 2 weeks…"
            placeholderTextColor={C.muted}
            value={complaint}
            onChangeText={setComplaint}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            maxLength={280}
          />
          <Text style={styles.charCount}>{complaint.length}/280</Text>

          {/* Session type */}
          <Text style={styles.fieldLabel}>Session Type</Text>
          <View style={styles.typePicker}>
            {(['ROUTINE', 'URGENT'] as const).map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.typeOption, type === t && styles.typeOptionActive]}
                onPress={() => setType(t)}
              >
                <Ionicons
                  name={t === 'ROUTINE' ? 'calendar-outline' : 'alert-circle-outline'}
                  size={16}
                  color={type === t ? C.primary : C.sub}
                />
                <Text style={[styles.typeOptionText, type === t && styles.typeOptionTextActive]}>
                  {t}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {type === 'URGENT' && (
            <View style={styles.urgentNote}>
              <Ionicons name="information-circle-outline" size={14} color={C.urgent} />
              <Text style={styles.urgentNoteText}>
                Urgent sessions are prioritised for faster doctor assignment.
              </Text>
            </View>
          )}

          {/* Actions */}
          <View style={styles.modalActions}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={busy}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.submitBtn,
                (!complaint.trim() || busy) && styles.submitBtnDisabled,
              ]}
              onPress={handleSubmit}
              disabled={!complaint.trim() || busy}
            >
              <Text style={styles.submitBtnText}>{busy ? 'Creating…' : 'Create Session'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalSheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: C.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalTitle:    { fontSize: 18, fontWeight: '700', color: C.text, marginBottom: 6 },
  modalSubtitle: { fontSize: 13, color: C.sub, lineHeight: 18, marginBottom: 20 },
  fieldLabel:    { fontSize: 12, fontWeight: '600', color: C.sub, marginBottom: 6, letterSpacing: 0.4 },
  textArea: {
    backgroundColor: C.divider,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: C.text,
    minHeight: 80,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 4,
  },
  charCount: { fontSize: 11, color: C.muted, textAlign: 'right', marginBottom: 16 },
  typePicker: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  typeOptionActive:     { borderColor: C.primary, backgroundColor: '#EFF6FF' },
  typeOptionText:       { fontSize: 13, fontWeight: '600', color: C.sub },
  typeOptionTextActive: { color: C.primary },
  urgentNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: C.urgentSoft,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  urgentNoteText: { flex: 1, fontSize: 12, color: C.urgent, lineHeight: 16 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: C.border,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: C.sub },
  submitBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: C.primary,
    alignItems: 'center',
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});

export default NewSessionModal;
