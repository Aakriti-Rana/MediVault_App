import React, { useState } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/context/AuthContext';
import { UserRole } from '@/types/auth';
import { Ionicons } from '@expo/vector-icons';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [staffId, setStaffId] = useState('');
  const [mpin, setMpin] = useState('');
  const [selectedRole, setSelectedRole] = useState<'patient' | 'staff'>('patient');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showMpin, setShowMpin] = useState(false);

  const { login } = useAuth();
  const router = useRouter();

  const validateInputs = (): boolean => {
    // Clear previous error
    setError('');

    if (selectedRole === 'patient') {
      // Email validation for patients
      if (!email.trim()) {
        setError('Please enter your email');
        return false;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email.trim())) {
        setError('Please enter a valid email address');
        return false;
      }
    } else {
      // Staff ID validation
      if (!staffId.trim()) {
        setError('Please enter your Staff ID');
        return false;
      }

      if (!/^\d+$/.test(staffId.trim())) {
        setError('Staff ID must contain only numbers');
        return false;
      }
    }

    // MPIN validation
    if (!mpin.trim()) {
      setError('Please enter your MPIN');
      return false;
    }

    if (!/^\d+$/.test(mpin)) {
      setError('MPIN must contain only digits');
      return false;
    }

    if (mpin.length !== 6) {
      setError('MPIN must be exactly 6 digits');
      return false;
    }

    return true;
  };

  const handleLogin = async () => {
    // Prevent multiple clicks
    if (isLoading) return;

    // Validate inputs
    if (!validateInputs()) return;

    setIsLoading(true);

    try {
      // DEMO MODE: Bypass API for testing UI navigation
      const identifier = selectedRole === 'patient' ? email.trim().toLowerCase() : staffId.trim();
      const isDemoLogin = 
        (selectedRole === 'patient' && identifier === 'demo@patient.com' && mpin === '123456') ||
        (selectedRole === 'staff' && mpin === '123456');

      if (isDemoLogin) {
        // Mock login for demo purposes
        await login(identifier, mpin.trim(), selectedRole === 'patient' ? 'patient' : 'doctor');
        return;
      }

      // Use email for patients, staffId for staff
      // Map 'staff' to appropriate role (doctor or admin)
      const role: UserRole = selectedRole === 'patient' ? 'patient' : 'doctor';
      await login(identifier, mpin.trim(), role);
      // Navigation will be handled by _layout.tsx based on auth state
    } catch (err: any) {
      const errorMessage = err.message || 'Login failed. Please check your credentials and try again.';
      setError(errorMessage);
      Alert.alert('Login Failed', errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleForgotMpin = () => {
    if (isLoading) return;
    
    // Navigate to forgot-mpin screen with email and role pre-filled if available
    router.push({
      pathname: './forgot-mpin' as any,
      params: {
        email: email.trim() || '',
        role: selectedRole,
      },
    });
  };

  const handleRegister = () => {
    if (isLoading) return;
    
    router.push('./register' as any);
  };

  const handleEmailChange = (text: string) => {
    setEmail(text);
    if (error) setError('');
  };

  const handleStaffIdChange = (text: string) => {
    setStaffId(text);
    if (error) setError('');
  };

  const handleMpinChange = (text: string) => {
    const numericValue = text.replace(/[^0-9]/g, '').slice(0, 6);
    setMpin(numericValue);
    if (error) setError('');
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {/* Header with Logo */}
          <View style={styles.header}>
            <View style={styles.logoContainer}>
              <Ionicons name="shield-checkmark" size={48} color="#3B82F6" />
            </View>
            <Text style={styles.appTitle}>MediVault</Text>
            <Text style={styles.appSubtitle}>Your Health. Secured. Simplified.</Text>
          </View>

          {/* Role Toggle */}
          <View 
            style={styles.roleContainer}
            accessibilityRole="radiogroup"
            accessibilityLabel="Select user role"
          >
            <TouchableOpacity
              style={[
                styles.roleButton,
                styles.roleButtonLeft,
                selectedRole === 'patient' && styles.roleButtonActive,
              ]}
              onPress={() => !isLoading && setSelectedRole('patient')}
              disabled={isLoading}
              accessibilityRole="radio"
              accessibilityLabel="Patient role"
              accessibilityState={{ checked: selectedRole === 'patient', disabled: isLoading }}
            >
              <Text
                style={[
                  styles.roleButtonText,
                  selectedRole === 'patient' && styles.roleButtonTextActive,
                ]}
              >
                Patient
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.roleButton,
                styles.roleButtonRight,
                selectedRole === 'staff' && styles.roleButtonActive,
              ]}
              onPress={() => !isLoading && setSelectedRole('staff')}
              disabled={isLoading}
              accessibilityRole="radio"
              accessibilityLabel="Staff role"
              accessibilityState={{ checked: selectedRole === 'staff', disabled: isLoading }}
            >
              <Text
                style={[
                  styles.roleButtonText,
                  selectedRole === 'staff' && styles.roleButtonTextActive,
                ]}
              >
                Staff
              </Text>
            </TouchableOpacity>
          </View>

          {/* Email / Staff ID Input - Conditional */}
          {selectedRole === 'patient' ? (
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={styles.input}
                placeholder="priya@example.com"
                placeholderTextColor="#9CA3AF"
                value={email}
                onChangeText={handleEmailChange}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                editable={!isLoading}
                returnKeyType="next"
                accessibilityLabel="Email address input"
                accessibilityHint="Enter your registered email address"
              />
            </View>
          ) : (
            <View style={styles.inputContainer}>
              <Text style={styles.label}>Staff ID</Text>
              <TextInput
                style={styles.input}
                placeholder="Enter Staff ID (e.g. 201)"
                placeholderTextColor="#9CA3AF"
                value={staffId}
                onChangeText={handleStaffIdChange}
                keyboardType="number-pad"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!isLoading}
                returnKeyType="next"
                accessibilityLabel="Staff ID input"
                accessibilityHint="Enter your assigned staff identification number"
              />
            </View>
          )}

          {/* MPIN Input */}
          <View style={styles.inputContainer}>
            <Text style={styles.label}>MPIN</Text>
            <View style={styles.mpinInputContainer}>
              <TextInput
                style={styles.mpinInput}
                placeholder="Enter 6-digit MPIN"
                placeholderTextColor="#9CA3AF"
                value={mpin}
                onChangeText={handleMpinChange}
                keyboardType="number-pad"
                maxLength={6}
                secureTextEntry={!showMpin}
                editable={!isLoading}
                returnKeyType="done"
                onSubmitEditing={handleLogin}
                accessibilityLabel="MPIN input"
                accessibilityHint="Enter your 6-digit medical personal identification number"
              />
              <TouchableOpacity
                style={styles.eyeIcon}
                onPress={() => setShowMpin(!showMpin)}
                disabled={isLoading}
                accessibilityRole="button"
                accessibilityLabel={showMpin ? 'Hide MPIN' : 'Show MPIN'}
              >
                <Ionicons
                  name={showMpin ? 'eye-off-outline' : 'eye-outline'}
                  size={22}
                  color="#9CA3AF"
                />
              </TouchableOpacity>
            </View>
            {/* MPIN Dots Indicator - Always visible */}
            <View style={styles.dotsContainer}>
              {[...Array(6)].map((_, index) => (
                <View
                  key={index}
                  style={[
                    styles.dot,
                    index < mpin.length && styles.dotFilled,
                  ]}
                />
              ))}
            </View>
          </View>

          {/* Error Message */}
          {error ? (
            <View 
              style={styles.errorContainer}
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
            >
              <Ionicons name="alert-circle" size={16} color="#EF4444" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* Login Button */}
          <TouchableOpacity
            style={[styles.loginButton, isLoading && styles.loginButtonDisabled]}
            onPress={handleLogin}
            disabled={isLoading}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Login button"
            accessibilityHint="Double tap to login with your credentials"
            accessibilityState={{ disabled: isLoading, busy: isLoading }}
          >
            {isLoading ? (
              <ActivityIndicator color="#fff" accessibilityLabel="Loading" />
            ) : (
              <Text style={styles.loginButtonText}>Login</Text>
            )}
          </TouchableOpacity>

          {/* Forgot MPIN */}
          <TouchableOpacity 
            onPress={handleForgotMpin} 
            style={styles.forgotButton}
            disabled={isLoading}
            accessibilityRole="button"
            accessibilityLabel="Forgot MPIN"
            accessibilityHint="Navigate to password reset screen"
          >
            <Text style={styles.forgotText}>Forgot MPIN?</Text>
          </TouchableOpacity>

          {/* Register Link */}
          <View style={styles.registerContainer}>
            <Text style={styles.registerText}>New patient? </Text>
            <TouchableOpacity 
              onPress={handleRegister}
              disabled={isLoading}
              accessibilityRole="button"
              accessibilityLabel="Register"
              accessibilityHint="Navigate to registration screen"
            >
              <Text style={styles.registerLink}>Register</Text>
            </TouchableOpacity>
          </View>

          {/* Demo Info */}
          <View style={styles.demoContainer}>
            <Text style={styles.demoText}>
              {selectedRole === 'patient'
                ? '🎯 Demo Login: demo@patient.com + MPIN: 123456'
                : '🎯 Demo Login: Any Staff ID (e.g. 201) + MPIN: 123456'}
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#3B82F6', // Blue gradient background
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 32,
    maxWidth: 440,
    width: '100%',
    alignSelf: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  header: {
    alignItems: 'center',
    marginBottom: 32,
  },
  logoContainer: {
    width: 72,
    height: 72,
    borderRadius: 16,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  appTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  appSubtitle: {
    fontSize: 14,
    color: '#6B7280',
    fontWeight: '400',
  },
  roleContainer: {
    flexDirection: 'row',
    marginBottom: 24,
    backgroundColor: '#F3F4F6',
    borderRadius: 12,
    padding: 4,
  },
  roleButton: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  roleButtonLeft: {
    marginRight: 4,
  },
  roleButtonRight: {
    marginLeft: 4,
  },
  roleButtonActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  roleButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  roleButtonTextActive: {
    color: '#1F2937',
  },
  inputContainer: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  input: {
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: '#1F2937',
  },
  mpinInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 14,
  },
  mpinInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: '#1F2937',
    letterSpacing: 4,
  },
  eyeIcon: {
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dotsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 12,
    gap: 8,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#E5E7EB',
  },
  dotFilled: {
    backgroundColor: '#3B82F6',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEE2E2',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: '#DC2626',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  loginButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    shadowColor: '#3B82F6',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  loginButtonDisabled: {
    opacity: 0.6,
  },
  loginButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  forgotButton: {
    alignItems: 'center',
    marginTop: 16,
    paddingVertical: 8,
  },
  forgotText: {
    color: '#3B82F6',
    fontSize: 15,
    fontWeight: '600',
  },
  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 8,
  },
  registerText: {
    color: '#6B7280',
    fontSize: 14,
  },
  registerLink: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },
  demoContainer: {
    backgroundColor: '#F3F4F6',
    borderRadius: 8,
    padding: 12,
    marginTop: 24,
    alignItems: 'center',
  },
  demoText: {
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 18,
  },
});
