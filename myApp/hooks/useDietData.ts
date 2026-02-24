import { useState, useEffect, useCallback } from 'react';
import { DietDayData, Meal, AddMealRequest } from '@/types/diet';
import { dietApi } from '@/api/dietApi';

interface UseDietDataReturn {
  dietData: DietDayData | null;
  loading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  toggleMealStatus: (mealId: string, currentStatus: boolean) => Promise<void>;
  addMeal: (mealData: AddMealRequest) => Promise<void>;
  deleteMeal: (mealId: string) => Promise<void>;
}

export const useDietData = (date: string): UseDietDataReturn => {
  const [dietData, setDietData] = useState<DietDayData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    if (!date) return;

    try {
      setLoading(true);
      setError(null);
      const data = await dietApi.getDayData(date);
      setDietData(data);
    } catch (err: any) {
      setError(err.message || 'Failed to load diet data');
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleMealStatus = useCallback(
    async (mealId: string, currentStatus: boolean) => {
      try {
        const newStatus = !currentStatus;
        await dietApi.updateMealStatus(mealId, newStatus);

        // Update local state optimistically
        setDietData((prev) => {
          if (!prev) return prev;

          const updatedMeals = prev.meals.map((meal) =>
            meal.id === mealId ? { ...meal, completed: newStatus } : meal
          );

          // Recalculate progress
          const completedMeals = updatedMeals.filter((m) => m.completed);
          const currentCalories = completedMeals.reduce((sum, m) => sum + m.calories, 0);
          const macros = completedMeals.reduce(
            (acc, m) => ({
              protein: acc.protein + m.macros.protein,
              carbs: acc.carbs + m.macros.carbs,
              fat: acc.fat + m.macros.fat,
            }),
            { protein: 0, carbs: 0, fat: 0 }
          );

          return {
            ...prev,
            meals: updatedMeals,
            progress: {
              ...prev.progress,
              currentCalories,
              macros,
            },
          };
        });
      } catch (err: any) {
        throw new Error(err.message || 'Failed to update meal status');
      }
    },
    []
  );

  const addMeal = useCallback(
    async (mealData: AddMealRequest) => {
      try {
        const newMeal = await dietApi.addMeal(mealData);

        // Update local state
        setDietData((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            meals: [...prev.meals, newMeal],
          };
        });
      } catch (err: any) {
        throw new Error(err.message || 'Failed to add meal');
      }
    },
    []
  );

  const deleteMeal = useCallback(async (mealId: string) => {
    try {
      await dietApi.deleteMeal(mealId);

      // Update local state
      setDietData((prev) => {
        if (!prev) return prev;

        const updatedMeals = prev.meals.filter((m) => m.id !== mealId);

        // Recalculate progress
        const completedMeals = updatedMeals.filter((m) => m.completed);
        const currentCalories = completedMeals.reduce((sum, m) => sum + m.calories, 0);
        const macros = completedMeals.reduce(
          (acc, m) => ({
            protein: acc.protein + m.macros.protein,
            carbs: acc.carbs + m.macros.carbs,
            fat: acc.fat + m.macros.fat,
          }),
          { protein: 0, carbs: 0, fat: 0 }
        );

        return {
          ...prev,
          meals: updatedMeals,
          progress: {
            ...prev.progress,
            currentCalories,
            macros,
          },
        };
      });
    } catch (err: any) {
      throw new Error(err.message || 'Failed to delete meal');
    }
  }, []);

  return {
    dietData,
    loading,
    error,
    refetch: fetchData,
    toggleMealStatus,
    addMeal,
    deleteMeal,
  };
};
