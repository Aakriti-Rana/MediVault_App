import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { usePatients } from '@/hooks/usePatients';
import { Patient } from '@/types/doctor';

export default function PatientsScreen() {
  const router = useRouter();
  const {
    patients,
    pinnedPatients,
    allPatients,
    loading,
    error,
    refetch,
    togglePin,
    searchQuery,
    setSearchQuery,
    activeFilter,
    setActiveFilter,
    getPatientInitials,
    getAvatarColor,
    formatLastVisit,
  } = usePatients();

  if (loading) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
        <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#1B4F8A" />
            <Text style={styles.loadingText}>Loading patients...</Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  if (error && patients.length === 0) {
    return (
      <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
        <View style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
          <View style={styles.errorContainer}>
            <Ionicons name="alert-circle-outline" size={64} color="#B91C1C" />
            <Text style={styles.errorTitle}>Failed to Load</Text>
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity style={styles.retryButton} onPress={refetch}>
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const getStatusColor = (status: string) => {
    if (status === 'ACTIVE') {
      return { bg: '#EFF6FF', text: '#1B4F8A' };
    }
    return { bg: '#F3F4F6', text: '#6B7280' };
  };

  const renderPatientCard = (patient: Patient) => {
    const initials = patient.initials || getPatientInitials(patient.name);
    const avatarColor = getAvatarColor(patient.name);
    const statusColors = getStatusColor(patient.status);
    const { label, value } = formatLastVisit(patient.lastVisit);

    return (
      <TouchableOpacity
        key={patient.id}
        style={styles.patientCard}
        onPress={() => {
          const navId = patient.latestSessionId || patient.latestAppointmentId;
          if (navId) router.push(`/(doctor)/patient/${navId}` as any);
        }}
        activeOpacity={0.7}
      >
        {/* Avatar */}
        <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
          <Text style={styles.avatarText}>{initials}</Text>
        </View>

        {/* Patient Info */}
        <View style={styles.patientInfo}>
          <View style={styles.nameRow}>
            <Text style={styles.patientName} numberOfLines={1}>
              {patient.name}
            </Text>
            <View style={[styles.statusBadge, { backgroundColor: statusColors.bg }]}>
              <Text style={[styles.statusText, { color: statusColors.text }]}>
                {patient.status}
              </Text>
            </View>
          </View>
          <Text style={styles.mrn}>{patient.mrn}</Text>
          <View style={styles.lastVisitRow}>
            <Text style={styles.lastVisitLabel}>{label} </Text>
            <Text style={styles.lastVisitValue}>{value}</Text>
          </View>
        </View>

        {/* Actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={styles.pinButton}
            onPress={(e) => {
              e.stopPropagation();
              togglePin(patient.id);
            }}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name={patient.isPinned ? 'pin' : 'pin-outline'}
              size={20}
              color={patient.isPinned ? '#1B4F8A' : '#9CA3AF'}
            />
          </TouchableOpacity>
          <Ionicons name="chevron-forward" size={20} color="#9CA3AF" />
        </View>
      </TouchableOpacity>
    );
  };

  const showPinnedSection =
    (activeFilter === 'ALL' || activeFilter === 'PINNED') && pinnedPatients.length > 0;
  const showAllPatientsSection =
    (activeFilter === 'ALL' || activeFilter === 'ACTIVE') && allPatients.length > 0;

  const showSearchEmpty = patients.length === 0 && searchQuery.trim() !== '';
  const showEmpty = patients.length === 0 && searchQuery.trim() === '';

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Patients</Text>
        </View>

        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={18} color="#9CA3AF" style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by name or MRN..."
              placeholderTextColor="#9CA3AF"
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoCapitalize="none"
              autoCorrect={false}
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearchQuery('')}
                style={styles.clearButton}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close-circle" size={18} color="#9CA3AF" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Filter Tabs */}
        <View style={styles.filterTabs}>
          <TouchableOpacity
            style={[styles.filterTab, activeFilter === 'ALL' && styles.filterTabActive]}
            onPress={() => setActiveFilter('ALL')}
          >
            <Text
              style={[
                styles.filterTabText,
                activeFilter === 'ALL' && styles.filterTabTextActive,
              ]}
            >
              All
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterTab, activeFilter === 'ACTIVE' && styles.filterTabActive]}
            onPress={() => setActiveFilter('ACTIVE')}
          >
            <Text
              style={[
                styles.filterTabText,
                activeFilter === 'ACTIVE' && styles.filterTabTextActive,
              ]}
            >
              Active
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.filterTab, activeFilter === 'PINNED' && styles.filterTabActive]}
            onPress={() => setActiveFilter('PINNED')}
          >
            <Text
              style={[
                styles.filterTabText,
                activeFilter === 'PINNED' && styles.filterTabTextActive,
              ]}
            >
              Pinned
            </Text>
          </TouchableOpacity>
        </View>

        {/* Patient List */}
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={false} onRefresh={refetch} />}
        >
          {/* Pinned Section */}
          {showPinnedSection && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>PINNED</Text>
              {pinnedPatients.map(renderPatientCard)}
            </View>
          )}

          {/* All Patients Section */}
          {showAllPatientsSection && (
            <View style={styles.section}>
              <Text style={styles.sectionLabel}>ALL PATIENTS</Text>
              {allPatients.map(renderPatientCard)}
            </View>
          )}

          {/* Search Empty State */}
          {showSearchEmpty && (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={64} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>No patients found for '{searchQuery}'</Text>
              <Text style={styles.emptyText}>Try a different name or MRN</Text>
            </View>
          )}

          {/* Empty State */}
          {showEmpty && (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={64} color="#CBD5E1" />
              <Text style={styles.emptyTitle}>No patients yet</Text>
              <Text style={styles.emptyText}>
                Your patients will appear here once assigned
              </Text>
            </View>
          )}
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: '#64748B',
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
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
  },
  retryButton: {
    backgroundColor: '#1B4F8A',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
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
  },
  searchContainer: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: 24,
    paddingHorizontal: 16,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#1F2937',
  },
  clearButton: {
    marginLeft: 8,
  },
  filterTabs: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F3F4F6',
  },
  filterTabActive: {
    backgroundColor: '#1B4F8A',
  },
  filterTabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6B7280',
  },
  filterTabTextActive: {
    color: '#FFFFFF',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  section: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#6B7280',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  patientCard: {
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
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  patientInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
    gap: 8,
  },
  patientName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1F2937',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  mrn: {
    fontSize: 12,
    color: '#6B7280',
    marginBottom: 4,
  },
  lastVisitRow: {
    flexDirection: 'row',
  },
  lastVisitLabel: {
    fontSize: 12,
    color: '#6B7280',
  },
  lastVisitValue: {
    fontSize: 12,
    color: '#1B4F8A',
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pinButton: {
    padding: 4,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 64,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
  },
});
