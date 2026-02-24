import apiClient from './apiClient';
import {
  DietDayData,
  AddMealRequest,
  UpdateMealStatusRequest,
  Meal,
} from '@/types/diet';
import * as SecureStore from 'expo-secure-store';

// Demo data for diet planner
const DUMMY_DIET_DATA: Record<string, DietDayData> = {
  '2026-02-24': {
    date: '2026-02-24',
    dayOfWeek: 'Mon',
    progress: {
      currentCalories: 870,
      targetCalories: 2000,
      macros: {
        protein: 100,
        carbs: 152,
        fat: 46,
      },
    },
    meals: [
      {
        id: 'meal-1',
        name: 'Oatmeal with fruits & nuts',
        time: '8:00 AM',
        calories: 350,
        macros: { protein: 12, carbs: 55, fat: 10 },
        completed: true,
        mealType: 'BREAKFAST',
      },
      {
        id: 'meal-2',
        name: 'Grilled chicken salad with quinoa',
        time: '1:00 PM',
        calories: 520,
        macros: { protein: 38, carbs: 45, fat: 18 },
        completed: true,
        mealType: 'LUNCH',
      },
      {
        id: 'meal-3',
        name: 'Greek yogurt with berries',
        time: '4:30 PM',
        calories: 180,
        macros: { protein: 15, carbs: 22, fat: 4 },
        completed: false,
        mealType: 'SNACK',
      },
    ],
  },
  '2026-02-25': {
    date: '2026-02-25',
    dayOfWeek: 'Tue',
    progress: {
      currentCalories: 1050,
      targetCalories: 2000,
      macros: {
        protein: 85,
        carbs: 120,
        fat: 35,
      },
    },
    meals: [
      {
        id: 'meal-4',
        name: 'Scrambled eggs with toast',
        time: '8:30 AM',
        calories: 400,
        macros: { protein: 25, carbs: 35, fat: 15 },
        completed: true,
        mealType: 'BREAKFAST',
      },
      {
        id: 'meal-5',
        name: 'Lentil soup with bread',
        time: '1:00 PM',
        calories: 450,
        macros: { protein: 20, carbs: 60, fat: 12 },
        completed: true,
        mealType: 'LUNCH',
      },
      {
        id: 'meal-6',
        name: 'Apple with almond butter',
        time: '4:00 PM',
        calories: 200,
        macros: { protein: 8, carbs: 25, fat: 8 },
        completed: false,
        mealType: 'SNACK',
      },
    ],
  },
};

export const dietApi = {
  /**
   * Get diet data for a specific date
   */
  getDayData: async (date: string): Promise<DietDayData> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      if (isDemoMode) {
        // Return dummy data for demo mode
        return (
          DUMMY_DIET_DATA[date] || {
            date,
            dayOfWeek: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
            progress: {
              currentCalories: 0,
              targetCalories: 2000,
              macros: { protein: 0, carbs: 0, fat: 0 },
            },
            meals: [],
          }
        );
      }

      const response = await apiClient.get<DietDayData>(`/patient/diet/${date}`);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to load diet data. Please try again.');
    }
  },

  /**
   * Add a new meal
   */
  addMeal: async (mealData: AddMealRequest): Promise<Meal> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      if (isDemoMode) {
        // Simulate adding meal in demo mode
        const newMeal: Meal = {
          id: `meal-${Date.now()}`,
          name: mealData.name,
          time: mealData.time,
          calories: mealData.calories,
          macros: {
            protein: mealData.protein,
            carbs: mealData.carbs,
            fat: mealData.fat,
          },
          completed: false,
          mealType: mealData.mealType,
        };
        return newMeal;
      }

      const response = await apiClient.post<Meal>('/patient/diet/meals', mealData);
      return response.data;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to add meal. Please try again.');
    }
  },

  /**
   * Update meal completion status
   */
  updateMealStatus: async (
    mealId: string,
    completed: boolean
  ): Promise<void> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      if (isDemoMode) {
        // Simulate success in demo mode
        return;
      }

      await apiClient.patch(`/patient/diet/meals/${mealId}`, { completed });
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to update meal status. Please try again.');
    }
  },

  /**
   * Delete a meal
   */
  deleteMeal: async (mealId: string): Promise<void> => {
    try {
      const token = await SecureStore.getItemAsync('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      if (isDemoMode) {
        // Simulate success in demo mode
        return;
      }

      await apiClient.delete(`/patient/diet/meals/${mealId}`);
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to delete meal. Please try again.');
    }
  },
};
