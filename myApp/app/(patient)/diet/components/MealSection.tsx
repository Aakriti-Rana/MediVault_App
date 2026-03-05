import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Meal, MealType } from '@/types/diet';
import { MealItem } from './MealItem';

interface MealSectionProps {
  mealType: MealType;
  meals: Meal[];
  onToggleComplete: (mealId: string, currentStatus: boolean) => Promise<void>;
}

const MEAL_ICONS: Record<MealType, keyof typeof Ionicons.glyphMap> = {
  BREAKFAST: 'cafe',
  LUNCH: 'restaurant',
  SNACK: 'ice-cream',
  DINNER: 'moon',
};

export const MealSection = React.memo<MealSectionProps>(
  ({ mealType, meals, onToggleComplete }) => {
    if (meals.length === 0) return null;

    return (
      <View style={styles.section}>
        <View style={styles.header}>
          <Ionicons name={MEAL_ICONS[mealType]} size={20} color="#64748B" />
          <Text style={styles.headerText}>{mealType}</Text>
        </View>
        <View style={styles.mealsList}>
          {meals.map((meal) => (
            <MealItem key={meal.id} meal={meal} onToggleComplete={onToggleComplete} />
          ))}
        </View>
      </View>
    );
  }
);

MealSection.displayName = 'MealSection';

const styles = StyleSheet.create({
  section: {
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  headerText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  mealsList: {
    backgroundColor: '#FFFFFF',
  },
});

export default MealSection;
