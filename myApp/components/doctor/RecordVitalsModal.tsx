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
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RecordVitalsData } from '@/types/doctor';

interface RecordVitalsModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (data: RecordVitalsData) => Promise<void>;
}

export default function RecordVitalsModal({
  visible,
  onClose,
  onSave,
}: RecordVitalsModalProps) {
  const [temp, setTemp] = useState('');
  const [pulse, setPulse] = useState('');
  const [bpSystolic, setBpSystolic] = useState('');
  const [bpDiastolic, setBpDiastolic] = useState('');
  const [spo2, setSpo2] = useState('');
  const [weight, setWeight] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const data: RecordVitalsData = {};

    if (temp) data.temp = parseFloat(temp);
    if (pulse) data.pulse = parseInt(pulse);
    if (bpSystolic) data.bpSystolic = parseInt(bpSystolic);
    if (bpDiastolic) data.bpDiastolic = parseInt(bpDiastolic);
    if (spo2) data.spo2 = parseInt(spo2);
    if (weight) data.weight = parseFloat(weight);

    if (Object.keys(data).length === 0) {
      alert('Please enter at least one vital');
      return;
    }

    setSaving(true);
    try {
      await onSave(data);
      // Reset form
      setTemp('');
      setPulse('');
      setBpSystolic('');
      setBpDiastolic('');
      setSpo2('');
      setWeight('');
    } catch (error) {
      // Error handled in parent
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setTemp('');
    setPulse('');
    setBpSystolic('');
    setBpDiastolic('');
    setSpo2('');
    setWeight('');
    onClose();
  };

  const hasInput =
    temp || pulse || bpSystolic || bpDiastolic || spo2 || weight;

  const handleIncrement = (
    value: string,
    setter: (v: string) => void,
    step: number = 1
  ) => {
    const current = parseFloat(value) || 0;
    setter((current + step).toString());
  };

  const handleDecrement = (
    value: string,
    setter: (v: string) => void,
    step: number = 1
  ) => {
    const current = parseFloat(value) || 0;
    if (current - step >= 0) {
      setter((current - step).toString());
    }
  };

  const renderNumericInput = (
    label: string,
    value: string,
    setter: (v: string) => void,
    step: number = 1
  ) => (
    <View style={styles.inputGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.numericInputContainer}>
        <TextInput
          style={styles.numericInput}
          value={value}
          onChangeText={setter}
          keyboardType="numeric"
          placeholder="--"
          placeholderTextColor="#CBD5E1"
        />
        <View style={styles.steppers}>
          <TouchableOpacity
            style={styles.stepper}
            onPress={() => handleIncrement(value, setter, step)}
          >
            <Ionicons name="chevron-up" size={16} color="#6B7280" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.stepper}
            onPress={() => handleDecrement(value, setter, step)}
          >
            <Ionicons name="chevron-down" size={16} color="#6B7280" />
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={handleClose}
        />
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Record Vitals</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.modalBody}
            contentContainerStyle={styles.modalBodyContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Row 1: Temp and Pulse */}
            <View style={styles.inputRow}>
              {renderNumericInput('Temp (°F)', temp, setTemp, 0.1)}
              {renderNumericInput('Pulse (bpm)', pulse, setPulse, 1)}
            </View>

            {/* Row 2: BP Systolic and BP Diastolic */}
            <View style={styles.inputRow}>
              {renderNumericInput('BP Systolic', bpSystolic, setBpSystolic, 1)}
              {renderNumericInput('BP Diastolic', bpDiastolic, setBpDiastolic, 1)}
            </View>

            {/* Row 3: SpO2 and Weight */}
            <View style={styles.inputRow}>
              {renderNumericInput('SpO₂ (%)', spo2, setSpo2, 1)}
              {renderNumericInput('Weight (kg)', weight, setWeight, 0.1)}
            </View>
          </ScrollView>

          {/* Save Button */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[
                styles.saveButton,
                !hasInput && styles.saveButtonDisabled,
              ]}
              onPress={handleSave}
              disabled={!hasInput || saving}
            >
              {saving ? (
                <Text style={styles.saveButtonText}>Saving...</Text>
              ) : (
                <Text style={styles.saveButtonText}>Save Vitals</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  closeButton: {
    position: 'absolute',
    right: 20,
  },
  modalBody: {
    flex: 1,
  },
  modalBodyContent: {
    paddingHorizontal: 20,
    paddingVertical: 20,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  inputGroup: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    color: '#6B7280',
    marginBottom: 8,
    fontWeight: '500',
  },
  numericInputContainer: {
    flexDirection: 'row',
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    overflow: 'hidden',
  },
  numericInput: {
    flex: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1F2937',
  },
  steppers: {
    borderLeftWidth: 1,
    borderLeftColor: '#E5E7EB',
  },
  stepper: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#F9FAFB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  saveButton: {
    backgroundColor: '#1B4F8A',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#CBD5E1',
  },
  saveButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
