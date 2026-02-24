import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  TextInput,
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  NativeSyntheticEvent,
  TextInputKeyPressEventData,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '@/api/authApi';

export default function ForgotMpinScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string; role?: string }>();
  
  const [currentStep, setCurrentStep] = useState(1);
  const [email, setEmail] = useState(params.email || '');
  const [otp, setOtp] = useState('');
  const [newMpin, setNewMpin] = useState('');
  const [confirmMpin, setConfirmMpin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [showMpin, setShowMpin] = useState(false);
  const [showConfirmMpin, setShowConfirmMpin] = useState(false);

  // OTP input refs
  const otpRefs = useRef<Array<TextInput | null>>([]);

  // Timer for OTP resend
  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  const validateStep1 = (): boolean => {
    setError('');

    if (!email.trim()) {
      setError('Please enter your email');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email.trim())) {
      setError('Please enter a valid email address');
      return false;
    }

    return true;
  };

  const validateStep2 = (): boolean => {
    setError('');

    if (!otp.trim() || otp.length !== 6) {
      setError('Please enter the 6-digit OTP');
      return false;
    }

    return true;
  };

  const validateStep3 = (): boolean => {
    setError('');

    if (!newMpin.trim()) {
      setError('Please enter a 6-digit MPIN');
      return false;
    }

    if (newMpin.length !== 6) {
      setError('MPIN must be exactly 6 digits');
      return false;
    }

    if (!confirmMpin.trim()) {
      setError('Please confirm your MPIN');
      return false;
    }

    if (newMpin !== confirmMpin) {
      setError('MPINs do not match');
      return false;
    }

    return true;
  };

  const handleSendOTP = async () => {
    if (isLoading) return;

    if (!validateStep1()) return;

    setIsLoading(true);

    try {
      await authApi.sendOTP(email.trim().toLowerCase());
      setCurrentStep(2);
      setResendTimer(45);
    } catch (err: any) {
      setError(err.message || 'Failed to send OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (isLoading) return;

    if (!validateStep2()) return;

    setIsLoading(true);

    try {
      await authApi.verifyOTP(email.trim().toLowerCase(), otp);
      setCurrentStep(3);
    } catch (err: any) {
      setError(err.message || 'Invalid OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResetMpin = async () => {
    if (isLoading) return;

    if (!validateStep3()) return;

    setIsLoading(true);

    try {
      await authApi.resetMpin(email.trim().toLowerCase(), otp, newMpin);
      router.replace('./login' as any);
    } catch (err: any) {
      setError(err.message || 'Failed to reset MPIN. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendTimer > 0) return;

    setIsLoading(true);
    setError('');

    try {
      await authApi.sendOTP(email.trim().toLowerCase());
      setResendTimer(45);
    } catch (err: any) {
      setError(err.message || 'Failed to resend OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOTPChange = (text: string, index: number) => {
    if (!/^\d*$/.test(text)) return;

    const newOtp = otp.split('');
    newOtp[index] = text;
    setOtp(newOtp.join(''));
    setError('');

    if (text && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOTPKeyPress = (
    e: NativeSyntheticEvent<TextInputKeyPressEventData>,
    index: number
  ) => {
    if (e.nativeEvent.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleEmailChange = (text: string) => {
    setEmail(text);
    setError('');
  };

  const handleMpinChange = (text: string, field: 'new' | 'confirm') => {
    if (!/^\d*$/.test(text) || text.length > 6) return;

    if (field === 'new') {
      setNewMpin(text);
    } else {
      setConfirmMpin(text);
    }
    setError('');
  };

  const renderStepIndicator = () => (
    <View style={styles.stepIndicatorContainer}>
      <View style={styles.stepRow}>
        <View style={[styles.stepCircle, currentStep >= 1 && styles.stepCircleActive]}>
          {currentStep > 1 ? (
            <Ionicons name="checkmark" size={20} color="#FFFFFF" />
          ) : (
            <Text style={[styles.stepText, currentStep >= 1 && styles.stepTextActive]}>1</Text>
          )}
        </View>
        <View style={[styles.stepLine, currentStep > 1 && styles.stepLineActive]} />
        <View style={[styles.stepCircle, currentStep >= 2 && styles.stepCircleActive]}>
          {currentStep > 2 ? (
            <Ionicons name="checkmark" size={20} color="#FFFFFF" />
          ) : (
            <Text style={[styles.stepText, currentStep >= 2 && styles.stepTextActive]}>2</Text>
          )}
        </View>
        <View style={[styles.stepLine, currentStep > 2 && styles.stepLineActive]} />
        <View style={[styles.stepCircle, currentStep >= 3 && styles.stepCircleActive]}>
          <Text style={[styles.stepText, currentStep >= 3 && styles.stepTextActive]}>3</Text>
        </View>
      </View>
    </View>
  );

  const renderStep1 = () => (
    <>
      {/* Email Input */}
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
          editable={!isLoading}
          accessibilityLabel="Email address input"
          accessibilityHint="Enter your registered email address"
        />
      </View>

      {/* Error Container */}
      {error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={18} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Send OTP Button */}
      <TouchableOpacity
        style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
        onPress={handleSendOTP}
        disabled={isLoading}
        accessibilityRole="button"
        accessibilityLabel="Send OTP"
        accessibilityState={{ disabled: isLoading }}
      >
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Send OTP</Text>
        )}
      </TouchableOpacity>
    </>
  );

  const renderStep2 = () => (
    <>
      {/* OTP Instructions */}
      <Text style={styles.otpInstructions}>
        Enter the 6-digit OTP sent to{' '}
        <Text style={styles.emailHighlight}>{email}</Text>
      </Text>

      {/* OTP Input */}
      <View style={styles.otpContainer}>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <TextInput
            key={index}
            ref={(ref) => { otpRefs.current[index] = ref; }}
            style={styles.otpInput}
            value={otp[index] || ''}
            onChangeText={(text) => handleOTPChange(text, index)}
            onKeyPress={(e) => handleOTPKeyPress(e, index)}
            keyboardType="number-pad"
            maxLength={1}
            editable={!isLoading}
            selectTextOnFocus
            accessibilityLabel={`OTP digit ${index + 1}`}
          />
        ))}
      </View>

      {/* Resend OTP */}
      <View style={styles.resendContainer}>
        {resendTimer > 0 ? (
          <Text style={styles.resendTimer}>Resend OTP in {resendTimer}s</Text>
        ) : (
          <TouchableOpacity onPress={handleResendOTP} disabled={isLoading}>
            <Text style={styles.resendText}>Resend OTP</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Error Container */}
      {error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={18} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Verify OTP Button */}
      <TouchableOpacity
        style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
        onPress={handleVerifyOTP}
        disabled={isLoading}
        accessibilityRole="button"
        accessibilityLabel="Verify OTP"
        accessibilityState={{ disabled: isLoading }}
      >
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Verify OTP</Text>
        )}
      </TouchableOpacity>
    </>
  );

  const renderStep3 = () => (
    <>
      {/* New MPIN Input */}
      <View style={styles.inputContainer}>
        <Text style={styles.label}>New MPIN</Text>
        <View style={styles.mpinInputContainer}>
          <TextInput
            style={styles.mpinInput}
            placeholder="Enter 6-digit MPIN"
            placeholderTextColor="#9CA3AF"
            value={newMpin}
            onChangeText={(text) => handleMpinChange(text, 'new')}
            keyboardType="number-pad"
            maxLength={6}
            secureTextEntry={!showMpin}
            editable={!isLoading}
            accessibilityLabel="New MPIN input"
            accessibilityHint="Enter a 6-digit MPIN"
          />
          <TouchableOpacity
            onPress={() => setShowMpin(!showMpin)}
            style={styles.eyeIcon}
            accessibilityRole="button"
            accessibilityLabel={showMpin ? 'Hide MPIN' : 'Show MPIN'}
          >
            <Ionicons
              name={showMpin ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color="#6B7280"
            />
          </TouchableOpacity>
        </View>
        <View style={styles.dotsContainer}>
          {[...Array(6)].map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i < newMpin.length && styles.dotFilled]}
            />
          ))}
        </View>
      </View>

      {/* Confirm MPIN Input */}
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Confirm MPIN</Text>
        <View style={styles.mpinInputContainer}>
          <TextInput
            style={styles.mpinInput}
            placeholder="Re-enter MPIN"
            placeholderTextColor="#9CA3AF"
            value={confirmMpin}
            onChangeText={(text) => handleMpinChange(text, 'confirm')}
            keyboardType="number-pad"
            maxLength={6}
            secureTextEntry={!showConfirmMpin}
            editable={!isLoading}
            accessibilityLabel="Confirm MPIN input"
            accessibilityHint="Re-enter the same 6-digit MPIN"
          />
          <TouchableOpacity
            onPress={() => setShowConfirmMpin(!showConfirmMpin)}
            style={styles.eyeIcon}
            accessibilityRole="button"
            accessibilityLabel={showConfirmMpin ? 'Hide confirm MPIN' : 'Show confirm MPIN'}
          >
            <Ionicons
              name={showConfirmMpin ? 'eye-outline' : 'eye-off-outline'}
              size={20}
              color="#6B7280"
            />
          </TouchableOpacity>
        </View>
        <View style={styles.dotsContainer}>
          {[...Array(6)].map((_, i) => (
            <View
              key={i}
              style={[styles.dot, i < confirmMpin.length && styles.dotFilled]}
            />
          ))}
        </View>
      </View>

      {/* Error Container */}
      {error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={18} color="#DC2626" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Reset MPIN Button */}
      <TouchableOpacity
        style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
        onPress={handleResetMpin}
        disabled={isLoading}
        accessibilityRole="button"
        accessibilityLabel="Reset MPIN"
        accessibilityState={{ disabled: isLoading }}
      >
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Reset MPIN</Text>
        )}
      </TouchableOpacity>
    </>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity 
              style={styles.backButton}
              onPress={() => router.back()}
              accessibilityRole="button"
              accessibilityLabel="Go back"
            >
              <Ionicons name="arrow-back" size={24} color="#374151" />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Ionicons name="lock-closed" size={24} color="#1F2937" />
              <Text style={styles.headerTitle}>Reset MPIN</Text>
            </View>
          </View>

          {/* Step Indicator */}
          {renderStepIndicator()}

          {/* Render Current Step */}
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}

          {/* Back to Login */}
          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>Remember your MPIN? </Text>
            <TouchableOpacity onPress={() => router.replace('./login' as any)}>
              <Text style={styles.loginLink}>Login</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#3B82F6',
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 16,
    paddingVertical: 32,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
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
    marginBottom: 24,
  },
  backButton: {
    alignSelf: 'flex-start',
    padding: 8,
    marginBottom: 8,
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1F2937',
  },
  stepIndicatorContainer: {
    marginBottom: 32,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepCircleActive: {
    backgroundColor: '#3B82F6',
  },
  stepText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  stepTextActive: {
    color: '#FFFFFF',
  },
  stepLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E5E7EB',
    marginHorizontal: 8,
  },
  stepLineActive: {
    backgroundColor: '#10B981',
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
    borderRadius: 12,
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
    borderRadius: 12,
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
  otpInstructions: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  emailHighlight: {
    fontWeight: '700',
    color: '#1F2937',
  },
  otpContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
    gap: 8,
  },
  otpInput: {
    flex: 1,
    aspectRatio: 1,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    fontSize: 24,
    fontWeight: '600',
    color: '#1F2937',
    textAlign: 'center',
  },
  resendContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  resendTimer: {
    fontSize: 14,
    color: '#6B7280',
  },
  resendText: {
    fontSize: 14,
    color: '#3B82F6',
    fontWeight: '600',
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
  primaryButton: {
    backgroundColor: '#3B82F6',
    borderRadius: 12,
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
  primaryButtonDisabled: {
    opacity: 0.6,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  loginContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  loginText: {
    color: '#6B7280',
    fontSize: 14,
  },
  loginLink: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },
});
