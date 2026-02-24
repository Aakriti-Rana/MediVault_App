import React, { useState, useEffect } from 'react';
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
import { LinearGradient } from 'expo-linear-gradient';
import {
  PatientProfile,
  UpdateProfilePayload,
  Gender,
  MaritalStatus,
  BloodGroup,
} from '@/types/profile';

interface EditProfileModalProps {
  visible: boolean;
  onClose: () => void;
  profile: PatientProfile;
  onSubmit: (data: UpdateProfilePayload) => Promise<void>;
}

const GENDER_OPTIONS: Gender[] = ['Male', 'Female', 'Other'];
const MARITAL_STATUS_OPTIONS: MaritalStatus[] = ['Single', 'Married', 'Divorced', 'Widowed'];
const BLOOD_GROUP_OPTIONS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const EditProfileModal = React.memo<EditProfileModalProps>(
  ({ visible, onClose, profile, onSubmit }) => {
    const [firstName, setFirstName] = useState('');
    const [lastName, setLastName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [dateOfBirth, setDateOfBirth] = useState('');
    const [gender, setGender] = useState<Gender>('Female');
    const [maritalStatus, setMaritalStatus] = useState<MaritalStatus>('Single');
    const [height, setHeight] = useState('');
    const [weight, setWeight] = useState('');
    const [bloodGroup, setBloodGroup] = useState<BloodGroup>('B+');
    const [allergens, setAllergens] = useState<string[]>([]);
    const [allergenInput, setAllergenInput] = useState('');
    const [address, setAddress] = useState('');
    const [emergencyContactName, setEmergencyContactName] = useState('');
    const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
      if (profile) {
        setFirstName(profile.firstName);
        setLastName(profile.lastName);
        setPhone(profile.phone);
        setEmail(profile.email);
        setDateOfBirth(profile.dateOfBirth);
        setGender(profile.gender);
        setMaritalStatus(profile.maritalStatus);
        setHeight(profile.height.toString());
        setWeight(profile.weight.toString());
        setBloodGroup(profile.bloodGroup);
        setAllergens(profile.allergens);
        setAddress(profile.address);
        setEmergencyContactName(profile.emergencyContactName);
        setEmergencyContactPhone(profile.emergencyContactPhone);
      }
    }, [profile, visible]);

    const handleAddAllergen = () => {
      const trimmed = allergenInput.trim();
      if (trimmed && !allergens.includes(trimmed)) {
        setAllergens([...allergens, trimmed]);
        setAllergenInput('');
      }
    };

    const handleRemoveAllergen = (allergen: string) => {
      setAllergens(allergens.filter((a) => a !== allergen));
    };

    const validateForm = (): boolean => {
      if (!firstName.trim() || !lastName.trim()) {
        Alert.alert('Validation Error', 'Please enter your full name');
        return false;
      }
      if (!phone.trim() || phone.length < 10) {
        Alert.alert('Validation Error', 'Please enter a valid phone number');
        return false;
      }
      if (!email.trim() || !email.includes('@')) {
        Alert.alert('Validation Error', 'Please enter a valid email address');
        return false;
      }
      if (!height || isNaN(Number(height)) || Number(height) <= 0) {
        Alert.alert('Validation Error', 'Please enter valid height');
        return false;
      }
      if (!weight || isNaN(Number(weight)) || Number(weight) <= 0) {
        Alert.alert('Validation Error', 'Please enter valid weight');
        return false;
      }
      return true;
    };

    const handleSubmit = async () => {
      if (!validateForm()) return;

      try {
        setSubmitting(true);
        const payload: UpdateProfilePayload = {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          phone: phone.trim(),
          email: email.trim(),
          dateOfBirth,
          gender,
          maritalStatus,
          height: Number(height),
          weight: Number(weight),
          bloodGroup,
          allergens,
          address: address.trim(),
          emergencyContactName: emergencyContactName.trim(),
          emergencyContactPhone: emergencyContactPhone.trim(),
        };

        await onSubmit(payload);
        Alert.alert('Success', 'Profile updated successfully');
        onClose();
      } catch (error: any) {
        Alert.alert('Error', error.message || 'Failed to update profile');
      } finally {
        setSubmitting(false);
      }
    };

    return (
      <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
        <KeyboardAvoidingView
          style={styles.overlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <View style={styles.container}>
            <View style={styles.header}>
              <Text style={styles.title}>Edit Profile</Text>
              <TouchableOpacity onPress={onClose} disabled={submitting}>
                <Ionicons name="close" size={28} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
              {/* Name Fields */}
              <View style={styles.row}>
                <View style={styles.halfField}>
                  <Text style={styles.label}>First Name</Text>
                  <TextInput
                    style={styles.input}
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="First name"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
                <View style={styles.halfField}>
                  <Text style={styles.label}>Last Name</Text>
                  <TextInput
                    style={styles.input}
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder="Last name"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>

              {/* Contact */}
              <Text style={styles.label}>Phone</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="Phone number"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
              />

              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Email address"
                placeholderTextColor="#94A3B8"
                keyboardType="email-address"
                autoCapitalize="none"
              />

              {/* Date of Birth */}
              <Text style={styles.label}>Date of Birth</Text>
              <TextInput
                style={styles.input}
                value={dateOfBirth}
                onChangeText={setDateOfBirth}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#94A3B8"
              />

              {/* Gender */}
              <Text style={styles.label}>Gender</Text>
              <View style={styles.pillGroup}>
                {GENDER_OPTIONS.map((option) => (
                  <TouchableOpacity
                    key={option}
                    style={[styles.pill, gender === option && styles.pillActive]}
                    onPress={() => setGender(option)}
                  >
                    <Text style={[styles.pillText, gender === option && styles.pillTextActive]}>
                      {option}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Marital Status */}
              <Text style={styles.label}>Marital Status</Text>
              <View style={styles.pillGroup}>
                {MARITAL_STATUS_OPTIONS.map((option) => (
                  <TouchableOpacity
                    key={option}
                    style={[styles.pill, maritalStatus === option && styles.pillActive]}
                    onPress={() => setMaritalStatus(option)}
                  >
                    <Text
                      style={[styles.pillText, maritalStatus === option && styles.pillTextActive]}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Height & Weight */}
              <View style={styles.row}>
                <View style={styles.halfField}>
                  <Text style={styles.label}>Height (cm)</Text>
                  <TextInput
                    style={styles.input}
                    value={height}
                    onChangeText={setHeight}
                    placeholder="165"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                  />
                </View>
                <View style={styles.halfField}>
                  <Text style={styles.label}>Weight (kg)</Text>
                  <TextInput
                    style={styles.input}
                    value={weight}
                    onChangeText={setWeight}
                    placeholder="58"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                  />
                </View>
              </View>

              {/* Blood Group */}
              <Text style={styles.label}>Blood Group</Text>
              <View style={styles.pillGroup}>
                {BLOOD_GROUP_OPTIONS.map((option) => (
                  <TouchableOpacity
                    key={option}
                    style={[styles.pill, bloodGroup === option && styles.pillActive]}
                    onPress={() => setBloodGroup(option)}
                  >
                    <Text
                      style={[styles.pillText, bloodGroup === option && styles.pillTextActive]}
                    >
                      {option}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {/* Allergens */}
              <Text style={styles.label}>Allergens</Text>
              <View style={styles.allergenInput}>
                <TextInput
                  style={styles.input}
                  value={allergenInput}
                  onChangeText={setAllergenInput}
                  placeholder="Type allergen and press Enter"
                  placeholderTextColor="#94A3B8"
                  onSubmitEditing={handleAddAllergen}
                  returnKeyType="done"
                />
              </View>
              <View style={styles.allergenTags}>
                {allergens.map((allergen) => (
                  <View key={allergen} style={styles.allergenTag}>
                    <Text style={styles.allergenTagText}>{allergen}</Text>
                    <TouchableOpacity onPress={() => handleRemoveAllergen(allergen)}>
                      <Ionicons name="close-circle" size={18} color="#DC2626" />
                    </TouchableOpacity>
                  </View>
                ))}
              </View>

              {/* Address */}
              <Text style={styles.label}>Address</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={address}
                onChangeText={setAddress}
                placeholder="Full address"
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={3}
              />

              {/* Emergency Contact */}
              <Text style={styles.label}>Emergency Contact Name</Text>
              <TextInput
                style={styles.input}
                value={emergencyContactName}
                onChangeText={setEmergencyContactName}
                placeholder="Contact name"
                placeholderTextColor="#94A3B8"
              />

              <Text style={styles.label}>Emergency Contact Phone</Text>
              <TextInput
                style={styles.input}
                value={emergencyContactPhone}
                onChangeText={setEmergencyContactPhone}
                placeholder="Contact phone"
                placeholderTextColor="#94A3B8"
                keyboardType="phone-pad"
              />
            </ScrollView>

            <View style={styles.footer}>
              <TouchableOpacity
                style={[styles.saveButton, submitting && styles.saveButtonDisabled]}
                onPress={handleSubmit}
                disabled={submitting}
              >
                <LinearGradient
                  colors={['#3B82F6', '#2563EB']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.saveButtonGradient}
                >
                  {submitting ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.saveButtonText}>Save Changes</Text>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  }
);

EditProfileModal.displayName = 'EditProfileModal';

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
    marginTop: 12,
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
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfField: {
    flex: 1,
  },
  pillGroup: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  pillActive: {
    backgroundColor: '#3B82F6',
    borderColor: '#3B82F6',
  },
  pillText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  allergenInput: {
    marginBottom: 8,
  },
  allergenTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  allergenTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEE2E2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    gap: 6,
  },
  allergenTagText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#DC2626',
  },
  footer: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  saveButton: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonGradient: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
