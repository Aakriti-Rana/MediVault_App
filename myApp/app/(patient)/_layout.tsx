import { Tabs, Redirect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Platform } from 'react-native';
import { useAuth } from '@/context/AuthContext';

export default function PatientLayout() {
    const { state } = useAuth();

    // Redirect if not patient
    if (state.user?.role !== 'patient') {
        return <Redirect href="/login" />;
    }

    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: '#2563EB',
                tabBarInactiveTintColor: '#94A3B8',
                tabBarStyle: {
                    backgroundColor: '#FFFFFF',
                    borderTopWidth: 1,
                    borderTopColor: '#F1F5F9',
                    height: Platform.OS === 'ios' ? 88 : 65,
                    paddingBottom: Platform.OS === 'ios' ? 32 : 12,
                    paddingTop: 1,
                    elevation: 50,
                    shadowColor: '#000',
                    shadowOffset: { width: 0, height: -2 },
                    shadowOpacity: 0.1,
                    shadowRadius: 8,

                },
                tabBarLabelStyle: {
                    fontSize: 12,
                    fontWeight: '600',
                },
            }}
        >
            <Tabs.Screen
                name="home"
                options={{
                    title: 'Home',
                    tabBarIcon: ({ color, size }) => (
                        <Ionicons name="home" size={size} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="sessions"
                options={{
                    title: 'Sessions',
                    tabBarIcon: ({ color, size }) => (
                        <Ionicons name="calendar-outline" size={size} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="diet"
                options={{
                    title: 'Diet',
                    tabBarIcon: ({ color, size }) => (
                        <Ionicons name="nutrition" size={size} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="profile"
                options={{
                    title: 'Profile',
                    tabBarIcon: ({ color, size }) => (
                        <Ionicons name="person-outline" size={size} color={color} />
                    ),
                }}
            />
            <Tabs.Screen
                name="session"
                options={{
                    tabBarButton: () => null,
                }}
            />

            <Tabs.Screen
                name="profile/components/InfoCard"
                options={{
                    tabBarButton: () => null,
                }}
            />
            <Tabs.Screen
                name="profile/components/EditProfileModal"
                options={{
                    tabBarButton: () => null,
                }}
            />
            <Tabs.Screen
                name="diet/components/DaySelector"
                options={{
                    tabBarButton: () => null,
                }}
            />
            <Tabs.Screen
                name="diet/components/DailyProgressCard"
                options={{
                    tabBarButton: () => null,
                }}
            />
            <Tabs.Screen
                name="diet/components/MealSection"
                options={{
                    tabBarButton: () => null,
                }}
            />
            <Tabs.Screen
                name="diet/components/MealItem"
                options={{
                    tabBarButton: () => null,
                }}
            />
            <Tabs.Screen
                name="diet/components/AddMealModal"
                options={{
                    tabBarButton: () => null,
                }}
            />
        </Tabs>
    );
}
