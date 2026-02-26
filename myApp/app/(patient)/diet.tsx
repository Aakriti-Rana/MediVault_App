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
import { useAuth } from '@/context/AuthContext';
import { useDietData } from '@/hooks/useDietData';
import { DaySelector } from './diet/components/DaySelector';
import { DailyProgressCard } from './diet/components/DailyProgressCard';
import { MealSection } from './diet/components/MealSection';
import { AddMealModal } from './diet/components/AddMealModal';
import { MealType } from '@/types/diet';

export default function DietScreen() {
  const router = useRouter();
  const { state } = useAuth();
  const [selectedDate, setSelectedDate] = useState(
    new Date().toISOString().split('T')[0]
  );
  const [modalVisible, setModalVisible] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const { dietData, loading, error, refetch, toggleMealStatus, addMeal } =
    useDietData(selectedDate);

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
          <ActivityIndicator size="large" color="#3B82F6" />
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
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: '#000000' }}>
      <StatusBar style="dark" />
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Diet Planner</Text>
          <Text style={styles.headerSubtitle}>Track your daily nutrition</Text>
        </View>

        {/* Day Selector */}
        <DaySelector selectedDate={selectedDate} onDateChange={setSelectedDate} />

        {/* Daily Progress Card */}
        {dietData && (
          <DailyProgressCard progress={dietData.progress} loading={loading} />
        )}

        {/* Today's Meals Section */}
        <View style={styles.mealsHeader}>
          <Text style={styles.mealsTitle}>Today's Meals</Text>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setModalVisible(true)}
          >
            <Ionicons name="add" size={20} color="#3B82F6" />
            <Text style={styles.addButtonText}>Add Meal</Text>
          </TouchableOpacity>
        </View>

        {/* Meals by Type */}
        {loading && !dietData ? (
          <View style={styles.loadingMeals}>
            <ActivityIndicator size="large" color="#3B82F6" />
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

      {/* Add Meal Modal */}
      <AddMealModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSubmit={addMeal}
        selectedDate={selectedDate}
      />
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
    fontSize: 28,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 20,
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 15,
    color: '#3B82F6',
  },
  mealsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  mealsTitle: {
    fontSize: 20,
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
    color: '#3B82F6',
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
    fontSize: 18,
    fontWeight: '600',
    color: '#94A3B8',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#CBD5E1',
    marginTop: 8,
  },
});
