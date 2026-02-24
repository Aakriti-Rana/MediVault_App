import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DoctorProfile, UpdateDoctorProfilePayload } from '@/types/doctor';

interface EditDoctorProfileModalProps {
  visible: boolean;
  onClose: () => void;
  profile: DoctorProfile;
  onSave: (payload: UpdateDoctorProfilePayload) => Promise<void>;
}

export default function EditDoctorProfileModal({
  visible,
  onClose,
  profile,
  onSave,
}: EditDoctorProfileModalProps) {
  // Form state
  const [firstName, setFirstName] = useState(profile.firstName);
  const [lastName, setLastName] = useState(profile.lastName);
  const [phone, setPhone] = useState(profile.phone);
  const [email, setEmail] = useState(profile.email);
  const [dateOfBirth, setDateOfBirth] = useState(profile.dateOfBirth);
  const [gender, setGender] = useState(profile.gender);
  const [bloodGroup, setBloodGroup] = useState(profile.bloodGroup);
  const [qualification, setQualification] = useState(profile.qualification);
  const [licenseNo, setLicenseNo] = useState(profile.licenseNo);
  const [department, setDepartment] = useState(profile.department);
  const [joinedDate, setJoinedDate] = useState(profile.joinedDate);
  const [address, setAddress] = useState(profile.address);
  const [state, setState] = useState(profile.state);
  const [country, setCountry] = useState(profile.country);
  const [emergencyContactName, setEmergencyContactName] = useState(profile.emergencyContactName);
  const [emergencyContactPhone, setEmergencyContactPhone] = useState(profile.emergencyContactPhone);

  const [saving, setSaving] = useState(false);

  // Reset form when profile changes
  useEffect(() => {
    setFirstName(profile.firstName);
    setLastName(profile.lastName);
    setPhone(profile.phone);
    setEmail(profile.email);
    setDateOfBirth(profile.dateOfBirth);
    setGender(profile.gender);
    setBloodGroup(profile.bloodGroup);
    setQualification(profile.qualification);
    setLicenseNo(profile.licenseNo);
    setDepartment(profile.department);
    setJoinedDate(profile.joinedDate);
    setAddress(profile.address);
    setState(profile.state);
    setCountry(profile.country);
    setEmergencyContactName(profile.emergencyContactName);
    setEmergencyContactPhone(profile.emergencyContactPhone);
  }, [profile]);

  // Check if form has changes
  const hasChanges = (): boolean => {
    return (
      firstName !== profile.firstName ||
      lastName !== profile.lastName ||
      phone !== profile.phone ||
      email !== profile.email ||
      dateOfBirth !== profile.dateOfBirth ||
      gender !== profile.gender ||
      bloodGroup !== profile.bloodGroup ||
      qualification !== profile.qualification ||
      licenseNo !== profile.licenseNo ||
      department !== profile.department ||
      joinedDate !== profile.joinedDate ||
      address !== profile.address ||
      state !== profile.state ||
      country !== profile.country ||
      emergencyContactName !== profile.emergencyContactName ||
      emergencyContactPhone !== profile.emergencyContactPhone
    );
  };

  // Handle save
  const handleSave = async () => {
    if (!hasChanges()) {
      Alert.alert('No Changes', 'No changes detected to save.');
      return;
    }

    try {
      setSaving(true);

      const payload: UpdateDoctorProfilePayload = {};
      
      if (firstName !== profile.firstName) payload.firstName = firstName;
      if (lastName !== profile.lastName) payload.lastName = lastName;
      if (phone !== profile.phone) payload.phone = phone;
      if (email !== profile.email) payload.email = email;
      if (dateOfBirth !== profile.dateOfBirth) payload.dateOfBirth = dateOfBirth;
      if (gender !== profile.gender) payload.gender = gender;
      if (bloodGroup !== profile.bloodGroup) payload.bloodGroup = bloodGroup;
      if (qualification !== profile.qualification) payload.qualification = qualification;
      if (licenseNo !== profile.licenseNo) payload.licenseNo = licenseNo;
      if (department !== profile.department) payload.department = department;
      if (joinedDate !== profile.joinedDate) payload.joinedDate = joinedDate;
      if (address !== profile.address) payload.address = address;
      if (state !== profile.state) payload.state = state;
      if (country !== profile.country) payload.country = country;
      if (emergencyContactName !== profile.emergencyContactName) 
        payload.emergencyContactName = emergencyContactName;
      if (emergencyContactPhone !== profile.emergencyContactPhone) 
        payload.emergencyContactPhone = emergencyContactPhone;

      await onSave(payload);
      
      Alert.alert('Success', 'Profile updated successfully');
      onClose();
    } catch (error) {
      Alert.alert('Error', 'Failed to update profile. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const bloodGroups = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
  const genders: Array<'Male' | 'Female' | 'Other'> = ['Male', 'Female', 'Other'];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalContainer}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        
        <View style={styles.modalContent}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#6B7280" />
            </TouchableOpacity>
          </View>

          {/* Form */}
          <ScrollView
            style={styles.formScroll}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {/* Personal Section */}
            <Text style={styles.sectionTitle}>Personal Information</Text>

            <View style={styles.row}>
              <View style={styles.halfField}>
                <Text style={styles.label}>First Name</Text>
                <TextInput
                  style={styles.input}
                  value={firstName}
                  onChangeText={setFirstName}
                  placeholder="Enter first name"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
              <View style={styles.halfField}>
                <Text style={styles.label}>Last Name</Text>
                <TextInput
                  style={styles.input}
                  value={lastName}
                  onChangeText={setLastName}
                  placeholder="Enter last name"
                  placeholderTextColor="#9CA3AF"
                />
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Date of Birth</Text>
              <TextInput
                style={styles.input}
                value={dateOfBirth}
                onChangeText={setDateOfBirth}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Gender</Text>
              <View style={styles.pillContainer}>
                {genders.map((g) => (
                  <TouchableOpacity
                    key={g}
                    style={[
                      styles.pill,
                      gender === g && styles.pillSelected,
                    ]}
                    onPress={() => setGender(g)}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        gender === g && styles.pillTextSelected,
                      ]}
                    >
                      {g}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Blood Group</Text>
              <View style={styles.pillContainer}>
                {bloodGroups.map((bg) => (
                  <TouchableOpacity
                    key={bg}
                    style={[
                      styles.pillSmall,
                      bloodGroup === bg && styles.pillSelected,
                    ]}
                    onPress={() => setBloodGroup(bg)}
                  >
                    <Text
                      style={[
                        styles.pillText,
                        bloodGroup === bg && styles.pillTextSelected,
                      ]}
                    >
                      {bg}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Phone</Text>
              <TextInput
                style={styles.input}
                value={phone}
                onChangeText={setPhone}
                placeholder="Enter phone number"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="Enter email"
                placeholderTextColor="#9CA3AF"
                keyboardType="email-address"
                autoCapitalize="none"
              />
            </View>

            {/* Professional Section */}
            <Text style={[styles.sectionTitle, { marginTop: 24 }]}>
              Professional Details
            </Text>

            <View style={styles.field}>
              <Text style={styles.label}>Qualification</Text>
              <TextInput
                style={styles.input}
                value={qualification}
                onChangeText={setQualification}
                placeholder="Enter qualification"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>License Number</Text>
              <TextInput
                style={styles.input}
                value={licenseNo}
                onChangeText={setLicenseNo}
                placeholder="Enter license number"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Department</Text>
              <TextInput
                style={styles.input}
                value={department}
                onChangeText={setDepartment}
                placeholder="Enter department"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Joined Date</Text>
              <TextInput
                style={styles.input}
                value={joinedDate}
                onChangeText={setJoinedDate}
                placeholder="YYYY-MM-DD"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Address Section */}
            <Text style={[styles.sectionTitle, { marginTop: 24 }]}>
              Address
            </Text>

            <View style={styles.field}>
              <Text style={styles.label}>Address</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={address}
                onChangeText={setAddress}
                placeholder="Enter full address"
                placeholderTextColor="#9CA3AF"
                multiline
                numberOfLines={3}
                textAlignVertical="top"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>State</Text>
              <TextInput
                style={styles.input}
                value={state}
                onChangeText={setState}
                placeholder="Enter state"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Country</Text>
              <TextInput
                style={styles.input}
                value={country}
                onChangeText={setCountry}
                placeholder="Enter country"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            {/* Emergency Contact Section */}
            <Text style={[styles.sectionTitle, { marginTop: 24 }]}>
              Emergency Contact
            </Text>

            <View style={styles.field}>
              <Text style={styles.label}>Contact Name</Text>
              <TextInput
                style={styles.input}
                value={emergencyContactName}
                onChangeText={setEmergencyContactName}
                placeholder="Enter contact name"
                placeholderTextColor="#9CA3AF"
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Contact Phone</Text>
              <TextInput
                style={styles.input}
                value={emergencyContactPhone}
                onChangeText={setEmergencyContactPhone}
                placeholder="Enter contact phone"
                placeholderTextColor="#9CA3AF"
                keyboardType="phone-pad"
              />
            </View>

            {/* Save Button */}
            <TouchableOpacity
              style={[
                styles.saveButton,
                (!hasChanges() || saving) && styles.saveButtonDisabled,
              ]}
              onPress={handleSave}
              disabled={!hasChanges() || saving}
            >
              <Text style={styles.saveButtonText}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Text>
            </TouchableOpacity>

            <View style={{ height: 40 }} />
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '90%',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  closeButton: {
    position: 'absolute',
    right: 20,
    top: 20,
    padding: 4,
  },
  formScroll: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 12,
  },
  field: {
    marginHorizontal: 20,
    marginBottom: 16,
  },
  row: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 16,
    gap: 12,
  },
  halfField: {
    flex: 1,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: '#111827',
  },
  textArea: {
    height: 80,
    paddingTop: 12,
  },
  pillContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pillSmall: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
    backgroundColor: '#F3F4F6',
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  pillSelected: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  pillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6B7280',
  },
  pillTextSelected: {
    color: '#FFFFFF',
  },
  saveButton: {
    backgroundColor: '#2563EB',
    marginHorizontal: 20,
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    backgroundColor: '#9CA3AF',
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
