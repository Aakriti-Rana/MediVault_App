import { DarkTheme, DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import 'react-native-reanimated';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useColorScheme } from '@/hooks/use-color-scheme';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { SessionProvider } from '@/context/SessionContext';
import { RemindersProvider } from '@/context/RemindersContext';

// ── Global Error Boundary ──────────────────────────────────────
// Expo Router will catch unhandled errors and render this component.
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <View style={ebStyles.container}>
      <Text style={ebStyles.icon}>⚠️</Text>
      <Text style={ebStyles.title}>Something went wrong</Text>
      <Text style={ebStyles.message}>{error.message}</Text>
      <TouchableOpacity style={ebStyles.retryBtn} onPress={retry}>
        <Text style={ebStyles.retryText}>Try Again</Text>
      </TouchableOpacity>
    </View>
  );
}

const ebStyles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC', padding: 24 },
  icon: { fontSize: 48, marginBottom: 16 },
  title: { fontSize: 20, fontWeight: '700', color: '#1E293B', marginBottom: 8 },
  message: { fontSize: 14, color: '#64748B', textAlign: 'center', lineHeight: 20, marginBottom: 24 },
  retryBtn: { backgroundColor: '#1B4F8A', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 10 },
  retryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});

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
      } else if (state.user?.role === 'hospital_admin') {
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
