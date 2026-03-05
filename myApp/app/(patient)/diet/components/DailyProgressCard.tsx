import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DailyProgress } from '@/types/diet';

interface DailyProgressCardProps {
  progress: DailyProgress;
  loading: boolean;
}

export const DailyProgressCard = React.memo<DailyProgressCardProps>(
  ({ progress, loading }) => {
    if (loading) {
      return (
        <View style={styles.card}>
          <View style={styles.skeletonHeader} />
          <View style={styles.skeletonBar} />
          <View style={styles.macrosRow}>
            {[1, 2, 3].map((i) => (
              <View key={i} style={styles.skeletonMacro} />
            ))}
          </View>
        </View>
      );
    }

    const progressPercentage = Math.min(
      (progress.currentCalories / progress.targetCalories) * 100,
      100
    );

    return (
      <View style={styles.card}>
        <View style={styles.header}>
          <Text style={styles.title}>Daily Progress</Text>
          <Text style={styles.calorieText}>
            {progress.currentCalories} / {progress.targetCalories} kcal
          </Text>
        </View>

        <View style={styles.progressBarContainer}>
          <View style={styles.progressBarBackground}>
            <View
              style={[styles.progressBarFill, { width: `${progressPercentage}%` as any }]}
            />
          </View>
        </View>

        <View style={styles.macrosRow}>
          <View style={styles.macroItem}>
            <Ionicons name="flame" size={20} color="#94A3B8" />
            <Text style={styles.macroValue}>{progress.macros.protein}g</Text>
            <Text style={styles.macroLabel}>Protein</Text>
          </View>
          <View style={styles.macroItem}>
            <Ionicons name="nutrition" size={20} color="#94A3B8" />
            <Text style={styles.macroValue}>{progress.macros.carbs}g</Text>
            <Text style={styles.macroLabel}>Carbs</Text>
          </View>
          <View style={styles.macroItem}>
            <Ionicons name="water" size={20} color="#94A3B8" />
            <Text style={styles.macroValue}>{progress.macros.fat}g</Text>
            <Text style={styles.macroLabel}>Fat</Text>
          </View>
        </View>
      </View>
    );
  }
);

DailyProgressCard.displayName = 'DailyProgressCard';

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  calorieText: {
    fontSize: 13,
    fontWeight: '500',
    color: '#64748B',
  },
  progressBarContainer: {
    marginBottom: 20,
  },
  progressBarBackground: {
    height: 10,
    backgroundColor: '#F1F5F9',
    borderRadius: 5,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 5,
    backgroundColor: '#1B4F8A',
  },
  macrosRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  macroItem: {
    alignItems: 'center',
    gap: 4,
  },
  macroValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
    marginTop: 4,
  },
  macroLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  skeletonHeader: {
    width: '50%',
    height: 20,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 16,
  },
  skeletonBar: {
    height: 10,
    backgroundColor: '#E2E8F0',
    borderRadius: 5,
    marginBottom: 20,
  },
  skeletonMacro: {
    width: 60,
    height: 60,
    backgroundColor: '#E2E8F0',
    borderRadius: 8,
  },
});

export default DailyProgressCard;
