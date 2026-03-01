import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { SessionProvider } from '@/context/SessionContext';
import { RemindersProvider } from '@/context/RemindersContext';

export const unstable_settings = {
  anchor: '(tabs)',
};

function RootLayoutNav() {
  const colorScheme = useColorScheme();
  const { state } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    // Wait for auth state to be restored
    if (state.isLoading) return;

    const inAuthGroup = segments[0] === '(auth)';
    const inPatientGroup = segments[0] === '(patient)';
    const inDoctorGroup = segments[0] === '(doctor)';

    if (!state.isAuthenticated && !inAuthGroup) {
      // Redirect to login if not authenticated
      router.replace('/(auth)/login');
    } else if (state.isAuthenticated && inAuthGroup) {
      // Redirect based on user role after successful login
      if (state.user?.role === 'patient') {
        router.replace('/(patient)/home');
      } else if (state.user?.role === 'doctor') {
        router.replace('/(doctor)/dashboard');
      } else if (state.user?.role === 'admin') {
        router.replace('/(tabs)');
      } else {
        // Fallback to tabs
        router.replace('/(tabs)');
      }
    } else if (state.isAuthenticated && state.user?.role === 'patient' && !inPatientGroup) {
      // Ensure patients stay in patient group
      router.replace('/(patient)/home');
    } else if (state.isAuthenticated && state.user?.role === 'doctor' && !inDoctorGroup) {
      // Ensure doctors stay in doctor group
      router.replace('/(doctor)/dashboard');
    }
  }, [state.isAuthenticated, state.isLoading, state.user?.role, segments]);

  return (
    <ThemeProvider value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
      <Stack>
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(patient)" options={{ headerShown: false }} />
        <Stack.Screen name="(doctor)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="modal" options={{ presentation: 'modal', title: 'Modal' }} />
      </Stack>
    </ThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" backgroundColor="#000000" />
      <AuthProvider>
        <SessionProvider>
          <RemindersProvider>
            <RootLayoutNav />
          </RemindersProvider>
        </SessionProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
