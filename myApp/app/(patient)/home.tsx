import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useSession } from '@/context/SessionContext';
import { useReminders } from '@/context/RemindersContext';
import { DiagnosisSession, SESSION_STATUS_CONFIG } from '@/types/session';
import { NewSessionModal } from './session/components/NewSessionModal';

// ── Palette (calm medical — no gradients, no neons) ─────────
const C = {
  bg:          '#F8FAFC',
  surface:     '#FFFFFF',
  primary:     '#1B4F8A',
  primarySoft: '#EFF6FF',
  info:        '#0369A1',
  infoSoft:    '#E0F2FE',
  text:        '#0F172A',
  sub:         '#475569',
  muted:       '#94A3B8',
  border:      '#E2E8F0',
  divider:     '#F1F5F9',
  urgent:      '#B91C1C',
  urgentSoft:  '#FEF2F2',
};

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatRelativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)} week${Math.floor(days / 7) > 1 ? 's' : ''} ago`;
  return `${Math.floor(days / 30)} month${Math.floor(days / 30) > 1 ? 's' : ''} ago`;
}

interface StatCardProps {
  label: string;
  value: number;
  iconName: keyof typeof Ionicons.glyphMap;
  iconBg: string;
  iconColor: string;
}

function StatCard({ label, value, iconName, iconBg, iconColor }: StatCardProps) {
  return (
    <View style={styles.statCard}>
      <View style={[styles.statIcon, { backgroundColor: iconBg }]}>
        <Ionicons name={iconName} size={18} color={iconColor} />
      </View>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

interface SessionRowProps {
  session: DiagnosisSession;
  onPress: () => void;
}

function SessionRow({ session, onPress }: SessionRowProps) {
  const cfg = SESSION_STATUS_CONFIG[session.status];
  return (
    <TouchableOpacity style={styles.sessionRow} onPress={onPress} activeOpacity={0.75}>
      <View style={styles.sessionRowLeft}>
        <View style={styles.doctorAvatar}>
          <Text style={styles.doctorAvatarText}>{session.doctorInitials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.sessionRowDoctor} numberOfLines={1}>{session.doctorName}</Text>
          <Text style={styles.sessionRowSpecialty}>{session.doctorSpecialty}</Text>
          <Text style={styles.sessionRowComplaint} numberOfLines={2}>{session.chiefComplaint}</Text>
        </View>
      </View>
      <View style={styles.sessionRowRight}>
        <View style={[styles.statusPill, { backgroundColor: cfg.bgColor }]}>
          <Text style={[styles.statusPillText, { color: cfg.textColor }]}>{cfg.label}</Text>
        </View>
        <Text style={styles.sessionRowDate}>{formatRelativeDate(session.updatedAt)}</Text>
        <Ionicons name="chevron-forward" size={16} color={C.muted} style={{ marginTop: 4 }} />
      </View>
    </TouchableOpacity>
  );
}

export default function PatientHomeScreen() {
  const { state } = useAuth();
  const { sessions, createSession } = useSession();
  const { activeCount: reminderCount } = useReminders();
  const router = useRouter();
  const [refreshing, setRefreshing] = useState(false);
  const [showNewSession, setShowNewSession] = useState(false);

  const patientId = state.user?.id ?? '';

  // TODO: filter by auth user.id when real patient IDs arrive from backend
  const mySessions = sessions;
  const activeSessions = mySessions.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'AWAITING_DOCTOR' || s.status === 'CREATED'
  );
  const recentSessions = [...mySessions]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 3);

  const handleCreateSession = async (complaint: string, type: 'ROUTINE' | 'URGENT') => {
    const s = await createSession(complaint, type, patientId);
    router.push(`/(patient)/session/${s.id}` as any);
  };

  const onRefresh = () => {
    // TODO: re-fetch sessions from API
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  };

  const patientName = state.user?.name || 'Patient';
  const initials = patientName
    .split(' ')
    .map((n: string) => n[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.primary }}>
      <StatusBar style="light" />
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />
        }
      >
        {/* ── Solid header (no gradient) ──────────────────── */}
        <View style={styles.header}>
          <View style={styles.headerRow}>
            <View style={styles.avatarCircle}>
              <Text style={styles.avatarText}>{initials}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.greeting}>{getGreeting()},</Text>
              <Text style={styles.patientName}>{patientName}</Text>
            </View>
            <TouchableOpacity
              style={styles.notifBtn}
              onPress={() => router.push('/(patient)/diet' as any)}
            >
              <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
              {reminderCount > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>
                    {reminderCount > 9 ? '9+' : reminderCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
          <View style={styles.mrnChip}>
            <Ionicons name="id-card-outline" size={13} color="rgba(255,255,255,0.8)" />
            <Text style={styles.mrnText}>MV-2025-0042</Text>
          </View>
        </View>

        {/* ── Body ──────────────────────────────────────────── */}
        <View style={styles.body}>

          {/* Stats row */}
          <View style={styles.statsRow}>
            <StatCard
              label="Total Sessions"
              value={mySessions.length}
              iconName="folder-open-outline"
              iconBg={C.primarySoft}
              iconColor={C.primary}
            />
            <StatCard
              label="Active"
              value={activeSessions.length}
              iconName="pulse-outline"
              iconBg="#DCFCE7"
              iconColor="#15803D"
            />
            <StatCard
              label="Prescriptions"
              value={mySessions.reduce((n, s) => n + s.prescriptionIds.length, 0)}
              iconName="medical-outline"
              iconBg="#EFF6FF"
              iconColor="#1B4F8A"
            />
          </View>

          {/* Active session highlight */}
          {activeSessions.length > 0 && (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Active Sessions</Text>
              {activeSessions.map((s) => (
                <TouchableOpacity
                  key={s.id}
                  style={styles.highlightCard}
                  onPress={() => router.push(`/(patient)/session/${s.id}` as any)}
                  activeOpacity={0.75}
                >
                  <View style={styles.highlightDoctorRow}>
                    <View style={styles.doctorAvatar}>
                      <Text style={styles.doctorAvatarText}>{s.doctorInitials}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.highlightDoctor}>{s.doctorName}</Text>
                      <Text style={styles.highlightSpecialty}>{s.doctorSpecialty}</Text>
                    </View>
                    {s.sessionType === 'URGENT' && (
                      <View style={styles.urgentChip}>
                        <Text style={styles.urgentChipText}>URGENT</Text>
                      </View>
                    )}
                  </View>
                  <Text style={styles.highlightComplaint} numberOfLines={2}>
                    {s.chiefComplaint}
                  </Text>
                  <View style={styles.highlightFooter}>
                    <View style={[styles.statusPill, { backgroundColor: SESSION_STATUS_CONFIG[s.status].bgColor }]}>
                      <Ionicons
                        name={SESSION_STATUS_CONFIG[s.status].icon as any}
                        size={11}
                        color={SESSION_STATUS_CONFIG[s.status].textColor}
                        style={{ marginRight: 4 }}
                      />
                      <Text style={[styles.statusPillText, { color: SESSION_STATUS_CONFIG[s.status].textColor }]}>
                        {SESSION_STATUS_CONFIG[s.status].label}
                      </Text>
                    </View>
                    <Text style={styles.highlightTime}>{formatRelativeDate(s.updatedAt)}</Text>
                  </View>
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Quick actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Quick Actions</Text>
            <View style={styles.actionsGrid}>
              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push('/(patient)/sessions' as any)}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIcon, { backgroundColor: C.primarySoft }]}>
                  <Ionicons name="folder-open-outline" size={22} color={C.primary} />
                </View>
                <Text style={styles.actionLabel}>My Sessions</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => setShowNewSession(true)}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIcon, { backgroundColor: C.infoSoft }]}>
                  <Ionicons name="add-circle-outline" size={22} color={C.info} />
                </View>
                <Text style={styles.actionLabel}>New Session</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push('/(patient)/reports' as any)}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIcon, { backgroundColor: C.primarySoft }]}>
                  <Ionicons name="document-text-outline" size={22} color={C.primary} />
                </View>
                <Text style={styles.actionLabel}>My Reports</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.actionCard}
                onPress={() => router.push('/(patient)/profile' as any)}
                activeOpacity={0.8}
              >
                <View style={[styles.actionIcon, { backgroundColor: C.primarySoft }]}>
                  <Ionicons name="person-outline" size={22} color={C.primary} />
                </View>
                <Text style={styles.actionLabel}>Profile</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Recent activity */}
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>Recent Activity</Text>
              <TouchableOpacity onPress={() => router.push('/(patient)/sessions' as any)}>
                <Text style={styles.viewAll}>View All</Text>
              </TouchableOpacity>
            </View>
            {recentSessions.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="folder-open-outline" size={40} color={C.border} />
                <Text style={styles.emptyText}>No sessions yet</Text>
                <Text style={styles.emptyHint}>
                  Tap "New Session" to begin your first diagnosis session.
                </Text>
              </View>
            ) : (
              recentSessions.map((s) => (
                <SessionRow
                  key={s.id}
                  session={s}
                  onPress={() => router.push(`/(patient)/session/${s.id}` as any)}
                />
              ))
            )}
          </View>

        </View>
      </ScrollView>

      {/* New Session modal */}
      <NewSessionModal
        visible={showNewSession}
        onClose={() => setShowNewSession(false)}
        onCreate={handleCreateSession}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: C.bg },
  scroll:    { paddingBottom: 100 },

  // Header
  header: {
    backgroundColor: C.primary,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 24,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText:  { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  greeting:    { fontSize: 13, color: 'rgba(255,255,255,0.75)', marginBottom: 2 },
  patientName: { fontSize: 20, fontWeight: '700', color: '#FFFFFF' },
  notifBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#B91C1C',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  notifBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  mrnChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.12)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  mrnText: { fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: '500' },

  // Body
  body: { padding: 16 },

  // Stats
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 20, marginTop: 4 },
  statCard: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  statIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValue: { fontSize: 22, fontWeight: '700', color: C.text, marginBottom: 2 },
  statLabel: { fontSize: 11, color: C.sub, textAlign: 'center', lineHeight: 14 },

  // Sections
  section: { marginBottom: 24 },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: C.text, marginBottom: 12 },
  viewAll: { fontSize: 13, color: C.primary, fontWeight: '600' },

  // Highlight card (active session)
  highlightCard: {
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
    borderLeftWidth: 4,
    borderLeftColor: C.primary,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 2,
  },
  highlightDoctorRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  highlightDoctor: { fontSize: 15, fontWeight: '700', color: C.text },
  highlightSpecialty: { fontSize: 13, color: C.sub, marginTop: 1 },
  highlightComplaint: { fontSize: 13, color: C.sub, lineHeight: 18, marginBottom: 12 },
  highlightFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  highlightTime: { fontSize: 12, color: C.muted },

  // Urgent chip
  urgentChip: {
    backgroundColor: C.urgentSoft,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  urgentChipText: { fontSize: 10, fontWeight: '700', color: C.urgent, letterSpacing: 0.5 },

  // Status pill
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  statusPillText: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },

  // Quick actions
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionCard: {
    width: '47%',
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: { fontSize: 13, fontWeight: '600', color: C.text, flex: 1 },

  // Session row
  sessionRow: {
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
    gap: 12,
  },
  sessionRowLeft:     { flex: 1, flexDirection: 'row', gap: 10 },
  sessionRowDoctor:   { fontSize: 14, fontWeight: '700', color: C.text, marginBottom: 2 },
  sessionRowSpecialty:{ fontSize: 12, color: C.info, marginBottom: 4 },
  sessionRowComplaint:{ fontSize: 12, color: C.sub, lineHeight: 16 },
  sessionRowRight:    { alignItems: 'flex-end', minWidth: 90 },
  sessionRowDate:     { fontSize: 11, color: C.muted, marginTop: 4 },

  // Doctor avatar
  doctorAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#475569',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 2,
  },
  doctorAvatarText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingVertical: 32,
    backgroundColor: C.surface,
    borderRadius: 14,
  },
  emptyText: { fontSize: 15, fontWeight: '600', color: C.sub, marginTop: 10 },
  emptyHint: {
    fontSize: 13,
    color: C.muted,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 6,
    paddingHorizontal: 24,
  },
});
