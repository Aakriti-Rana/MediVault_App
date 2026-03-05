import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useSession } from '@/context/SessionContext';
import { LoadingScreen, ErrorScreen, EmptyState } from '@/components/ui/StateScreens';

export default function SessionsScreen() {
  const router = useRouter();
  const { sessions, isLoading, sessionError, refreshSessions } = useSession();
  const [refreshing, setRefreshing] = useState(false);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refreshSessions();
    } finally {
      setRefreshing(false);
    }
  }, [refreshSessions]);

  const handleSessionPress = (sessionId: string) => {
    router.push(`/(patient)/session/${sessionId}` as any);
  };

  const activeCount = sessions.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'AWAITING_DOCTOR' || s.status === 'CREATED'
  ).length;

  if (isLoading && sessions.length === 0) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
        <StatusBar style="dark" />
        <LoadingScreen message="Loading sessions..." />
      </SafeAreaView>
    );
  }

  if (sessionError && sessions.length === 0) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
        <StatusBar style="dark" />
        <ErrorScreen
          message={sessionError}
          onRetry={refreshSessions}
        />
      </SafeAreaView>
    );
  }

  return (

    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#000000' }}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>My Health Sessions</Text>
          {activeCount > 0 && (
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>{activeCount} Active</Text>
            </View>
          )}
        </View>

        {sessions.length === 0 ? (
          <EmptyState
            icon="calendar-outline"
            title="No sessions yet"
            subtitle="Your doctor will create sessions during appointments."
          />
        ) : (
          sessions.map((session) => (
            <View
              key={session.id}
              style={styles.sessionCard}
            >
              <View style={styles.sessionHeader}>
                <View style={styles.doctorRow}>
                  <View style={styles.doctorAvatar}>
                    <Text style={styles.avatarText}>{session.doctorInitials}</Text>
                  </View>
                  <View style={styles.doctorInfo}>
                    <View style={styles.doctorNameRow}>
                      <TouchableOpacity onPress={() => handleSessionPress(session.id)}>
                        <Text style={[styles.doctorName, { textDecorationLine: 'underline' }]}>{session.doctorName}</Text>
                      </TouchableOpacity>
                      <View
                        style={[
                          styles.statusBadge,
                          session.status === 'ACTIVE' || session.status === 'AWAITING_DOCTOR' || session.status === 'CREATED'
                            ? styles.statusActive
                            : styles.statusDischarged,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            session.status === 'ACTIVE' || session.status === 'AWAITING_DOCTOR' || session.status === 'CREATED'
                              ? styles.statusTextActive
                              : styles.statusTextDischarged,
                          ]}
                        >
                          {session.status}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.specialty}>{session.doctorSpecialty}</Text>
                  </View>
                </View>
              </View>

              <View style={styles.sessionDetails}>
                <View style={styles.badges}>
                  <View
                    style={[
                      styles.typeBadge,
                      session.sessionType === 'URGENT'
                        ? styles.typeBadgeUrgent
                        : styles.typeBadgeRoutine,
                    ]}
                  >
                    <Text
                      style={[
                        styles.typeBadgeText,
                        session.sessionType === 'URGENT'
                          ? styles.typeTextUrgent
                          : styles.typeTextRoutine,
                      ]}
                    >
                      {session.sessionType}
                    </Text>
                  </View>
                  <View style={styles.visitBadge}>
                    <Text style={styles.visitBadgeText}>{session.visitType}</Text>
                  </View>
                </View>
                <Text style={styles.chiefComplaint}>{session.chiefComplaint}</Text>
                <Text style={styles.lastVisit}>
                  {session.updatedAt
                    ? new Date(session.updatedAt).toLocaleDateString('en-IN', {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })
                    : ''}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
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
    padding: 16,
    paddingBottom: 100,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
    backgroundColor: '#F8FAFC',

  },
  headerTitle: {
    fontSize: 25,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 5,
    marginBottom:20,
  },
  activeBadge: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 30,

  },
  activeBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  sessionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
    marginTop: 20,
  },
  sessionHeader: {
    marginBottom: 12,
  },
  doctorRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  avatarText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  doctorInfo: {
    flex: 1,
  },
  doctorNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  doctorName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginRight: 8,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  statusActive: {
    backgroundColor: '#DBEAFE',
  },
  statusDischarged: {
    backgroundColor: '#F1F5F9',
  },
  statusText: {
    fontSize: 10,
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
  sessionDetails: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
  },
  badges: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 8,
  },
  typeBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typeBadgeRoutine: {
    backgroundColor: '#DBEAFE',
  },
  typeBadgeUrgent: {
    backgroundColor: '#FEF3C7',
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  typeTextRoutine: {
    color: '#2563EB',
  },
  typeTextUrgent: {
    color: '#D97706',
  },
  visitBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  visitBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  chiefComplaint: {
    fontSize: 14,
    color: '#475569',
    lineHeight: 20,
    marginBottom: 6,
  },
  lastVisit: {
    fontSize: 13,
    color: '#94A3B8',
  },
});
