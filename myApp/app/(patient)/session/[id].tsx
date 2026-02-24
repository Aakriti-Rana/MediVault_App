import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '@/context/AuthContext';
import { useSessionData } from '@/hooks/useSessionData';
import { RxTab } from './components/RxTab';
import { LabTab } from './components/LabTab';
import { ReportsTab } from './components/ReportsTab';
import { AIChatTab } from './components/AIChatTab';

type TabType = 'rx' | 'lab' | 'reports' | 'ai';

const TABS: { key: TabType; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'rx', label: 'Rx', icon: 'medical' },
  { key: 'lab', label: 'Lab', icon: 'flask' },
  { key: 'reports', label: 'Reports', icon: 'document-text' },
  { key: 'ai', label: 'AI Chat', icon: 'chatbubbles' },
];

export default function SessionDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { state } = useAuth();
  const [activeTab, setActiveTab] = useState<TabType>('rx');

  const {
    sessionDetail,
    prescriptions,
    labOrders,
    reports,
    loading,
    error,
    refetch,
    uploadReport,
    deleteReport,
  } = useSessionData(id || '');

  // Role-based access control
  useEffect(() => {
    if (!state.isLoading && state.user?.role !== 'patient') {
      router.replace('/(auth)/login' as any);
    }
  }, [state.isLoading, state.user?.role, router]);

  // Prevent rendering until auth check is complete
  if (state.isLoading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: '#000000' }}>
        <StatusBar style="light" />
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3B82F6" />
        </View>
      </SafeAreaView>
    );
  }

  // Redirect non-patients
  if (state.user?.role !== 'patient') {
    return null;
  }

  if (!id) {
    return (
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: '#000000' }}>
        <StatusBar style="light" />
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Invalid session ID</Text>
        </View>
      </SafeAreaView>
    );
  }

  const renderTabContent = () => {
    switch (activeTab) {
      case 'rx':
        return <RxTab prescriptions={prescriptions} loading={loading} />;
      case 'lab':
        return <LabTab labOrders={labOrders} loading={loading} />;
      case 'reports':
        return (
          <ReportsTab
            reports={reports}
            loading={loading}
            onUpload={uploadReport}
            onDelete={deleteReport}
          />
        );
      case 'ai':
        return <AIChatTab sessionId={id} />;
      default:
        return null;
    }
  };

  if (error && !sessionDetail) {
    return (
      <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: '#000000' }}>
        <StatusBar style="light" />
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <TouchableOpacity 
              onPress={() => router.push('/(patient)/sessions' as any)} 
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={64} color="#EF4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={refetch}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right', 'bottom']} style={{ flex: 1, backgroundColor: '#000000' }}>
      <StatusBar style="light" />
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <ScrollView
            showsVerticalScrollIndicator={false}
            stickyHeaderIndices={[2]}
            contentContainerStyle={styles.scrollContent}
          >
          {/* Back Button & Doctor Info */}
          <View style={styles.headerTop}>
            <TouchableOpacity 
              onPress={() => router.push('/(patient)/sessions' as any)} 
              style={styles.backButton}
            >
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            {loading && !sessionDetail ? (
              <View style={styles.skeletonHeader}>
                <View style={styles.skeletonAvatar} />
                <View>
                  <View style={styles.skeletonTitle} />
                  <View style={styles.skeletonSubtitle} />
                </View>
              </View>
            ) : sessionDetail ? (
              <View style={styles.doctorInfo}>
                <View style={styles.doctorAvatar}>
                  <Text style={styles.avatarText}>{sessionDetail.doctorInitials}</Text>
                </View>
                <View style={styles.doctorDetails}>
                  <View style={styles.doctorTitleRow}>
                    <Text style={styles.doctorName}>{sessionDetail.doctorName}</Text>
                    <View
                      style={[
                        styles.statusBadge,
                        sessionDetail.status === 'ACTIVE'
                          ? styles.statusBadgeActive
                          : styles.statusBadgeDischarged,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusBadgeText,
                          sessionDetail.status === 'ACTIVE'
                            ? styles.statusTextActive
                            : styles.statusTextDischarged,
                        ]}
                      >
                        {sessionDetail.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.specialty}>{sessionDetail.specialty}</Text>
                </View>
              </View>
            ) : null}
          </View>

          {/* Chief Complaint */}
          {sessionDetail && (
            <Text style={styles.chiefComplaint}>{sessionDetail.chiefComplaint}</Text>
          )}

          {/* Tab Bar */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.tabBarContainer}
            contentContainerStyle={styles.tabBarContent}
          >
            {TABS.map((tab) => (
              <TouchableOpacity
                key={tab.key}
                style={[styles.tab, activeTab === tab.key && styles.tabActive]}
                onPress={() => setActiveTab(tab.key)}
              >
                <Ionicons
                  name={tab.icon}
                  size={20}
                  color={activeTab === tab.key ? '#3B82F6' : '#64748B'}
                />
                <Text
                  style={[styles.tabText, activeTab === tab.key && styles.tabTextActive]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Tab Content */}
          <View style={styles.tabContent}>{renderTabContent()}</View>
        </ScrollView>
      </View>
    </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  scrollContent: {
    paddingBottom: 16,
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
    backgroundColor: '#3B82F6',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  header: {
    flex: 1,
  },
  headerTop: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    marginBottom: 12,
  },
  doctorInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  doctorAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#F97316',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  doctorDetails: {
    flex: 1,
  },
  doctorTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  doctorName: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1E293B',
    marginRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusBadgeActive: {
    backgroundColor: '#DBEAFE',
  },
  statusBadgeDischarged: {
    backgroundColor: '#F1F5F9',
  },
  statusBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  statusTextActive: {
    color: '#2563EB',
  },
  statusTextDischarged: {
    color: '#64748B',
  },
  specialty: {
    fontSize: 14,
    color: '#64748B',
  },
  chiefComplaint: {
    fontSize: 14,
    color: '#3B82F6',
    lineHeight: 20,
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  tabBarContainer: {
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabBarContent: {
    paddingHorizontal: 4,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 20,
    gap: 6,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    minWidth: 100,
  },
  tabActive: {
    borderBottomColor: '#3B82F6',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#3B82F6',
    fontWeight: '600',
  },
  tabContent: {
    flex: 1,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  skeletonAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#E2E8F0',
    marginRight: 12,
  },
  skeletonTitle: {
    width: 150,
    height: 20,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 8,
  },
  skeletonSubtitle: {
    width: 100,
    height: 16,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
  },
});
