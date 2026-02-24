export type MealType = 'BREAKFAST' | 'LUNCH' | 'SNACK' | 'DINNER';

export interface MacroNutrients {
  protein: number; // in grams
  carbs: number; // in grams
  fat: number; // in grams
}

export interface Meal {
  id: string;
  name: string;
  time: string; // e.g., "8:00 AM"
  calories: number;
  macros: MacroNutrients;
  completed: boolean;
  mealType: MealType;
}

export interface DailyProgress {
  currentCalories: number;
  targetCalories: number;
  macros: MacroNutrients;
}

export interface DietDayData {
  date: string; // ISO date string
  dayOfWeek: string; // "Mon", "Tue", etc.
  progress: DailyProgress;
  meals: Meal[];
}

export interface AddMealRequest {
  date: string;
  mealType: MealType;
  name: string;
  time: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface UpdateMealStatusRequest {
  mealId: string;
  completed: boolean;
}
