/**
 * Doctor — Dashboard Screen
 * Session-centric overview for the treating physician.
 * Uses SessionContext (mock data) — replace getters with API calls when backend is ready.
 */
import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { useSession } from '@/context/SessionContext';
import { SESSION_STATUS_CONFIG, DiagnosisSession, SessionStatus } from '@/types/session';

// ── Palette ──────────────────────────────────────────────────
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
  red:         '#B91C1C',
  redSoft:     '#FEF2F2',
};

// Filter tabs shown on the dashboard
type FilterKey = 'ALL' | 'ACTIVE' | 'AWAITING_DOCTOR' | 'PRESCRIPTION_ISSUED' | 'CLOSED';

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'ALL',                  label: 'All' },
  { key: 'ACTIVE',               label: 'Active' },
  { key: 'AWAITING_DOCTOR',      label: 'Awaiting' },
  { key: 'PRESCRIPTION_ISSUED',  label: 'Prescribed' },
  { key: 'CLOSED',               label: 'Closed' },
];

// Avatar colour derived from patient name
function avatarColor(name: string): string {
  const palette = ['#1B4F8A','#0369A1','#1E40AF','#15803D','#475569','#B91C1C','#334155','#374151'];
  let h = 0;
  for (let i = 0; i < name.length; i++) h = name.charCodeAt(i) + ((h << 5) - h);
  return palette[Math.abs(h) % palette.length];
}

function shortDate(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const diffH = Math.floor((now.getTime() - d.getTime()) / 3600000);
  if (diffH < 1) return 'Just now';
  if (diffH < 24) return `${diffH}h ago`;
  if (diffH < 48) return 'Yesterday';
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
}

// ── Session Card ─────────────────────────────────────────────
function SessionCard({
  session,
  onPress,
}: {
  session: DiagnosisSession;
  onPress: () => void;
}) {
  const cfg = SESSION_STATUS_CONFIG[session.status];
  const isActive = session.status === 'ACTIVE' || session.status === 'AWAITING_DOCTOR';
  const bg = avatarColor(session.patientName);

  return (
    <TouchableOpacity
      style={[
        styles.card,
        isActive && styles.cardActive,
      ]}
      onPress={onPress}
      activeOpacity={0.78}
    >
      {isActive && <View style={styles.cardAccent} />}
      <View style={styles.cardMain}>
        {/* Patient avatar + info */}
        <View style={[styles.avatar, { backgroundColor: bg }]}>
          <Text style={styles.avatarText}>{session.patientInitials}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.cardNameRow}>
            <Text style={styles.cardName} numberOfLines={1}>{session.patientName}</Text>
            <View style={[styles.statusPill, { backgroundColor: cfg.bgColor }]}>
              <Text style={[styles.statusPillText, { color: cfg.textColor }]}>{cfg.label}</Text>
            </View>
          </View>
          <Text style={styles.cardComplaint} numberOfLines={1}>{session.chiefComplaint}</Text>
          <View style={styles.cardMeta}>
            <Text style={styles.cardMetaText}>
              {session.patientAge}y · {session.patientGender.charAt(0)} · {session.patientBloodGroup}
            </Text>
            <View style={styles.cardMetaDot} />
            <Text style={styles.cardMetaText}>{session.visitType}</Text>
            <View style={styles.cardMetaDot} />
            <Text style={styles.cardMetaText}>{shortDate(session.updatedAt)}</Text>
          </View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={C.muted} />
      </View>

      {/* Badges row */}
      <View style={styles.cardFooter}>
        {session.reportIds.length > 0 && (
          <View style={styles.badge}>
            <Ionicons name="document-text-outline" size={11} color={C.primary} />
            <Text style={styles.badgeText}>{session.reportIds.length} report{session.reportIds.length > 1 ? 's' : ''}</Text>
          </View>
        )}
        {session.prescriptionIds.length > 0 && (
          <View style={[styles.badge, { backgroundColor: '#DCFCE7' }]}>
            <Ionicons name="medical-outline" size={11} color="#15803D" />
            <Text style={[styles.badgeText, { color: '#15803D' }]}>Rx issued</Text>
          </View>
        )}
        {session.labOrderIds.length > 0 && (
          <View style={[styles.badge, { backgroundColor: '#EFF6FF' }]}>
            <Ionicons name="flask-outline" size={11} color="#1B4F8A" />
            <Text style={[styles.badgeText, { color: '#1B4F8A' }]}>{session.labOrderIds.length} lab</Text>
          </View>
        )}
        <Text style={styles.cardMRN}>{session.patientMRN}</Text>
      </View>
    </TouchableOpacity>
  );
}

// ── Main Screen ──────────────────────────────────────────────
export default function DoctorDashboardScreen() {
  const router = useRouter();
  const { state } = useAuth();
  const user = state.user;
  const { sessions } = useSession();       // TODO: filter by real doctorId from auth
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [search, setSearch] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const DOCTOR_ID = state.user?._id ?? '';
  const mySessions = useMemo(
    () => sessions.filter((s) => s.doctorId === DOCTOR_ID),
    [sessions]
  );

  const filtered = useMemo(() => {
    let list = filter === 'ALL' ? mySessions : mySessions.filter((s) => s.status === filter);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(
        (s) =>
          s.patientName.toLowerCase().includes(q) ||
          s.chiefComplaint.toLowerCase().includes(q) ||
          s.patientMRN.toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [mySessions, filter, search]);

  // Stats derived from mySessions
  const stats = useMemo(() => ({
    total:       mySessions.length,
    active:      mySessions.filter((s) => s.status === 'ACTIVE').length,
    awaiting:    mySessions.filter((s) => s.status === 'AWAITING_DOCTOR').length,
    prescribed:  mySessions.filter((s) => s.status === 'PRESCRIPTION_ISSUED').length,
  }), [mySessions]);

  const onRefresh = async () => {
    // TODO: re-fetch sessions from API
    setRefreshing(true);
    setTimeout(() => setRefreshing(false), 800);
  };

  const doctorName = user?.name ?? 'Doctor';
  const doctorInitials = doctorName.split(' ').map((w: string) => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.primary }}>
      <StatusBar style="light" />
      <View style={{ flex: 1, backgroundColor: C.bg }}>

        {/* ── Header ── */}
        <View style={styles.header}>
          <View style={styles.headerAvatar}>
            <Text style={styles.headerAvatarText}>{doctorInitials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.headerGreeting}>Good morning,</Text>
            <Text style={styles.headerName}>Dr {doctorName.split(' ')[0]}</Text>
          </View>
          <View style={styles.headerAlertBtn}>
            <Ionicons name="notifications-outline" size={22} color="#FFFFFF" />
            {stats.awaiting > 0 && (
              <View style={styles.notifDot}>
                <Text style={styles.notifDotText}>{stats.awaiting}</Text>
              </View>
            )}
          </View>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={C.primary} />}
        >
          {/* ── Stats ── */}
          <View style={styles.statsRow}>
            <StatCard icon="layers-outline"      label="Total"     value={stats.total}      color={C.primary} />
            <StatCard icon="pulse-outline"        label="Active"    value={stats.active}     color="#15803D"   />
            <StatCard icon="time-outline"         label="Awaiting"  value={stats.awaiting}   color="#0369A1"   />
            <StatCard icon="checkmark-circle-outline" label="Rx'd" value={stats.prescribed} color="#1B4F8A"   />
          </View>

          {/* ── Search ── */}
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={16} color={C.muted} style={{ marginLeft: 10 }} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search patient, complaint, MRN…"
              placeholderTextColor={C.muted}
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity onPress={() => setSearch('')} style={{ marginRight: 8 }}>
                <Ionicons name="close-circle" size={16} color={C.muted} />
              </TouchableOpacity>
            )}
          </View>

          {/* ── Filter tabs ── */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filtersRow}
          >
            {FILTERS.map((f) => {
              const isActive = filter === f.key;
              const count = f.key === 'ALL' ? mySessions.length
                : mySessions.filter((s) => s.status === f.key).length;
              return (
                <TouchableOpacity
                  key={f.key}
                  style={[styles.filterChip, isActive && styles.filterChipActive]}
                  onPress={() => setFilter(f.key)}
                >
                  <Text style={[styles.filterChipText, isActive && styles.filterChipTextActive]}>
                    {f.label}
                  </Text>
                  {count > 0 && (
                    <View style={[styles.filterCount, isActive && styles.filterCountActive]}>
                      <Text style={[styles.filterCountText, isActive && styles.filterCountTextActive]}>
                        {count}
                      </Text>
                    </View>
                  )}
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* ── Session list ── */}
          <View style={styles.listSection}>
            {filtered.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="folder-open-outline" size={40} color={C.border} />
                <Text style={styles.emptyStateText}>
                  {search ? 'No results found' : 'No sessions in this category'}
                </Text>
              </View>
            ) : (
              filtered.map((session) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  onPress={() =>
                    // TODO: pass sessionId — the patient/[id] route will use sessionId
                    router.push(`/(doctor)/patient/${session.id}` as any)
                  }
                />
              ))
            )}
          </View>

          <View style={{ height: 32 }} />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

// ── Stat Card ────────────────────────────────────────────────
function StatCard({
  icon, label, value, color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  value: number;
  color: string;
}) {
  return (
    <View style={[statStyles.card, { borderTopColor: color }]}>
      <Ionicons name={icon} size={18} color={color} />
      <Text style={statStyles.value}>{value}</Text>
      <Text style={statStyles.label}>{label}</Text>
    </View>
  );
}

const statStyles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    gap: 4,
    borderTopWidth: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  value: { fontSize: 22, fontWeight: '800', color: C.text },
  label: { fontSize: 10, color: C.muted, fontWeight: '600' },
});

// ── Styles ────────────────────────────────────────────────────
const styles = StyleSheet.create({
  header: {
    backgroundColor: C.primary,
    paddingHorizontal: 16,
    paddingBottom: 20,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  headerAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.25)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerAvatarText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  headerGreeting:   { fontSize: 12, color: 'rgba(255,255,255,0.7)' },
  headerName:       { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  headerAlertBtn:   { width: 40, height: 40, justifyContent: 'center', alignItems: 'center', position: 'relative' },
  notifDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#B91C1C',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifDotText: { fontSize: 9, color: '#FFF', fontWeight: '700' },

  statsRow: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    paddingBottom: 8,
  },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 10,
    marginHorizontal: 16,
    marginBottom: 4,
  },
  searchInput: {
    flex: 1,
    padding: 10,
    fontSize: 14,
    color: C.text,
  },

  filtersRow:   { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: C.surface,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 5,
  },
  filterChipActive:      { backgroundColor: C.primary, borderColor: C.primary },
  filterChipText:        { fontSize: 12, fontWeight: '500', color: C.sub },
  filterChipTextActive:  { color: '#FFFFFF', fontWeight: '700' },
  filterCount: {
    backgroundColor: C.divider,
    borderRadius: 10,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  filterCountActive:     { backgroundColor: 'rgba(255,255,255,0.25)' },
  filterCountText:       { fontSize: 10, fontWeight: '700', color: C.sub },
  filterCountTextActive: { color: '#FFFFFF' },

  listSection: { paddingHorizontal: 16, paddingTop: 4, gap: 10 },

  card: {
    backgroundColor: C.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  cardActive: { borderColor: '#BFDBFE' },
  cardAccent: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: C.primary,
  },
  cardMain: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    paddingLeft: 18,
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  cardNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 3 },
  cardName:    { fontSize: 15, fontWeight: '700', color: C.text, flex: 1 },
  statusPill: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: 10 },
  statusPillText: { fontSize: 9, fontWeight: '700', letterSpacing: 0.3 },
  cardComplaint: { fontSize: 12, color: C.sub, marginBottom: 5 },
  cardMeta:      { flexDirection: 'row', alignItems: 'center', gap: 5 },
  cardMetaText:  { fontSize: 11, color: C.muted },
  cardMetaDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: C.border,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingLeft: 18,
    paddingBottom: 10,
    flexWrap: 'wrap',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: C.primarySoft,
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  badgeText: { fontSize: 10, fontWeight: '600', color: C.primary },
  cardMRN:   { marginLeft: 'auto' as any, fontSize: 10, color: C.muted },

  emptyState: {
    alignItems: 'center',
    paddingTop: 48,
    paddingHorizontal: 24,
    gap: 12,
  },
  emptyStateText: { fontSize: 14, color: C.sub, fontWeight: '600' },
});
