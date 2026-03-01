/**
 * Patient — All Sessions Screen
 * Lists all DiagnosisSession objects for the current patient.
 */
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
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useSession } from '@/context/SessionContext';
import { useAuth } from '@/context/AuthContext';
import { DiagnosisSession, SESSION_STATUS_CONFIG, SessionStatus } from '@/types/session';
import { NewSessionModal } from './session/components/NewSessionModal';

// ── Palette ─────────────────────────────────────────────────
const C = {
  bg:         '#F8FAFC',
  surface:    '#FFFFFF',
  primary:    '#1B4F8A',
  info:       '#0369A1',  // light blue — awaiting/pending states
  infoSoft:   '#E0F2FE',
  text:       '#0F172A',
  sub:        '#475569',
  muted:      '#94A3B8',
  border:     '#E2E8F0',
  divider:    '#F1F5F9',
  urgent:     '#B91C1C',
  urgentSoft: '#FEF2F2',
};

// Clinical avatar palette — primary blue + slate shades only
const AVATAR_COLORS = [
  '#1B4F8A', // primary blue
  '#1E40AF', // blue-800
  '#374151', // slate-700
  '#0369A1', // sky-700
  '#334155', // slate-700
  '#475569', // slate-600
];

function avatarColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return AVATAR_COLORS[Math.abs(h) % AVATAR_COLORS.length];
}

function relativeDate(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const days = Math.floor(diff / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 30) return `${Math.floor(days / 7)}w ago`;
  return `${Math.floor(days / 30)}mo ago`;
}

// ── Filter config ────────────────────────────────────────────
const FILTER_OPTIONS: { label: string; value: SessionStatus | 'ALL' }[] = [
  { label: 'All',       value: 'ALL' },
  { label: 'Active',    value: 'ACTIVE' },
  { label: 'Awaiting',  value: 'AWAITING_DOCTOR' },
  { label: 'Prescribed',value: 'PRESCRIPTION_ISSUED' },
  { label: 'Closed',    value: 'CLOSED' },
];

// ── Session Card ─────────────────────────────────────────────
interface SessionCardProps {
  session: DiagnosisSession;
  onPress: () => void;
}

function SessionCard({ session, onPress }: SessionCardProps) {
  const cfg = SESSION_STATUS_CONFIG[session.status];
  const color = avatarColor(session.doctorName);

  return (
    <TouchableOpacity
      style={[
        styles.card,
        session.status === 'ACTIVE' && styles.cardActive,
      ]}
      onPress={onPress}
      activeOpacity={0.75}
    >
      {/* Left accent for active sessions */}
      {session.status === 'ACTIVE' && <View style={styles.cardAccent} />}

      {/* Doctor row */}
      <View style={styles.cardTop}>
        <View style={[styles.avatar, { backgroundColor: color }]}>
          <Text style={styles.avatarText}>{session.doctorInitials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.cardDoctorRow}>
            <Text style={styles.cardDoctor} numberOfLines={1}>{session.doctorName}</Text>
            <View style={[styles.statusBadge, { backgroundColor: cfg.bgColor }]}>
              <Text style={[styles.statusBadgeText, { color: cfg.textColor }]}>{cfg.label}</Text>
            </View>
          </View>
          <Text style={styles.cardSpecialty}>{session.doctorSpecialty}</Text>
        </View>
      </View>

      {/* Complaint */}
      <Text style={styles.cardComplaint} numberOfLines={2}>
        {session.chiefComplaint}
      </Text>

      {/* Footer */}
      <View style={styles.cardFooter}>
        <View style={styles.cardBadges}>
          <View style={[
            styles.typeBadge,
            session.sessionType === 'URGENT' ? styles.typeBadgeUrgent : styles.typeBadgeRoutine,
          ]}>
            <Text style={[
              styles.typeBadgeText,
              session.sessionType === 'URGENT' ? styles.typeTextUrgent : styles.typeTextRoutine,
            ]}>
              {session.sessionType}
            </Text>
          </View>
          <View style={styles.visitBadge}>
            <Text style={styles.visitBadgeText}>{session.visitType}</Text>
          </View>
          {session.reportIds.length > 0 && (
            <View style={styles.reportCountBadge}>
              <Ionicons name="document-text-outline" size={10} color={C.primary} />
              <Text style={styles.reportCountText}>{session.reportIds.length}</Text>
            </View>
          )}
        </View>
        <Text style={styles.cardDate}>{relativeDate(session.updatedAt)}</Text>
      </View>
    </TouchableOpacity>
  );
}

// ── Main Screen ──────────────────────────────────────────────
export default function SessionsScreen() {
  const router = useRouter();
  const { state } = useAuth();
  const patientId = state.user?._id ?? '';
  const { sessions, createSession } = useSession();
  const [filter, setFilter] = useState<SessionStatus | 'ALL'>('ALL');
  const [refreshing, setRefreshing] = useState(false);
  const [showNewModal, setShowNewModal] = useState(false);

  // Filter sessions that belong to the current patient
  const mySessions = sessions.filter((s) => s.patientId === patientId);
  const filtered = filter === 'ALL'
    ? mySessions
    : mySessions.filter((s) => s.status === filter);

  const sortedSessions = [...filtered].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );

  const activeCount = mySessions.filter(
    (s) => s.status === 'ACTIVE' || s.status === 'AWAITING_DOCTOR' || s.status === 'CREATED'
  ).length;

  const onRefresh = () => {
    // TODO: re-fetch from API
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  };

  const handleCreate = async (complaint: string, type: 'ROUTINE' | 'URGENT') => {
    const newSession = await createSession(complaint, type, patientId);
    router.push(`/(patient)/session/${newSession.id}` as any);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>My Sessions</Text>
          {activeCount > 0 && (
            <Text style={styles.headerSub}>{activeCount} ongoing session{activeCount > 1 ? 's' : ''}</Text>
          )}
        </View>
        <TouchableOpacity
          style={styles.newBtn}
          onPress={() => setShowNewModal(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.newBtnText}>New</Text>
        </TouchableOpacity>
      </View>

      {/* Filter bar */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.filterBar}
        contentContainerStyle={styles.filterBarContent}
      >
        {FILTER_OPTIONS.map((opt) => {
          const count = opt.value === 'ALL'
            ? mySessions.length
            : mySessions.filter((s) => s.status === opt.value).length;
          const active = filter === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setFilter(opt.value)}
            >
              <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                {opt.label}
              </Text>
              {count > 0 && (
                <View style={[styles.filterCount, active && styles.filterCountActive]}>
                  <Text style={[styles.filterCountText, active && styles.filterCountTextActive]}>
                    {count}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Session list */}
      <ScrollView
        style={styles.list}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />
        }
      >
        {sortedSessions.length === 0 ? (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconWrap}>
              <Ionicons name="folder-open-outline" size={36} color={C.muted} />
            </View>
            <Text style={styles.emptyTitle}>
              {filter === 'ALL' ? 'No sessions yet' : `No ${filter.toLowerCase().replace('_', ' ')} sessions`}
            </Text>
            <Text style={styles.emptyHint}>
              {filter === 'ALL'
                ? 'Tap "New" to start your first diagnosis session.'
                : 'Try a different filter or start a new session.'}
            </Text>
            {filter === 'ALL' && (
              <TouchableOpacity
                style={styles.emptyAction}
                onPress={() => setShowNewModal(true)}
              >
                <Text style={styles.emptyActionText}>Start Session</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          sortedSessions.map((s) => (
            <SessionCard
              key={s.id}
              session={s}
              onPress={() => router.push(`/(patient)/session/${s.id}` as any)}
            />
          ))
        )}
      </ScrollView>

      {/* New session modal */}
      <NewSessionModal
        visible={showNewModal}
        onClose={() => setShowNewModal(false)}
        onCreate={handleCreate}
      />
    </SafeAreaView>
  );
}

// ── Styles ───────────────────────────────────────────────────
// Workaround for closure reference in JSX inside modal
const t = 'URGENT'; // (used for urgentNote conditional above)

// Cast to avoid RN StyleSheet union-type inference (ViewStyle | TextStyle | ImageStyle)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const styles = StyleSheet.create({
  // Header
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: C.bg,
  },
  headerTitle: { fontSize: 22, fontWeight: '700', color: C.text },
  headerSub:   { fontSize: 13, color: C.info, marginTop: 2, fontWeight: '500' },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  newBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  // Filter bar
  filterBar:        { flexGrow: 0, marginBottom: 4 },
  filterBarContent: { paddingHorizontal: 16, gap: 8, paddingBottom: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
  },
  filterChipActive:     { backgroundColor: C.primary, borderColor: C.primary },
  filterChipText:       { fontSize: 13, color: C.sub, fontWeight: '500' },
  filterChipTextActive: { color: '#FFFFFF', fontWeight: '600' },
  filterCount: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.divider,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  filterCountActive:     { backgroundColor: 'rgba(255,255,255,0.25)' },
  filterCountText:       { fontSize: 10, color: C.sub, fontWeight: '700' },
  filterCountTextActive: { color: '#FFFFFF' },

  // List
  list:        { flex: 1 },
  listContent: { padding: 16, paddingBottom: 100, gap: 12 },

  // Card
  card: {
    backgroundColor: C.surface,
    borderRadius: 14,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
    overflow: 'hidden',
  },
  cardActive: {
    borderWidth: 1,
    borderColor: '#E0F2FE',
  },
  cardAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: C.primary,
  },
  cardTop:       { flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 10 },
  cardDoctorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 },
  cardDoctor:    { fontSize: 15, fontWeight: '700', color: C.text, flex: 1 },
  cardSpecialty: { fontSize: 12, color: C.info },
  cardComplaint: { fontSize: 13, color: C.sub, lineHeight: 18, marginBottom: 10 },
  cardFooter:    { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardBadges:    { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  cardDate:      { fontSize: 11, color: C.muted },

  // Avatar
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },

  // Status badge
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 10,
  },
  statusBadgeText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.3 },

  // Type / visit badges
  typeBadge:       { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  // Urgent badge uses error red; routine uses light blue
  typeBadgeRoutine:{ backgroundColor: '#E0F2FE' },
  typeBadgeUrgent: { backgroundColor: C.urgentSoft },
  typeBadgeText:   { fontSize: 10, fontWeight: '600', letterSpacing: 0.4 },
  typeTextRoutine: { color: C.info },
  typeTextUrgent:  { color: C.urgent },
  visitBadge:      { backgroundColor: C.divider, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10 },
  visitBadgeText:  { fontSize: 10, fontWeight: '600', color: C.sub, letterSpacing: 0.4 },
  reportCountBadge:{ flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#EFF6FF', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  reportCountText: { fontSize: 10, color: C.primary, fontWeight: '700' },

  // Empty state
  emptyState: {
    alignItems: 'center',
    paddingTop: 60,
    paddingHorizontal: 32,
  },
  emptyIconWrap: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: C.surface,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  emptyTitle:  { fontSize: 16, fontWeight: '700', color: C.text, marginBottom: 8, textAlign: 'center' },
  emptyHint:   { fontSize: 13, color: C.muted, textAlign: 'center', lineHeight: 18, marginBottom: 20 },
  emptyAction: { backgroundColor: C.primary, paddingHorizontal: 24, paddingVertical: 10, borderRadius: 10 },
  emptyActionText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  // Modal
  modalOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  modalSheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: C.border,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 20,
  },
  modalTitle:    { fontSize: 18, fontWeight: '700', color: C.text, marginBottom: 6 },
  modalSubtitle: { fontSize: 13, color: C.sub, lineHeight: 18, marginBottom: 20 },
  fieldLabel:    { fontSize: 12, fontWeight: '600', color: C.sub, marginBottom: 6, letterSpacing: 0.4 },
  textArea: {
    backgroundColor: C.divider,
    borderRadius: 10,
    padding: 12,
    fontSize: 14,
    color: C.text,
    minHeight: 80,
    borderWidth: 1,
    borderColor: C.border,
    marginBottom: 4,
  },
  charCount: { fontSize: 11, color: C.muted, textAlign: 'right', marginBottom: 16 },
  typePicker: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  typeOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.bg,
  },
  typeOptionActive:     { borderColor: C.primary, backgroundColor: '#EFF6FF' },
  typeOptionText:       { fontSize: 13, fontWeight: '600', color: C.sub },
  typeOptionTextActive: { color: C.primary },
  urgentNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: C.urgentSoft,
    padding: 10,
    borderRadius: 8,
    marginBottom: 12,
  },
  urgentNoteText: { flex: 1, fontSize: 12, color: C.urgent, lineHeight: 16 },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: C.border,
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 14, fontWeight: '600', color: C.sub },
  submitBtn: {
    flex: 2,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: C.primary,
    alignItems: 'center',
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

// eslint-disable-next-line @typescript-eslint/no-explicit-any
}) as unknown as Record<string, any>;
