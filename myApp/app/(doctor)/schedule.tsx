import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  FlatList,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { useSchedule } from '@/hooks/useSchedule';
import { DayScheduleSummary, ScheduleAppointment } from '@/types/doctor';
import { ErrorScreen } from '@/components/ui/StateScreens';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export default function ScheduleScreen() {
  const router = useRouter();
  const {
    weekSummary,
    weekLoading,
    selectedDate,
    setSelectedDate,
    appointments,
    appointmentsLoading,
    appointmentsError,
    refetch,
  } = useSchedule();

  const dateScrollRef = useRef<ScrollView>(null);

  // Helper to get avatar color based on initials — clinical palette only
  const getAvatarColor = (initials: string): string => {
    const firstLetter = initials.charAt(0).toUpperCase();
    if (firstLetter <= 'E') return '#1B4F8A'; // primary blue
    if (firstLetter <= 'J') return '#1E40AF'; // blue-800
    if (firstLetter <= 'O') return '#374151'; // slate-700
    if (firstLetter <= 'T') return '#0369A1'; // sky-700
    return '#334155'; // slate-700
  };

  // Status colors — 4-color system
  const getStatusColor = (status: string) => {
    switch (status) {
      case 'CONFIRMED':
        return { bg: '#DCFCE7', text: '#15803D' };  // green — confirmed/success
      case 'PENDING':
        return { bg: '#E0F2FE', text: '#0369A1' };  // light blue — awaiting
      case 'CANCELLED':
        return { bg: '#FEF2F2', text: '#B91C1C' };  // error red — cancelled
      case 'COMPLETED':
        return { bg: '#F1F5F9', text: '#475569' };  // gray — closed/done
      default:
        return { bg: '#F1F5F9', text: '#475569' };
    }
  };

  // Render day card
  const renderDayCard = (day: DayScheduleSummary) => {
    const isSelected = day.date === selectedDate;
    const hasAppointments = day.appointmentCount > 0;

    return (
      <TouchableOpacity
        key={day.date}
        style={[
          styles.dayCard,
          isSelected ? styles.dayCardSelected : styles.dayCardUnselected,
        ]}
        onPress={() => setSelectedDate(day.date)}
      >
        <Text
          style={[
            styles.dayName,
            isSelected ? styles.dayNameSelected : styles.dayNameUnselected,
          ]}
        >
          {day.dayName}
        </Text>
        <Text
          style={[
            styles.dateNumber,
            isSelected ? styles.dateNumberSelected : styles.dateNumberUnselected,
          ]}
        >
          {day.dateNumber}
        </Text>
        {hasAppointments && (
          <Text
            style={[
              styles.aptCount,
              isSelected ? styles.aptCountSelected : styles.aptCountUnselected,
            ]}
          >
            {day.appointmentCount} apt
          </Text>
        )}
        {hasAppointments && (
          <View
            style={[
              styles.dotIndicator,
              isSelected ? styles.dotIndicatorSelected : styles.dotIndicatorUnselected,
            ]}
          />
        )}
      </TouchableOpacity>
    );
  };

  // Render appointment card
  const renderAppointment = ({ item }: { item: ScheduleAppointment }) => {
    const avatarColor = getAvatarColor(item.patientInitials);
    const statusColors = getStatusColor(item.status);

    return (
      <TouchableOpacity
        style={styles.appointmentCard}
        onPress={() => router.push(`/(doctor)/patient/${item.id}` as any)}
        activeOpacity={0.7}
      >
        {/* Time */}
        <Text style={styles.appointmentTime}>{item.time}</Text>

        {/* Avatar */}
        <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
          <Text style={styles.avatarText}>{item.patientInitials}</Text>
        </View>

        {/* Patient Info */}
        <View style={styles.patientInfo}>
          <Text style={styles.patientName} numberOfLines={1}>
            {item.patientName}
          </Text>
          <Text style={styles.reason} numberOfLines={1}>
            {item.reason}
          </Text>
        </View>

        {/* Status Badge */}
        <View
          style={[styles.statusBadge, { backgroundColor: statusColors.bg }]}
        >
          <Text
            style={[styles.statusText, { color: statusColors.text }]}
            numberOfLines={1}
          >
            {item.status}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <View style={styles.container}>
        {/* Header (Fixed) */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Schedule</Text>
          <Text style={styles.headerSubtitle}>Next 7 days</Text>
        </View>

        {/* Date Selector (Fixed) */}
        <View style={styles.dateSelectorContainer}>
          {weekLoading ? (
            <View style={styles.dateLoadingContainer}>
              <ActivityIndicator size="small" color="#1B4F8A" />
            </View>
          ) : (
            <ScrollView
              ref={dateScrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.dateSelectorContent}
            >
              {weekSummary.map(renderDayCard)}
            </ScrollView>
          )}
        </View>

        {/* Appointments List (Scrollable) */}
        {appointmentsLoading && appointments.length === 0 ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1B4F8A" />
            <Text style={styles.loadingText}>Loading appointments...</Text>
          </View>
        ) : appointmentsError && appointments.length === 0 ? (
          <ErrorScreen
            message={appointmentsError}
            onRetry={refetch}
          />
        ) : appointments.length === 0 ? (
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.emptyStateContainer}
            refreshControl={
              <RefreshControl refreshing={false} onRefresh={refetch} />
            }
          >
            <Ionicons name="calendar-outline" size={64} color="#D1D5DB" />
            <Text style={styles.emptyTitle}>No appointments</Text>
            <Text style={styles.emptyText}>Nothing scheduled for this day</Text>
          </ScrollView>
        ) : (
          <FlatList
            data={appointments}
            renderItem={renderAppointment}
            keyExtractor={(item) => item.id}
            style={styles.appointmentsList}
            contentContainerStyle={styles.appointmentsContent}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={false} onRefresh={refetch} />
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 13,
    color: '#6B7280',
  },
  dateSelectorContainer: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  dateLoadingContainer: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  dateSelectorContent: {
    paddingHorizontal: 12,
    gap: 8,
  },
  dayCard: {
    width: (SCREEN_WIDTH - 32 - 7 * 8) / 7,
    minWidth: 50,
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayCardSelected: {
    backgroundColor: '#1B4F8A',
  },
  dayCardUnselected: {
    backgroundColor: '#F1F5F9',
  },
  dayName: {
    fontSize: 12,
    fontWeight: '500',
    marginBottom: 4,
  },
  dayNameSelected: {
    color: '#FFFFFF',
  },
  dayNameUnselected: {
    color: '#6B7280',
  },
  dateNumber: {
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 2,
  },
  dateNumberSelected: {
    color: '#FFFFFF',
  },
  dateNumberUnselected: {
    color: '#111827',
  },
  aptCount: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  aptCountSelected: {
    color: '#FFFFFF',
  },
  aptCountUnselected: {
    color: '#1B4F8A',
  },
  dotIndicator: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 2,
  },
  dotIndicatorSelected: {
    backgroundColor: '#FFFFFF',
  },
  dotIndicatorUnselected: {
    backgroundColor: '#1B4F8A',
  },
  scrollView: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  emptyStateContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 64,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 13,
    color: '#6B7280',
  },
  appointmentsList: {
    flex: 1,
  },
  appointmentsContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 100,
  },
  appointmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  appointmentTime: {
    fontSize: 12,
    color: '#9CA3AF',
    fontWeight: '500',
    width: 52,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
    marginRight: 12,
  },
  avatarText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  patientInfo: {
    flex: 1,
    marginRight: 12,
  },
  patientName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 2,
  },
  reason: {
    fontSize: 13,
    color: '#6B7280',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});
