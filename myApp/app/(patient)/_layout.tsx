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
                    boxShadow: '0px -2px 8px rgba(0,0,0,0.10)',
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
                name="reports"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="session"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="session/index"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="session/[id]"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="session/components/AIChatTab"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="session/components/LabTab"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="session/components/ReportsTab"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="session/components/NewSessionModal"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="session/components/RxTab"
                options={{
                    href: null,
                }}
            />

            <Tabs.Screen
                name="profile/components/ProfileHeader"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="profile/components/InfoCard"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="profile/components/EditProfileModal"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="diet/components/DaySelector"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="diet/components/DailyProgressCard"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="diet/components/MealSection"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="diet/components/MealItem"
                options={{
                    href: null,
                }}
            />
            <Tabs.Screen
                name="diet/components/AddMealModal"
                options={{
                    href: null,
                }}
            />
        </Tabs>
    );
}
