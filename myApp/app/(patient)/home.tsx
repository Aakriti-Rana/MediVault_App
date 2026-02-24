import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '@/context/AuthContext';
import { patientApi } from '@/api/patientApi';
import { PatientDashboard, Medicine } from '@/types/patient';

export default function PatientHomeScreen() {
  const { state } = useAuth();
  const [dashboard, setDashboard] = useState<PatientDashboard | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [showNotificationCard, setShowNotificationCard] = useState(true);
  const [processingMedicine, setProcessingMedicine] = useState<string | null>(null);

  useEffect(() => {
    loadDashboard();
  }, []);

  const loadDashboard = async () => {
    try {
      setError('');
      const data = await patientApi.getDashboard();
      setDashboard(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load dashboard');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleRefresh = () => {
    setIsRefreshing(true);
    loadDashboard();
  };

  const handleMarkTaken = async (medicineId: string) => {
    if (processingMedicine) return;

    setProcessingMedicine(medicineId);
    try {
      await patientApi.markMedicineTaken(medicineId);
      
      // Update local state
      setDashboard((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          medicines: prev.medicines.map((med) =>
            med.id === medicineId ? { ...med, taken: true } : med
          ),
          medicinesTaken: prev.medicinesTaken + 1,
        };
      });
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to mark medicine as taken');
    } finally {
      setProcessingMedicine(null);
    }
  };

  const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  };

  const getInitials = (name: string): string => {
    return name.charAt(0).toUpperCase();
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const day = date.toLocaleDateString('en-US', { weekday: 'short' });
    const dayNum = date.getDate();
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    return `${day}, ${dayNum} ${month}`;
  };

  if (isLoading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#2563EB' }}>
        <StatusBar style="light" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.loadingText}>Loading dashboard...</Text>
        </View>
      </SafeAreaView>
    );
  }

  if (error && !dashboard) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#2563EB' }}>
        <StatusBar style="light" />
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#EF4444" />
          <Text style={styles.errorTitle}>Failed to Load</Text>
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={loadDashboard}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#2563EB' }}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.container}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />
        }
      >
      {/* Header with Gradient */}
      <LinearGradient
        colors={['#3B82F6', '#2563EB', '#1D4ED8']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.header}
      >
        <View style={styles.headerTop}>
          <View style={styles.avatarContainer}>
            <Text style={styles.avatarText}>
              {getInitials(dashboard?.patientName || 'P')}
            </Text>
          </View>
          <TouchableOpacity style={styles.notificationButton}>
            <Ionicons name="notifications-outline" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <Text style={styles.greeting}>
          {getGreeting()}, {dashboard?.patientName || 'Patient'} 👋
        </Text>
        <Text style={styles.patientId}>{dashboard?.patientId || 'MV-2025-0001'}</Text>
      </LinearGradient>

      <View style={styles.content}>
        {/* Notification Reminder Card */}
        {showNotificationCard && (
          <View style={styles.notificationCard}>
            <View style={styles.notificationCardContent}>
              <Ionicons name="notifications-outline" size={20} color="#3B82F6" />
              <Text style={styles.notificationCardText}>
                Enable notifications for medicine reminders
              </Text>
            </View>
            <View style={styles.notificationCardActions}>
              <TouchableOpacity onPress={() => setShowNotificationCard(false)}>
                <Text style={styles.dismissButton}>Dismiss</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.allowButton}>
                <Text style={styles.allowButtonText}>Allow</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Next Appointment Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Next Appointment</Text>
            <TouchableOpacity>
              <Text style={styles.viewAllLink}>View All</Text>
            </TouchableOpacity>
          </View>

          {dashboard?.nextAppointment ? (
            <View style={styles.appointmentCard}>
              <View style={styles.appointmentHeader}>
                <View style={styles.doctorAvatar}>
                  <Text style={styles.doctorAvatarText}>
                    {dashboard.nextAppointment.doctorInitials ||
                      getInitials(dashboard.nextAppointment.doctorName)}
                  </Text>
                </View>
                <View style={styles.doctorInfo}>
                  <Text style={styles.doctorName}>
                    {dashboard.nextAppointment.doctorName}
                  </Text>
                  <Text style={styles.doctorSpecialty}>
                    {dashboard.nextAppointment.specialty}
                  </Text>
                </View>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusBadgeText}>
                    {dashboard.nextAppointment.status}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
              </View>
              <View style={styles.appointmentDetails}>
                <View style={styles.appointmentDetailItem}>
                  <Ionicons name="calendar-outline" size={16} color="#6B7280" />
                  <Text style={styles.appointmentDetailText}>
                    {formatDate(dashboard.nextAppointment.date)}
                  </Text>
                </View>
                <View style={styles.appointmentDetailItem}>
                  <Ionicons name="time-outline" size={16} color="#6B7280" />
                  <Text style={styles.appointmentDetailText}>
                    {dashboard.nextAppointment.time}
                  </Text>
                </View>
              </View>
            </View>
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No upcoming appointments</Text>
            </View>
          )}
        </View>

        {/* Today's Medicines Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <View style={styles.medicinesTitleContainer}>
              <Text style={styles.sectionTitle}>Today's Medicines</Text>
              {dashboard && (
                <View style={styles.medicineCounter}>
                  <Text style={styles.medicineCounterText}>
                    {dashboard.medicinesTaken}/{dashboard.totalMedicinesForToday}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {dashboard?.medicines && dashboard.medicines.length > 0 ? (
            dashboard.medicines.map((medicine) => (
              <View
                key={medicine.id}
                style={[
                  styles.medicineCard,
                  medicine.taken && styles.medicineCardTaken,
                ]}
              >
                <View style={styles.medicineIcon}>
                  <Ionicons
                    name="medical-outline"
                    size={24}
                    color={medicine.taken ? '#10B981' : '#3B82F6'}
                  />
                </View>
                <View style={styles.medicineInfo}>
                  <Text style={styles.medicineName}>{medicine.name}</Text>
                  <Text style={styles.medicineDosage}>
                    {medicine.dosage} · {medicine.frequency}
                  </Text>
                </View>
                <View style={styles.medicineRight}>
                  <Text style={styles.medicineTime}>{medicine.time}</Text>
                  {medicine.taken ? (
                    <View style={styles.takenBadge}>
                      <Ionicons name="checkmark" size={14} color="#10B981" />
                      <Text style={styles.takenText}>Taken</Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[
                        styles.markTakenButton,
                        processingMedicine === medicine.id &&
                          styles.markTakenButtonDisabled,
                      ]}
                      onPress={() => handleMarkTaken(medicine.id)}
                      disabled={processingMedicine === medicine.id}
                    >
                      {processingMedicine === medicine.id ? (
                        <ActivityIndicator size="small" color="#3B82F6" />
                      ) : (
                        <Text style={styles.markTakenButtonText}>Mark Taken</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>
            ))
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.emptyText}>No medicines scheduled for today</Text>
            </View>
          )}
        </View>
      </View>
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F9FAFB',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#FFFFFF',
    fontWeight: '500',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#E0E7FF',
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryButtonText: {
    color: '#2563EB',
    fontSize: 16,
    fontWeight: '600',
  },
  header: {
    paddingTop: 20,
    paddingBottom: 32,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  avatarContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  notificationButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  greeting: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  patientId: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.9)',
    fontWeight: '500',
  },
  content: {
    padding: 20,
  },
  notificationCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  notificationCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  notificationCardText: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
    fontWeight: '500',
  },
  notificationCardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  dismissButton: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '600',
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  allowButton: {
    backgroundColor: '#3B82F6',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  allowButtonText: {
    fontSize: 14,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  viewAllLink: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '600',
  },
  medicinesTitleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  medicineCounter: {
    backgroundColor: '#3B82F6',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  medicineCounterText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  appointmentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  appointmentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  doctorAvatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#F97316',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  doctorAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  doctorInfo: {
    flex: 1,
  },
  doctorName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 2,
  },
  doctorSpecialty: {
    fontSize: 14,
    color: '#6B7280',
  },
  statusBadge: {
    backgroundColor: '#D1FAE5',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    marginRight: 8,
  },
  statusBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  appointmentDetails: {
    flexDirection: 'row',
    gap: 16,
  },
  appointmentDetailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  appointmentDetailText: {
    fontSize: 14,
    color: '#6B7280',
  },
  medicineCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  medicineCardTaken: {
    backgroundColor: '#F9FAFB',
  },
  medicineIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  medicineInfo: {
    flex: 1,
  },
  medicineName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  medicineDosage: {
    fontSize: 14,
    color: '#6B7280',
  },
  medicineRight: {
    alignItems: 'flex-end',
  },
  medicineTime: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 8,
  },
  markTakenButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#3B82F6',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 8,
  },
  markTakenButtonDisabled: {
    opacity: 0.6,
  },
  markTakenButtonText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '600',
  },
  takenBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  takenText: {
    fontSize: 14,
    color: '#10B981',
    fontWeight: '600',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  emptyText: {
    fontSize: 14,
    color: '#9CA3AF',
  },
});
