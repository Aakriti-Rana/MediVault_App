import apiClient from './apiClient';
import dietClient from './dietClient';
import {
  DietDayData,
  AddMealRequest,
  UpdateMealStatusRequest,
  Meal,
} from '@/types/diet';
import { getToken } from './tokenStorage';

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
      const token = await getToken('userToken');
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

      // Backend does not have diet-tracking routes yet — return empty data
      // to avoid noisy 404 console errors on every load.
      const emptyDay: DietDayData = {
        date,
        dayOfWeek: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
        progress: {
          currentCalories: 0,
          targetCalories: 2000,
          macros: { protein: 0, carbs: 0, fat: 0 },
        },
        meals: [],
      };
      return emptyDay;
    } catch (error: any) {
      // Backend may not have diet tracking routes yet — return empty day on 404
      if (error.response?.status === 404) {
        return {
          date,
          dayOfWeek: new Date(date).toLocaleDateString('en-US', { weekday: 'short' }),
          progress: {
            currentCalories: 0,
            targetCalories: 2000,
            macros: { protein: 0, carbs: 0, fat: 0 },
          },
          meals: [],
        } as DietDayData;
      }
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
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      // Backend does not have diet-tracking routes yet — stub locally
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
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      // Backend does not have diet-tracking routes yet — no-op
      return;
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
      const token = await getToken('userToken');
      const isDemoMode = token?.startsWith('demo-jwt-token-');

      // Backend does not have diet-tracking routes yet — no-op
      return;
    } catch (error: any) {
      if (error.response?.data?.message) {
        throw new Error(error.response.data.message);
      }
      throw new Error('Failed to delete meal. Please try again.');
    }
  },
};

// ── Real Diet Microservice API ───────────────────────────────
// These map to the FastAPI diet service at /api/v1/diet/...
// Use these when the diet UI is updated to the session-based model.

export interface DietSession {
  id: string;
  patient_id: string;
  status: string;
  plan?: any;
  created_at: string;
  completed_at?: string;
}

export const dietSessionApi = {
  /** Create a diet session and generate an AI diet plan */
  createSession: async (): Promise<DietSession> => {
    const res = await dietClient.post('/sessions', {});
    return res.data;
  },

  /** Get a specific diet session */
  getSession: async (sessionId: string): Promise<DietSession> => {
    const res = await dietClient.get(`/sessions/${sessionId}`);
    return res.data;
  },

  /** List all diet sessions for the current patient */
  listSessions: async (): Promise<DietSession[]> => {
    const res = await dietClient.get('/sessions');
    return res.data?.sessions ?? [];
  },

  /** Send a chat message in a diet session */
  chat: async (sessionId: string, message: string): Promise<string> => {
    const res = await dietClient.post(`/sessions/${sessionId}/chat`, { message });
    return res.data?.reply ?? '';
  },

  /** Get chat messages for a diet session */
  getMessages: async (sessionId: string): Promise<any[]> => {
    const res = await dietClient.get(`/sessions/${sessionId}/messages`);
    return res.data?.messages ?? [];
  },

  /** Mark a diet session as complete */
  completeSession: async (sessionId: string): Promise<void> => {
    await dietClient.patch(`/sessions/${sessionId}/complete`);
  },

  /** Delete a diet session */
  deleteSession: async (sessionId: string): Promise<void> => {
    await dietClient.delete(`/sessions/${sessionId}`);
  },
};
