import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as SecureStore from 'expo-secure-store';

interface Session {
  id: string;
  doctorName: string;
  doctorInitials: string;
  specialty: string;
  status: 'ACTIVE' | 'DISCHARGED';
  sessionType: 'ROUTINE' | 'URGENT';
  visitType: 'OPD' | 'Emergency';
  chiefComplaint: string;
  lastVisit: string;
}

// Demo data for sessions list
const DEMO_SESSIONS: Session[] = [
  {
    id: 'session-1',
    doctorName: 'Dr. Rohit Mehta',
    doctorInitials: 'DR',
    specialty: 'Cardiology',
    status: 'ACTIVE',
    sessionType: 'ROUTINE',
    visitType: 'OPD',
    chiefComplaint: 'Persistent chest pain and shortness of...',
    lastVisit: '3 days ago',
  },
  {
    id: 'session-2',
    doctorName: 'Dr. Priya Patel',
    doctorInitials: 'DP',
    specialty: 'General Medicine',
    status: 'DISCHARGED',
    sessionType: 'ROUTINE',
    visitType: 'OPD',
    chiefComplaint: 'Fever and cold symptoms, general...',
    lastVisit: '2 weeks ago',
  },
  {
    id: 'session-3',
    doctorName: 'Dr. Anil Kumar',
    doctorInitials: 'DA',
    specialty: 'Orthopedics',
    status: 'DISCHARGED',
    sessionType: 'URGENT',
    visitType: 'Emergency',
    chiefComplaint: 'Sprained ankle from sports injury',
    lastVisit: '1 month ago',
  },
];

export default function SessionsScreen() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadSessions = async () => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      if (isDemoMode) {
        // Use demo data in demo mode
        setSessions(DEMO_SESSIONS);
      } else {
        // In production, fetch from API
        // const response = await apiClient.get('/patient/sessions');
        // setSessions(response.data);
        setSessions(DEMO_SESSIONS); // Temporary fallback
      }
    } catch (error) {
      console.error('Failed to load sessions:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadSessions();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadSessions();
  };

  const handleSessionPress = (sessionId: string) => {
    router.push(`/(patient)/session/${sessionId}` as any);
  };

  const getActiveSessionsCount = () => {
    return sessions.filter((s) => s.status === 'ACTIVE').length;
  };

  if (loading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#000000' }}>
        <StatusBar style="dark" />
        <ScrollView style={styles.scrollView}>
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#3B82F6" />
          </View>
        </ScrollView>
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
          {getActiveSessionsCount() > 0 && (
            <View style={styles.activeBadge}>
              <Text style={styles.activeBadgeText}>{getActiveSessionsCount()} Active</Text>
            </View>
          )}
        </View>

        {sessions.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="calendar-outline" size={64} color="#CBD5E1" />
            <Text style={styles.emptyText}>No sessions available</Text>
          </View>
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
                          session.status === 'ACTIVE'
                            ? styles.statusActive
                            : styles.statusDischarged,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusText,
                            session.status === 'ACTIVE'
                              ? styles.statusTextActive
                              : styles.statusTextDischarged,
                          ]}
                        >
                          {session.status}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.specialty}>{session.specialty}</Text>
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
                <Text style={styles.lastVisit}>{session.lastVisit}</Text>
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
  loadingContainer: {
    minHeight: 600,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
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
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 30,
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
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
  },
  emptyText: {
    fontSize: 16,
    color: '#94A3B8',
    marginTop: 12,
  },
});
