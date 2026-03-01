import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { OrderLabsData } from '@/types/doctor';

interface OrderLabModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (data: OrderLabsData) => Promise<void>;
}

const LAB_TESTS = [
  'Complete Blood Count',
  'Lipid Profile',
  'Thyroid Panel',
  'HbA1c',
  'Liver Function Test',
  'Kidney Function Test',
  'Blood Glucose',
  'Electrolytes',
  'Vitamin D',
  'Vitamin B12',
];

const PRIORITIES: Array<'ROUTINE' | 'URGENT' | 'STAT'> = ['ROUTINE', 'URGENT', 'STAT'];

export default function OrderLabModal({
  visible,
  onClose,
  onSave,
}: OrderLabModalProps) {
  const [selectedTests, setSelectedTests] = useState<string[]>([]);
  const [priority, setPriority] = useState<'ROUTINE' | 'URGENT' | 'STAT'>('ROUTINE');
  const [saving, setSaving] = useState(false);

  const toggleTest = (test: string) => {
    if (selectedTests.includes(test)) {
      setSelectedTests(selectedTests.filter((t) => t !== test));
    } else {
      setSelectedTests([...selectedTests, test]);
    }
  };

  const handleSave = async () => {
    if (selectedTests.length === 0) {
      alert('Please select at least one test');
      return;
    }

    setSaving(true);
    try {
      await onSave({ tests: selectedTests, priority });
      // Reset form
      setSelectedTests([]);
      setPriority('ROUTINE');
    } catch (error) {
      // Error handled in parent
    } finally {
      setSaving(false);
    }
  };

  const handleClose = () => {
    setSelectedTests([]);
    setPriority('ROUTINE');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={handleClose}
        />
        <View style={styles.modalContent}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Order Lab Tests</Text>
            <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.modalBody}
            contentContainerStyle={styles.modalBodyContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Test Checklist */}
            {LAB_TESTS.map((test) => {
              const isSelected = selectedTests.includes(test);

              return (
                <TouchableOpacity
                  key={test}
                  style={styles.checkboxRow}
                  onPress={() => toggleTest(test)}
                >
                  <View
                    style={[
                      styles.checkbox,
                      isSelected && styles.checkboxChecked,
                    ]}
                  >
                    {isSelected && (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    )}
                  </View>
                  <Text style={styles.testName}>{test}</Text>
                </TouchableOpacity>
              );
            })}

            {/* Priority Selector */}
            <View style={styles.prioritySection}>
              <Text style={styles.priorityLabel}>Priority</Text>
              <View style={styles.priorityButtons}>
                {PRIORITIES.map((p) => (
                  <TouchableOpacity
                    key={p}
                    style={[
                      styles.priorityButton,
                      priority === p && styles.priorityButtonActive,
                    ]}
                    onPress={() => setPriority(p)}
                  >
                    <Text
                      style={[
                        styles.priorityButtonText,
                        priority === p && styles.priorityButtonTextActive,
                      ]}
                    >
                      {p}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>

          {/* Order Button */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={[
                styles.orderButton,
                selectedTests.length === 0 && styles.orderButtonDisabled,
              ]}
              onPress={handleSave}
              disabled={selectedTests.length === 0 || saving}
            >
              {saving ? (
                <Text style={styles.orderButtonText}>Ordering...</Text>
              ) : (
                <Text style={styles.orderButtonText}>
                  Order {selectedTests.length} Test{selectedTests.length !== 1 ? 's' : ''}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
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
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#D1D5DB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#1B4F8A',
    borderColor: '#1B4F8A',
  },
  testName: {
    fontSize: 15,
    color: '#1F2937',
    flex: 1,
  },
  prioritySection: {
    marginTop: 24,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  priorityLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
    marginBottom: 12,
  },
  priorityButtons: {
    flexDirection: 'row',
    gap: 10,
  },
  priorityButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    alignItems: 'center',
  },
  priorityButtonActive: {
    backgroundColor: '#1B4F8A',
  },
  priorityButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#6B7280',
  },
  priorityButtonTextActive: {
    color: '#FFFFFF',
  },
  modalFooter: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  orderButton: {
    backgroundColor: '#1B4F8A',
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  orderButtonDisabled: {
    backgroundColor: '#CBD5E1',
  },
  orderButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
