import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';

interface DaySelectorProps {
  selectedDate: string;
  onDateChange: (date: string) => void;
}

const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export const DaySelector = React.memo<DaySelectorProps>(
  ({ selectedDate, onDateChange }) => {
    const getWeekDates = () => {
      const today = new Date();
      const currentDay = today.getDay(); // 0 = Sunday, 1 = Monday, etc.
      const mondayOffset = currentDay === 0 ? -6 : 1 - currentDay;

      return DAYS_OF_WEEK.map((day, index) => {
        const date = new Date(today);
        date.setDate(today.getDate() + mondayOffset + index);
        return {
          day,
          date: date.toISOString().split('T')[0],
        };
      });
    };

    const weekDates = getWeekDates();

    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.container}
      >
        {weekDates.map(({ day, date }) => {
          const isSelected = date === selectedDate;
          return (
            <TouchableOpacity
              key={date}
              style={[styles.dayButton, isSelected && styles.dayButtonActive]}
              onPress={() => onDateChange(date)}
            >
              <Text style={[styles.dayText, isSelected && styles.dayTextActive]}>
                {day}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    );
  }
);

DaySelector.displayName = 'DaySelector';

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
    marginBottom: 16,
  },
  dayButton: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    minWidth: 70,
    alignItems: 'center',
  },
  dayButtonActive: {
    backgroundColor: '#1B4F8A',
  },
  dayText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#64748B',
  },
  dayTextActive: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});

export default DaySelector;
