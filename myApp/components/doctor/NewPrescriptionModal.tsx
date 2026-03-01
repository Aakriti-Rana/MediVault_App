import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NewPrescriptionData } from '@/types/doctor';

interface NewPrescriptionModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (data: NewPrescriptionData) => Promise<void>;
}

interface MedicineForm {
  name: string;
  dose: string;
  frequency: string;
  duration: string;
  route: string;
}

const FREQUENCIES = ['OD', 'BD', 'TDS', 'QID', 'SOS', 'Weekly'];
const ROUTES = ['Oral', 'IV', 'IM', 'Topical', 'Inhaled', 'Sublingual'];

export default function NewPrescriptionModal({
  visible,
  onClose,
  onSave,
}: NewPrescriptionModalProps) {
  const [saving, setSaving] = useState(false);
  const [medicines, setMedicines] = useState<MedicineForm[]>([
    { name: '', dose: '', frequency: 'OD', duration: '', route: 'Oral' },
  ]);

  const [showFrequencyPicker, setShowFrequencyPicker] = useState<number | null>(null);
  const [showRoutePicker, setShowRoutePicker] = useState<number | null>(null);

  const handleAddMedicine = () => {
    setMedicines([
      ...medicines,
      { name: '', dose: '', frequency: 'OD', duration: '', route: 'Oral' },
    ]);
  };

  const handleRemoveMedicine = (index: number) => {
    if (medicines.length === 1) return;
    setMedicines(medicines.filter((_, i) => i !== index));
  };

  const handleUpdateMedicine = (
    index: number,
    field: keyof MedicineForm,
    value: string
  ) => {
    const updated = [...medicines];
    updated[index][field] = value;
    setMedicines(updated);
  };

  const handleSave = async () => {
    // Validate
    const validMedicines = medicines.filter((m) => m.name.trim() !== '');
    if (validMedicines.length === 0) {
      alert('Please add at least one medicine');
      return;
    }

    setSaving(true);
    try {
      await onSave({ medicines: validMedicines });
      // Reset form
      setMedicines([
        { name: '', dose: '', frequency: 'OD', duration: '', route: 'Oral' },
      ]);
    } catch (error) {
      // Error handled in parent
    } finally {
      setSaving(false);
    }
  };

  const canSave = medicines.some((m) => m.name.trim() !== '');

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>New Prescription</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.modalBody}
            contentContainerStyle={styles.modalBodyContent}
            showsVerticalScrollIndicator={false}
          >
            {medicines.map((medicine, index) => (
              <View key={index} style={styles.medicineForm}>
                {medicines.length > 1 && (
                  <TouchableOpacity
                    style={styles.removeButton}
                    onPress={() => handleRemoveMedicine(index)}
                  >
                    <Ionicons name="close-circle" size={24} color="#B91C1C" />
                  </TouchableOpacity>
                )}

                {/* Medicine Name */}
                <TextInput
                  style={[styles.input, styles.inputFocused]}
                  placeholder="Medicine name"
                  placeholderTextColor="#9CA3AF"
                  value={medicine.name}
                  onChangeText={(text) => handleUpdateMedicine(index, 'name', text)}
                  autoCapitalize="words"
                />

                {/* Dose and Frequency */}
                <View style={styles.inputRow}>
                  <TextInput
                    style={[styles.input, styles.inputHalf]}
                    placeholder="Dose (e.g. 500mg)"
                    placeholderTextColor="#9CA3AF"
                    value={medicine.dose}
                    onChangeText={(text) => handleUpdateMedicine(index, 'dose', text)}
                  />
                  <TouchableOpacity
                    style={[styles.input, styles.inputHalf, styles.pickerButton]}
                    onPress={() =>
                      setShowFrequencyPicker(
                        showFrequencyPicker === index ? null : index
                      )
                    }
                  >
                    <Text style={styles.pickerText}>{medicine.frequency}</Text>
                    <Ionicons name="chevron-down" size={16} color="#6B7280" />
                  </TouchableOpacity>
                </View>

                {/* Frequency Picker */}
                {showFrequencyPicker === index && (
                  <View style={styles.pickerContainer}>
                    {FREQUENCIES.map((freq) => (
                      <TouchableOpacity
                        key={freq}
                        style={styles.pickerItem}
                        onPress={() => {
                          handleUpdateMedicine(index, 'frequency', freq);
                          setShowFrequencyPicker(null);
                        }}
                      >
                        <Text style={styles.pickerItemText}>{freq}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Duration and Route */}
                <View style={styles.inputRow}>
                  <TextInput
                    style={[styles.input, styles.inputHalf]}
                    placeholder="Duration (e.g. 7 days)"
                    placeholderTextColor="#9CA3AF"
                    value={medicine.duration}
                    onChangeText={(text) =>
                      handleUpdateMedicine(index, 'duration', text)
                    }
                  />
                  <TouchableOpacity
                    style={[styles.input, styles.inputHalf, styles.pickerButton]}
                    onPress={() =>
                      setShowRoutePicker(showRoutePicker === index ? null : index)
                    }
                  >
                    <Text style={styles.pickerText}>{medicine.route}</Text>
                    <Ionicons name="chevron-down" size={16} color="#6B7280" />
                  </TouchableOpacity>
                </View>

                {/* Route Picker */}
                {showRoutePicker === index && (
                  <View style={styles.pickerContainer}>
                    {ROUTES.map((route) => (
                      <TouchableOpacity
                        key={route}
                        style={styles.pickerItem}
                        onPress={() => {
                          handleUpdateMedicine(index, 'route', route);
                          setShowRoutePicker(null);
                        }}
                      >
                        <Text style={styles.pickerItemText}>{route}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
              </View>
            ))}

            {/* Add Medicine Button */}
            <TouchableOpacity
              style={styles.addButton}
              onPress={handleAddMedicine}
            >
              <Text style={styles.addButtonText}>Add Medicine</Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Save Button */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[styles.saveButton, !canSave && styles.saveButtonDisabled]}
              onPress={handleSave}
              disabled={!canSave || saving}
            >
              {saving ? (
                <Text style={styles.saveButtonText}>Saving...</Text>
              ) : (
                <Text style={styles.saveButtonText}>Save Prescription</Text>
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
  medicineForm: {
    marginBottom: 20,
    position: 'relative',
  },
  removeButton: {
    position: 'absolute',
    top: -10,
    right: -10,
    zIndex: 10,
  },
  input: {
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1F2937',
    backgroundColor: '#FFFFFF',
    marginBottom: 12,
  },
  inputFocused: {
    borderColor: '#1B4F8A',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 12,
  },
  inputHalf: {
    flex: 1,
  },
  pickerButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pickerText: {
    fontSize: 15,
    color: '#1F2937',
  },
  pickerContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pickerItem: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#E5E7EB',
  },
  pickerItemText: {
    fontSize: 15,
    color: '#1F2937',
  },
  addButton: {
    borderWidth: 1.5,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  addButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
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
