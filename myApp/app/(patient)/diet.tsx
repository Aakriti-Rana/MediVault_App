import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  RefreshControl,
  Switch,
  Modal,
  TextInput,
  Alert,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '@/context/AuthContext';
import { useDietData } from '@/hooks/useDietData';
import { DaySelector } from './diet/components/DaySelector';
import { DailyProgressCard } from './diet/components/DailyProgressCard';
import { MealSection } from './diet/components/MealSection';
import { AddMealModal } from './diet/components/AddMealModal';
import { MealType } from '@/types/diet';
import { useReminders, Reminder } from '@/context/RemindersContext';
import { useSession } from '@/context/SessionContext';
import AIDietPlanner from '@/components/AIDietPlanner';
import { AddReminderModal } from './diet/components/AddReminderModal';

type DietTab = 'tracker' | 'ai';

export default function DietScreen() {
  const router = useRouter();
  const { state } = useAuth();
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [modalVisible, setModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showEditReminder, setShowEditReminder] = useState<{ rem: Reminder; timeIndex: number } | null>(null);
  const [editTime, setEditTime] = useState('');
  const [showAddReminder, setShowAddReminder] = useState(false);
  const [editingReminder, setEditingReminder] = useState<Reminder | null>(null);
  const [activeTab, setActiveTab] = useState<DietTab>('tracker');

  const { dietData, loading, error, refetch, toggleMealStatus, addMeal } =
    useDietData(selectedDate);
  const { reminders, activeCount, addReminder, updateReminder, addRemindersFromPrescription, toggleReminder, updateTime, removeReminder } =
    useReminders();
  const { prescriptions, sessions } = useSession();

  // Auto-import prescribed medicines as reminder suggestions
  useEffect(() => {
    if (!prescriptions || prescriptions.length === 0) return;
    const suggestions = prescriptions.flatMap((p) =>
      (p.medicines || []).map((m) => {
        const session = sessions.find((s) => s.id === p.sessionId);
        // default times based on frequency keyword
        const freq = (m.frequency || '').toLowerCase();
        let times: string[] = ['08:00'];
        if (freq.includes('twice') || freq.includes('bd') || freq.includes('2')) times = ['08:00', '20:00'];
        else if (freq.includes('thrice') || freq.includes('tds') || freq.includes('3')) times = ['08:00', '14:00', '20:00'];
        else if (freq.includes('four') || freq.includes('qid') || freq.includes('4')) times = ['08:00', '12:00', '16:00', '20:00'];
        return {
          medicineName: m.name,
          dosage: m.dosage,
          frequencyKey: 'custom' as const,
          frequency: m.frequency,
          times,
          leadTime: 15,
          enabled: true,
          sessionId: p.sessionId,
          doctorName: session?.doctorName ?? p.doctorName ?? '',
        };
      })
    );
    if (suggestions.length > 0) addRemindersFromPrescription(suggestions);
  }, [prescriptions, sessions, addRemindersFromPrescription]);

  // Role-based access control
  useEffect(() => {
    if (!state.isLoading && state.user?.role !== 'patient') {
      router.replace('/(auth)/login' as any);
    }
  }, [state.isLoading, state.user?.role, router]);

  // Prevent rendering until auth check is complete
  if (state.isLoading) {
    return (
      <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#ffffff' }}>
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

  const handleRefresh = async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  };

  const getMealsByType = (type: MealType) => {
    return dietData?.meals.filter((meal) => meal.mealType === type) || [];
  };

  const allMealTypes: MealType[] = ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'];

  if (error && !dietData) {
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

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#F8FAFC' }}>
      <StatusBar style="dark" />

      {/* ── Header + Tab Toggle ─────────────────────────── */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Diet Planner</Text>
        <Text style={styles.headerSubtitle}>Track your daily nutrition</Text>

        {/* Segmented tab bar */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'tracker' && styles.tabItemActive]}
            onPress={() => setActiveTab('tracker')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="restaurant-outline"
              size={16}
              color={activeTab === 'tracker' ? '#1B4F8A' : '#64748B'}
            />
            <Text style={[styles.tabLabel, activeTab === 'tracker' && styles.tabLabelActive]}>
              Meal Tracker
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabItem, activeTab === 'ai' && styles.tabItemActive]}
            onPress={() => setActiveTab('ai')}
            activeOpacity={0.8}
          >
            <Ionicons
              name="sparkles-outline"
              size={16}
              color={activeTab === 'ai' ? '#1B4F8A' : '#64748B'}
            />
            <Text style={[styles.tabLabel, activeTab === 'ai' && styles.tabLabelActive]}>
              AI Diet Plan
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── AI Diet Planner tab ─────────────────────────── */}
      {activeTab === 'ai' ? (
        <AIDietPlanner />
      ) : (
      /* ── Meal Tracker tab (existing content) ──────────── */
      <>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Day Selector */}
        <DaySelector selectedDate={selectedDate} onDateChange={setSelectedDate} />

        {/* Daily Progress Card */}
        {dietData && (
          <DailyProgressCard progress={dietData.progress} loading={loading} />
        )}

        {/* ── Medicine Reminders ────────────────────────────── */}
        <View style={styles.remindersSection}>
          <View style={styles.remindersHeader}>
            <View style={styles.remindersTitleRow}>
              <Ionicons name="alarm-outline" size={18} color="#1B4F8A" />
              <Text style={styles.remindersTitle}>Medicine Reminders</Text>
              {activeCount > 0 && (
                <View style={styles.remindersActiveBadge}>
                  <Text style={styles.remindersActiveBadgeText}>{activeCount} active</Text>
                </View>
              )}
            </View>
            <TouchableOpacity
              style={styles.addReminderBtn}
              onPress={() => { setEditingReminder(null); setShowAddReminder(true); }}
            >
              <Ionicons name="add" size={15} color="#1B4F8A" />
              <Text style={styles.addReminderBtnText}>Add Reminder</Text>
            </TouchableOpacity>
          </View>

          {reminders.length === 0 ? (
            <View style={styles.remindersEmpty}>
              <Ionicons name="medkit-outline" size={36} color="#CBD5E1" />
              <Text style={styles.remindersEmptyText}>No medicine reminders</Text>
              <Text style={styles.remindersEmptyHint}>
                Reminders from your doctor's prescriptions will appear here automatically.
              </Text>
            </View>
          ) : (
            reminders.map((rem) => (
              <View key={rem.id} style={[styles.reminderCard, !rem.enabled && styles.reminderCardDisabled]}>
                {/* Top row */}
                <View style={styles.reminderCardTop}>
                  <View style={styles.reminderMedIcon}>
                    <Ionicons name="medical-outline" size={18} color="#1B4F8A" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.reminderName, !rem.enabled && { color: '#94A3B8' }]}>
                      {rem.medicineName}
                    </Text>
                    <Text style={styles.reminderMeta}>
                      {rem.dosage ? `${rem.dosage} · ` : ''}{rem.frequency}
                    </Text>
                    {rem.doctorName ? (
                      <Text style={styles.reminderDoctor}>Dr. {rem.doctorName}</Text>
                    ) : null}
                  </View>
                  <View style={styles.reminderActions}>
                    <Switch
                      value={rem.enabled}
                      onValueChange={() => toggleReminder(rem.id)}
                      trackColor={{ false: '#E2E8F0', true: '#BFDBFE' }}
                      thumbColor={rem.enabled ? '#1B4F8A' : '#94A3B8'}
                    />
                    {/* Edit button */}
                    <TouchableOpacity
                      style={styles.reminderEditBtn}
                      onPress={() => { setEditingReminder(rem); setShowAddReminder(true); }}
                    >
                      <Ionicons name="create-outline" size={16} color="#0369A1" />
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.reminderDeleteBtn}
                      onPress={() => {
                        const doRemove = () => removeReminder(rem.id);
                        if (Platform.OS === 'web') {
                          if (window.confirm(`Remove reminder for ${rem.medicineName}?`)) doRemove();
                        } else {
                          Alert.alert('Remove Reminder', `Remove reminder for ${rem.medicineName}?`, [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Remove', style: 'destructive', onPress: doRemove },
                          ]);
                        }
                      }}
                    >
                      <Ionicons name="trash-outline" size={16} color="#B91C1C" />
                    </TouchableOpacity>
                  </View>
                </View>
                {/* Times row */}
                {rem.enabled && (
                  <View style={styles.reminderTimesRow}>
                    <Ionicons name="time-outline" size={13} color="#64748B" style={{ marginRight: 4 }} />
                    {rem.times.map((t, i) => (
                      <TouchableOpacity
                        key={i}
                        style={styles.reminderTimePill}
                        onPress={() => { setShowEditReminder({ rem, timeIndex: i }); setEditTime(t); }}
                      >
                        <Text style={styles.reminderTimePillText}>{t}</Text>
                      </TouchableOpacity>
                    ))}
                    <Text style={styles.reminderTimesHint}>Tap time to edit</Text>
                  </View>
                )}
              </View>
            ))
          )}
        </View>

        {/* Today's Meals Section */}
        <View style={styles.mealsHeader}>
          <Text style={styles.mealsTitle}>Today's Meals</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="add" size={20} color="#1B4F8A" />
            <Text style={styles.addButtonText}>Add Meal</Text>
          </TouchableOpacity>
        </View>

        {/* Meals by Type */}
        {loading && !dietData ? (
          <View style={styles.loadingMeals}>
            <ActivityIndicator size="large" color="#1B4F8A" />
          </View>
        ) : (
          <View style={styles.mealsContainer}>
            {allMealTypes.map((type) => (
              <MealSection
                key={type}
                mealType={type}
                meals={getMealsByType(type)}
                onToggleComplete={toggleMealStatus}
              />
            ))}

            {dietData && dietData.meals.length === 0 && (
              <View style={styles.emptyState}>
                <Ionicons name="restaurant-outline" size={64} color="#CBD5E1" />
                <Text style={styles.emptyText}>No meals added yet</Text>
                <Text style={styles.emptySubtext}>Tap "Add Meal" to get started</Text>
              </View>
            )}
          </View>
        )}
      </ScrollView>

      {/* Add Reminder Modal */}
      <AddReminderModal
        visible={showAddReminder}
        onClose={() => { setShowAddReminder(false); setEditingReminder(null); }}
        editingReminder={editingReminder}
        onSave={(r) => {
          if (editingReminder) {
            updateReminder(editingReminder.id, r);
          } else {
            addReminder(r);
          }
        }}
      />

      {/* Add Meal Modal */}
      <AddMealModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSubmit={addMeal}
        selectedDate={selectedDate}
      />

      {/* Edit Reminder Time Modal */}
      <Modal
        visible={!!showEditReminder}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEditReminder(null)}
      >
        <View style={styles.editTimeOverlay}>
          <View style={styles.editTimeSheet}>
            <Text style={styles.editTimeTitle}>Edit Reminder Time</Text>
            <Text style={styles.editTimeSub}>{showEditReminder?.rem.medicineName}</Text>
            <TextInput
              style={styles.editTimeInput}
              value={editTime}
              onChangeText={setEditTime}
              placeholder="HH:MM"
              placeholderTextColor="#94A3B8"
              maxLength={5}
              keyboardType="numbers-and-punctuation"
            />
            <View style={styles.editTimeBtns}>
              <TouchableOpacity
                style={styles.editTimeCancelBtn}
                onPress={() => setShowEditReminder(null)}
              >
                <Text style={styles.editTimeCancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.editTimeSaveBtn}
                onPress={() => {
                  if (showEditReminder) {
                    updateTime(showEditReminder.rem.id, showEditReminder.timeIndex, editTime);
                  }
                  setShowEditReminder(null);
                }}
              >
                <Text style={styles.editTimeSaveText}>Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
      </>
      )}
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
  scrollView: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    paddingBottom: 100,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 25,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 5,
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 15,
    color: '#1B4F8A',
    marginBottom:15,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#EDF2F7',
    borderRadius: 12,
    padding: 3,
    marginTop: 14,
  },
  tabItem: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
  },
  tabItemActive: {
    backgroundColor: '#FFFFFF',
    boxShadow: '0px 1px 3px rgba(0,0,0,0.08)',
    elevation: 2,
  },
  tabLabel: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  tabLabelActive: {
    color: '#1B4F8A',
    fontWeight: '600',
  },
  mealsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  mealsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 4,
  },
  addButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1B4F8A',
  },
  loadingMeals: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  mealsContainer: {
    backgroundColor: '#FFFFFF',
  },
  emptyState: {
    paddingVertical: 60,
    alignItems: 'center',
  },
  emptyText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#CBD5E1',
    marginTop: 8,
  },

  // ── Medicine Reminders ────────────────────────────────────
  remindersSection: {
    marginHorizontal: 0,
    marginBottom: 16,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E2E8F0',
  },
  remindersHeader: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addReminderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 3,
  },
  addReminderBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#1B4F8A',
  },
  remindersTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  remindersTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    flex: 1,
  },
  remindersActiveBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
  },
  remindersActiveBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1B4F8A',
  },
  remindersEmpty: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 32,
  },
  remindersEmptyText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#94A3B8',
  },
  remindersEmptyHint: {
    fontSize: 12,
    color: '#CBD5E1',
    textAlign: 'center',
  },
  reminderCard: {
    marginHorizontal: 12,
    marginBottom: 10,
    marginTop: 4,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  reminderCardDisabled: {
    opacity: 0.55,
  },
  reminderCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  reminderMedIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  reminderName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 2,
  },
  reminderMeta: {
    fontSize: 12,
    color: '#475569',
    marginBottom: 2,
  },
  reminderDoctor: {
    fontSize: 11,
    color: '#0369A1',
    fontWeight: '500',
  },
  reminderActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  reminderEditBtn: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reminderDeleteBtn: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  reminderTimesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 8,
    gap: 6,
  },
  reminderTimePill: {
    backgroundColor: '#1B4F8A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  reminderTimePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  reminderTimesHint: {
    fontSize: 10,
    color: '#94A3B8',
    marginLeft: 4,
  },

  // ── Edit Time Modal ────────────────────────────────────────
  editTimeOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  editTimeSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 340,
  },
  editTimeTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  editTimeSub: {
    fontSize: 13,
    color: '#475569',
    marginBottom: 16,
  },
  editTimeInput: {
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 20,
    fontWeight: '700',
    color: '#0F172A',
    textAlign: 'center',
    marginBottom: 20,
    letterSpacing: 3,
  },
  editTimeBtns: {
    flexDirection: 'row',
    gap: 10,
  },
  editTimeCancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  editTimeCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
  },
  editTimeSaveBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#1B4F8A',
    alignItems: 'center',
  },
  editTimeSaveText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
});
