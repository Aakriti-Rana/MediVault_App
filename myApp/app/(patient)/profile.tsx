import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '@/context/AuthContext';
import { useProfileData } from '@/hooks/useProfileData';
import { ProfileHeader } from './profile/components/ProfileHeader';
import { InfoCard } from './profile/components/InfoCard';
import { EditProfileModal } from './profile/components/EditProfileModal';

export default function ProfileScreen() {
  const router = useRouter();
  const { state, logout } = useAuth();
  const { profile, loading, error, refetch, updateProfile, calculateAge, calculateBMI } =
    useProfileData();
  const [modalVisible, setModalVisible] = useState(false);

  // Role-based access control
  useEffect(() => {
    if (!state.isLoading && state.user?.role !== 'patient') {
      router.replace('/(auth)/login' as any);
    }
  }, [state.isLoading, state.user?.role, router]);

  // Prevent rendering until auth check is complete
  if (state.isLoading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
        <StatusBar style="dark" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1B4F8A" />
        </View>
      </SafeAreaView>
    );
  }

  // Redirect non-patients
  if (state.user?.role !== 'patient') {
    return null;
  }

  const handleLogout = async () => {
    if (Platform.OS === 'web') {
      if (!window.confirm('Are you sure you want to logout?')) return;
      await logout();
      router.replace('/(auth)/login' as any);
      return;
    }
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            await logout();
            router.replace('/(auth)/login' as any);
          },
        },
      ],
      { cancelable: true }
    );
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  };

  if (error && !profile) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
        <StatusBar style="dark" />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#B91C1C" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={refetch}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const age = profile ? calculateAge(profile.dateOfBirth) : 0;
  const bmiInfo = profile ? calculateBMI(profile.weight, profile.height) : null;

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#000000' }}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile Header */}
        <ProfileHeader
          firstName={profile?.firstName || ''}
          lastName={profile?.lastName || ''}
          patientId={profile?.patientId || ''}
          onEditPress={() => setModalVisible(true)}
          loading={loading}
        />

        {!loading && profile && (
          <>
            {/* Contact Info */}
            <InfoCard title="CONTACT INFO">
              <View style={styles.infoRow}>
                <Ionicons name="call" size={20} color="#64748B" />
                <Text style={styles.infoValue}>{profile.phone}</Text>
              </View>
              <View style={styles.infoRow}>
                <Ionicons name="mail" size={20} color="#64748B" />
                <Text style={styles.infoValue}>{profile.email}</Text>
              </View>
            </InfoCard>

            {/* Personal Details */}
            <InfoCard title="PERSONAL DETAILS">
              <View style={styles.detailRow}>
                <View style={styles.detailLeft}>
                  <Ionicons name="calendar" size={20} color="#64748B" />
                  <Text style={styles.detailLabel}>Date of Birth</Text>
                </View>
                <Text style={styles.detailValue}>{formatDate(profile.dateOfBirth)}</Text>
              </View>
              <View style={styles.detailRow}>
                <View style={styles.detailLeft}>
                  <Ionicons name="person" size={20} color="#64748B" />
                  <Text style={styles.detailLabel}>Gender</Text>
                </View>
                <Text style={styles.detailValue}>{profile.gender}</Text>
              </View>
              <View style={styles.detailRow}>
                <View style={styles.detailLeft}>
                  <Ionicons name="person" size={20} color="#64748B" />
                  <Text style={styles.detailLabel}>Age</Text>
                </View>
                <Text style={styles.detailValue}>{age} years</Text>
              </View>
              <View style={styles.detailRow}>
                <View style={styles.detailLeft}>
                  <Ionicons name="heart" size={20} color="#64748B" />
                  <Text style={styles.detailLabel}>Marital Status</Text>
                </View>
                <Text style={styles.detailValue}>{profile.maritalStatus}</Text>
              </View>
            </InfoCard>

            {/* Medical Info */}
            <InfoCard title="MEDICAL INFO">
              <View style={styles.detailRow}>
                <View style={styles.detailLeft}>
                  <Ionicons name="resize" size={20} color="#64748B" />
                  <Text style={styles.detailLabel}>Height</Text>
                </View>
                <Text style={styles.detailValue}>{profile.height} cm</Text>
              </View>
              <View style={styles.detailRow}>
                <View style={styles.detailLeft}>
                  <Ionicons name="fitness" size={20} color="#64748B" />
                  <Text style={styles.detailLabel}>Weight</Text>
                </View>
                <Text style={styles.detailValue}>{profile.weight} kg</Text>
              </View>
              <View style={styles.detailRow}>
                <View style={styles.detailLeft}>
                  <Ionicons name="water" size={20} color="#B91C1C" />
                  <Text style={styles.detailLabel}>Blood Group</Text>
                </View>
                <Text style={styles.detailValue}>{profile.bloodGroup}</Text>
              </View>
              {bmiInfo && (
                <View style={styles.bmiRow}>
                  <Text style={styles.bmiLabel}>BMI: </Text>
                  <Text style={styles.bmiValue}>{bmiInfo.value}</Text>
                  <View
                    style={[
                      styles.bmiBadge,
                      bmiInfo.category === 'Normal' && styles.bmiBadgeNormal,
                      bmiInfo.category === 'Underweight' && styles.bmiBadgeUnderweight,
                      bmiInfo.category === 'Overweight' && styles.bmiBadgeOverweight,
                      bmiInfo.category === 'Obese' && styles.bmiBadgeObese,
                    ]}
                  >
                    <Text
                      style={[
                        styles.bmiCategory,
                        bmiInfo.category === 'Normal' && styles.bmiCategoryNormal,
                        bmiInfo.category === 'Underweight' && styles.bmiCategoryUnderweight,
                        bmiInfo.category === 'Overweight' && styles.bmiCategoryOverweight,
                        bmiInfo.category === 'Obese' && styles.bmiCategoryObese,
                      ]}
                    >
                      {bmiInfo.category}
                    </Text>
                  </View>
                </View>
              )}
              <View>
                <Text style={styles.allergenLabel}>Allergens</Text>
                {profile.allergens.length > 0 ? (
                  <View style={styles.allergenTags}>
                    {profile.allergens.map((allergen) => (
                      <View key={allergen} style={styles.allergenTag}>
                        <Text style={styles.allergenTagText}>{allergen}</Text>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={styles.noAllergens}>None</Text>
                )}
              </View>
            </InfoCard>

            {/* Address */}
            <InfoCard title="ADDRESS">
              <View style={styles.addressRow}>
                <Ionicons name="location" size={20} color="#64748B" />
                <Text style={styles.addressText}>{profile.address}</Text>
              </View>
            </InfoCard>

            {/* Emergency Contact */}
            <InfoCard title="EMERGENCY CONTACT">
              <View style={styles.emergencyRow}>
                <Ionicons name="shield-checkmark" size={24} color="#1B4F8A" />
                <View style={styles.emergencyInfo}>
                  <Text style={styles.emergencyName}>{profile.emergencyContactName}</Text>
                  <Text style={styles.emergencyPhone}>{profile.emergencyContactPhone}</Text>
                </View>
              </View>
            </InfoCard>

            {/* Logout Button */}
            <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={20} color="#B91C1C" />
              <Text style={styles.logoutText}>Logout</Text>
            </TouchableOpacity>
          </>
        )}
      </ScrollView>

      {/* Edit Profile Modal */}
      {profile && (
        <EditProfileModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          profile={profile}
          onSubmit={updateProfile}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorText: {
    fontSize: 16,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: '#1B4F8A',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  infoValue: {
    fontSize: 15,
    color: '#1E293B',
    fontWeight: '500',
  },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detailLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  detailLabel: {
    fontSize: 14,
    color: '#64748B',
  },
  detailValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  bmiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bmiLabel: {
    fontSize: 14,
    color: '#64748B',
  },
  bmiValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  bmiBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  bmiBadgeNormal: {
    backgroundColor: '#DCFCE7',
  },
  bmiBadgeUnderweight: {
    backgroundColor: '#E0F2FE',
  },
  bmiBadgeOverweight: {
    backgroundColor: '#FEF2F2',
  },
  bmiBadgeObese: {
    backgroundColor: '#FEF2F2',
  },
  bmiCategory: {
    fontSize: 12,
    fontWeight: '600',
  },
  bmiCategoryNormal: {
    color: '#15803D',
  },
  bmiCategoryUnderweight: {
    color: '#0369A1',
  },
  bmiCategoryOverweight: {
    color: '#B91C1C',
  },
  bmiCategoryObese: {
    color: '#B91C1C',
  },
  allergenLabel: {
    fontSize: 14,
    color: '#64748B',
    marginBottom: 8,
  },
  allergenTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  allergenTag: {
    backgroundColor: '#FEF2F2',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  allergenTagText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#B91C1C',
  },
  noAllergens: {
    fontSize: 14,
    color: '#94A3B8',
  },
  addressRow: {
    flexDirection: 'row',
    gap: 12,
  },
  addressText: {
    flex: 1,
    fontSize: 15,
    color: '#1E293B',
    lineHeight: 22,
  },
  emergencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  emergencyInfo: {
    flex: 1,
  },
  emergencyName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 4,
  },
  emergencyPhone: {
    fontSize: 14,
    color: '#64748B',
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 20,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#FECACA',
  },
  logoutText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#B91C1C',
  },
});
