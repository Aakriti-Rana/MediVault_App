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
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MealType, AddMealRequest } from '@/types/diet';

interface AddMealModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (mealData: AddMealRequest) => Promise<void>;
  selectedDate: string;
}

const MEAL_TYPES: MealType[] = ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'];

export const AddMealModal = React.memo<AddMealModalProps>(
  ({ visible, onClose, onSubmit, selectedDate }) => {
    const [mealType, setMealType] = useState<MealType>('BREAKFAST');
    const [name, setName] = useState('');
    const [time, setTime] = useState('');
    const [calories, setCalories] = useState('');
    const [protein, setProtein] = useState('');
    const [carbs, setCarbs] = useState('');
    const [fat, setFat] = useState('');
    const [submitting, setSubmitting] = useState(false);

    const resetForm = () => {
      setMealType('BREAKFAST');
      setName('');
      setTime('');
      setCalories('');
      setProtein('');
      setCarbs('');
      setFat('');
    };

    const handleClose = () => {
      resetForm();
      onClose();
    };

    const validateForm = (): boolean => {
      if (!name.trim()) {
        Alert.alert('Validation Error', 'Please enter meal name');
        return false;
      }
      if (!time.trim()) {
        Alert.alert('Validation Error', 'Please enter meal time');
        return false;
      }
      if (!calories || isNaN(Number(calories)) || Number(calories) <= 0) {
        Alert.alert('Validation Error', 'Please enter valid calories');
        return false;
      }
      if (!protein || isNaN(Number(protein)) || Number(protein) < 0) {
        Alert.alert('Validation Error', 'Please enter valid protein amount');
        return false;
      }
      if (!carbs || isNaN(Number(carbs)) || Number(carbs) < 0) {
        Alert.alert('Validation Error', 'Please enter valid carbs amount');
        return false;
      }
      if (!fat || isNaN(Number(fat)) || Number(fat) < 0) {
        Alert.alert('Validation Error', 'Please enter valid fat amount');
        return false;
      }
      return true;
    };

    const handleSubmit = async () => {
      if (!validateForm()) return;

      try {
        setSubmitting(true);
        const mealData: AddMealRequest = {
          date: selectedDate,
          mealType,
          name: name.trim(),
          time: time.trim(),
          calories: Number(calories),
          protein: Number(protein),
          carbs: Number(carbs),
          fat: Number(fat),
        };

        await onSubmit(mealData);
        handleClose();
      } catch (error: any) {
        Alert.alert('Error', error.message || 'Failed to add meal');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <Modal visible={visible} animationType="slide" transparent onRequestClose={handleClose}>
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <Text style={styles.title}>Add Meal</Text>
              <TouchableOpacity onPress={handleClose} disabled={submitting}>
                <Ionicons name="close" size={28} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
              {/* Meal Type Selector */}
              <Text style={styles.label}>Meal Type</Text>
              <View style={styles.mealTypeRow}>
                {MEAL_TYPES.map((type) => (
                  <TouchableOpacity
                    key={type}
                    style={[
                      styles.mealTypeButton,
                      mealType === type && styles.mealTypeButtonActive,
                    ]}
                    onPress={() => setMealType(type)}
                  >
                    <Text
                      style={[
                        styles.mealTypeText,
                        mealType === type && styles.mealTypeTextActive,
                      ]}
                    >
                      {type}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Meal Name */}
              <Text style={styles.label}>Meal Name</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., Grilled chicken salad"
                placeholderTextColor="#94A3B8"
                value={name}
                onChangeText={setName}
              />

              {/* Time */}
              <Text style={styles.label}>Time</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 1:00 PM"
                placeholderTextColor="#94A3B8"
                value={time}
                onChangeText={setTime}
              />

              {/* Calories */}
              <Text style={styles.label}>Calories (kcal)</Text>
              <TextInput
                style={styles.input}
                placeholder="e.g., 350"
                placeholderTextColor="#94A3B8"
                value={calories}
                onChangeText={setCalories}
                keyboardType="numeric"
              />

              {/* Macros Row */}
              <Text style={styles.label}>Macronutrients (grams)</Text>
              <View style={styles.macrosRow}>
                <View style={styles.macroInput}>
                  <Text style={styles.macroLabel}>Protein</Text>
                  <TextInput
                    style={styles.macroField}
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                    value={protein}
                    onChangeText={setProtein}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.macroInput}>
                  <Text style={styles.macroLabel}>Carbs</Text>
                  <TextInput
                    style={styles.macroField}
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                    value={carbs}
                    onChangeText={setCarbs}
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.macroInput}>
                  <Text style={styles.macroLabel}>Fat</Text>
                  <TextInput
                    style={styles.macroField}
                    placeholder="0"
                    placeholderTextColor="#94A3B8"
                    value={fat}
                    onChangeText={setFat}
                    keyboardType="numeric"
                  />
                </View>
              </View>
            </ScrollView>

            <View style={styles.footer}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={handleClose}
                disabled={submitting}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.submitButton, submitting && styles.submitButtonDisabled]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.submitButtonText}>Add Meal</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

AddMealModal.displayName = 'AddMealModal';

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  container: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
  },
  content: {
    padding: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 8,
    marginTop: 16,
  },
  mealTypeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  mealTypeButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  mealTypeButtonActive: {
    backgroundColor: '#1B4F8A',
    borderColor: '#1B4F8A',
  },
  mealTypeText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  mealTypeTextActive: {
    color: '#FFFFFF',
  },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontSize: 15,
    color: '#1E293B',
  },
  macrosRow: {
    flexDirection: 'row',
    gap: 12,
  },
  macroInput: {
    flex: 1,
  },
  macroLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
    marginBottom: 6,
  },
  macroField: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1E293B',
    textAlign: 'center',
  },
  footer: {
    flexDirection: 'row',
    padding: 20,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748B',
  },
  submitButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: '#1B4F8A',
    alignItems: 'center',
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});

export default AddMealModal;
