import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Meal } from '@/types/diet';

interface MealItemProps {
  meal: Meal;
  onToggleComplete: (mealId: string, currentStatus: boolean) => Promise<void>;
}

export const MealItem = React.memo<MealItemProps>(({ meal, onToggleComplete }) => {
  const [updating, setUpdating] = React.useState(false);

  const handleToggle = async () => {
    if (updating) return;
    try {
      setUpdating(true);
      await onToggleComplete(meal.id, meal.completed);
    } catch (error) {
      console.error('Failed to toggle meal:', error);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[styles.checkbox, meal.completed && styles.checkboxChecked]}
        onPress={handleToggle}
        disabled={updating}
      >
        {meal.completed && <Ionicons name="checkmark" size={18} color="#FFFFFF" />}
      </TouchableOpacity>

      <View style={styles.content}>
        <Text style={[styles.mealName, meal.completed && styles.mealNameCompleted]}>
          {meal.name}
        </Text>
        <View style={styles.detailsRow}>
          <Text style={styles.time}>{meal.time}</Text>
          <Text style={styles.separator}>·</Text>
          <Text style={styles.calories}>{meal.calories} kcal</Text>
          <Text style={styles.separator}>·</Text>
          <Text style={styles.macros}>
            P:{meal.macros.protein}g C:{meal.macros.carbs}g F:{meal.macros.fat}g
          </Text>
        </View>
      </View>
    </View>
  );
});

MealItem.displayName = 'MealItem';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingVertical: 12,
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#CBD5E1',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    marginTop: 2,
  },
  checkboxChecked: {
    backgroundColor: '#15803D',
    borderColor: '#15803D',
  },
  content: {
    flex: 1,
  },
  mealName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1E293B',
    marginBottom: 4,
  },
  mealNameCompleted: {
    textDecorationLine: 'line-through',
    color: '#94A3B8',
  },
  detailsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  time: {
    fontSize: 13,
    color: '#64748B',
  },
  separator: {
    fontSize: 13,
    color: '#CBD5E1',
    marginHorizontal: 6,
  },
  calories: {
    fontSize: 13,
    color: '#64748B',
  },
  macros: {
    fontSize: 13,
    color: '#94A3B8',
  },
});

export default MealItem;
