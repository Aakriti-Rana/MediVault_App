import React, { useState, useRef, useEffect } from 'react';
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
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { authApi } from '@/api/authApi';
import { useAuth } from '@/context/AuthContext';
import { setAccessToken, setRefreshToken } from '@/api/tokenStorage';

type Gender = 'male' | 'female' | 'other';

interface FormData {
  firstName: string;
  lastName: string;
  email: string;
  dateOfBirth: string;
  gender: Gender;
  phone: string;
  otp: string;
  mpin: string;
  confirmMpin: string;
}

export default function RegisterScreen() {
  const router = useRouter();
  const { restoreToken } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [otpToken, setOtpToken] = useState<string>('');
  const [formData, setFormData] = useState<FormData>({
    firstName: '',
    lastName: '',
    email: '',
    dateOfBirth: '',
    gender: 'male',
    phone: '',
    otp: '',
    mpin: '',
    confirmMpin: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [showMpin, setShowMpin] = useState(false);
  const [showConfirmMpin, setShowConfirmMpin] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showYearPicker, setShowYearPicker] = useState(false);
  const [calendarMonth, setCalendarMonth] = useState(new Date().getMonth());
  const [calendarYear, setCalendarYear] = useState(new Date().getFullYear() - 25);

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

    if (!formData.firstName.trim()) {
      setError('Please enter your first name');
      return false;
    }

    if (!formData.lastName.trim()) {
      setError('Please enter your last name');
      return false;
    }

    if (!formData.email.trim()) {
      setError('Please enter your email');
      return false;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email.trim())) {
      setError('Please enter a valid email address');
      return false;
    }

    if (!formData.dateOfBirth.trim()) {
      setError('Please enter your date of birth');
      return false;
    }

    // Basic date format validation (dd/mm/yyyy)
    const dateRegex = /^\d{2}\/\d{2}\/\d{4}$/;
    if (!dateRegex.test(formData.dateOfBirth)) {
      setError('Please enter date in dd/mm/yyyy format');
      return false;
    }

    if (!formData.phone.trim()) {
      setError('Please enter your phone number');
      return false;
    }

    if (formData.phone.replace(/\D/g, '').length < 10) {
      setError('Please enter a valid phone number');
      return false;
    }

    return true;
  };

  const validateStep2 = (): boolean => {
    setError('');

    if (!formData.otp.trim() || formData.otp.length !== 6) {
      setError('Please enter the 6-digit OTP');
      return false;
    }

    return true;
  };

  const validateStep3 = (): boolean => {
    setError('');

    if (!formData.mpin.trim()) {
      setError('Please enter a 4–6 digit MPIN');
      return false;
    }

    if (formData.mpin.length < 4 || formData.mpin.length > 6) {
      setError('MPIN must be 4–6 digits');
      return false;
    }

    if (!formData.confirmMpin.trim()) {
      setError('Please confirm your MPIN');
      return false;
    }

    if (formData.mpin !== formData.confirmMpin) {
      setError('MPINs do not match');
      return false;
    }

    return true;
  };

  // Step 1: Register with backend (sends OTP automatically)
  const handleSendOTP = async () => {
    if (isLoading) return;
    if (!validateStep1()) return;

    setIsLoading(true);

    try {
      // Convert dd/mm/yyyy to ISO YYYY-MM-DD for backend
      const [dd, mm, yyyy] = formData.dateOfBirth.split('/');
      const isoDob = `${yyyy}-${mm}-${dd}`;

      await authApi.register({
        first_name: formData.firstName.trim(),
        last_name: formData.lastName.trim(),
        email: formData.email.trim().toLowerCase(),
        dob: isoDob,
        gender: formData.gender,
        phone: formData.phone.trim(),
      });
      setCurrentStep(2);
      setResendTimer(45);
      Alert.alert('OTP Sent', 'Check your email for the verification code');
    } catch (err: any) {
      setError(err.message || 'Registration failed. Please try again.');
      Alert.alert('Error', err.message || 'Registration failed');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 2: Verify OTP → receive otp_token
  const handleVerifyOTP = async () => {
    if (isLoading) return;
    if (!validateStep2()) return;

    setIsLoading(true);

    try {
      const result = await authApi.verifyOTP(
        formData.email.trim().toLowerCase(),
        formData.otp,
      );
      setOtpToken(result.otp_token);
      setCurrentStep(3);
    } catch (err: any) {
      setError(err.message || 'Invalid OTP. Please try again.');
      Alert.alert('Error', err.message || 'Invalid OTP');
    } finally {
      setIsLoading(false);
    }
  };

  // Step 3: Set MPIN with otp_token → receive tokens → auto-login
  const handleRegister = async () => {
    if (isLoading) return;
    if (!validateStep3()) return;

    setIsLoading(true);

    try {
      const result = await authApi.setMpin(
        otpToken,
        formData.mpin,
        formData.confirmMpin,
      );

      // Store tokens so the auth context can pick them up
      setAccessToken(result.access_token);
      await setRefreshToken(result.refresh_token);

      // Trigger auth restore which will detect the new tokens
      await restoreToken();

      // No need to navigate — AuthContext will flip isAuthenticated
      // and _layout.tsx will route to the appropriate home screen.
    } catch (err: any) {
      setError(err.message || 'Failed to set MPIN. Please try again.');
      Alert.alert('Error', err.message || 'Failed to set MPIN');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResendOTP = async () => {
    if (resendTimer > 0 || isLoading) return;

    setIsLoading(true);
    try {
      // During registration the patient record doesn't exist yet —
      // re-calling register will regenerate and resend the OTP (overwrites Redis key)
      const [dd, mm, yyyy] = formData.dateOfBirth.split('/');
      const isoDob = `${yyyy}-${mm}-${dd}`;
      await authApi.register({
        first_name: formData.firstName.trim(),
        last_name: formData.lastName.trim(),
        email: formData.email.trim().toLowerCase(),
        dob: isoDob,
        gender: formData.gender,
        phone: formData.phone.trim(),
      });
      setResendTimer(45);
      Alert.alert('OTP Sent', 'A new verification code has been sent to your email');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to resend OTP');
    } finally {
      setIsLoading(false);
    }
  };

  const handleOTPChange = (text: string, index: number) => {
    if (!/^\d*$/.test(text)) return;

    const newOTP = formData.otp.split('');
    newOTP[index] = text;
    const otpValue = newOTP.join('').slice(0, 6);

    setFormData({ ...formData, otp: otpValue });

    if (text && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }

    if (error) setError('');
  };

  const handleOTPKeyPress = (e: any, index: number) => {
    if (e.nativeEvent.key === 'Backspace' && !formData.otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleDateChange = (text: string) => {
    let cleaned = text.replace(/[^\d]/g, '');
    let formatted = cleaned;

    if (cleaned.length >= 2) {
      formatted = cleaned.slice(0, 2) + '/' + cleaned.slice(2);
    }
    if (cleaned.length >= 4) {
      formatted = cleaned.slice(0, 2) + '/' + cleaned.slice(2, 4) + '/' + cleaned.slice(4, 8);
    }

    setFormData({ ...formData, dateOfBirth: formatted });
    if (error) setError('');
  };

  // Calendar helpers
  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const calendarCurrentYear = new Date().getFullYear();
  const years = Array.from({ length: calendarCurrentYear - 1919 }, (_, i) => calendarCurrentYear - i);
  const getDaysInMonth = (year: number, month: number) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (year: number, month: number) => new Date(year, month, 1).getDay();

  const handleDaySelect = (day: number) => {
    const dd = String(day).padStart(2, '0');
    const mm = String(calendarMonth + 1).padStart(2, '0');
    setFormData(prev => ({ ...prev, dateOfBirth: `${dd}/${mm}/${calendarYear}` }));
    setShowDatePicker(false);
    if (error) setError('');
  };

  const prevCalendarMonth = () => {
    if (calendarMonth === 0) { setCalendarMonth(11); setCalendarYear(y => y - 1); }
    else setCalendarMonth(m => m - 1);
  };

  const nextCalendarMonth = () => {
    if (calendarMonth === 11) { setCalendarMonth(0); setCalendarYear(y => y + 1); }
    else setCalendarMonth(m => m + 1);
  };

  const renderStepIndicator = () => (
    <View style={styles.stepIndicatorContainer}>
      <View style={styles.stepRow}>
        <View style={[styles.stepCircle, currentStep >= 1 && styles.stepCircleActive]}>
          {currentStep > 1 ? (
            <Ionicons name="checkmark" size={20} color="#fff" />
          ) : (
            <Text style={[styles.stepText, currentStep >= 1 && styles.stepTextActive]}>1</Text>
          )}
        </View>
        <View style={[styles.stepLine, currentStep >= 2 && styles.stepLineActive]} />
        <View style={[styles.stepCircle, currentStep >= 2 && styles.stepCircleActive]}>
          {currentStep > 2 ? (
            <Ionicons name="checkmark" size={20} color="#fff" />
          ) : (
            <Text style={[styles.stepText, currentStep >= 2 && styles.stepTextActive]}>2</Text>
          )}
        </View>
        <View style={[styles.stepLine, currentStep >= 3 && styles.stepLineActive]} />
        <View style={[styles.stepCircle, currentStep >= 3 && styles.stepCircleActive]}>
          <Text style={[styles.stepText, currentStep >= 3 && styles.stepTextActive]}>3</Text>
        </View>
      </View>
    </View>
  );

  const renderStep1 = () => (
    <>
      {/* Name Row */}
      <View style={styles.rowContainer}>
        <View style={[styles.inputContainer, styles.halfWidth]}>
          <Text style={styles.label}>First Name</Text>
          <TextInput
            style={styles.input}
            placeholder=""
            placeholderTextColor="#9CA3AF"
            value={formData.firstName}
            onChangeText={(text) => {
              setFormData({ ...formData, firstName: text });
              if (error) setError('');
            }}
            autoCapitalize="words"
            editable={!isLoading}
            returnKeyType="next"
          />
        </View>
        <View style={[styles.inputContainer, styles.halfWidth]}>
          <Text style={styles.label}>Last Name</Text>
          <TextInput
            style={styles.input}
            placeholder=""
            placeholderTextColor="#9CA3AF"
            value={formData.lastName}
            onChangeText={(text) => {
              setFormData({ ...formData, lastName: text });
              if (error) setError('');
            }}
            autoCapitalize="words"
            editable={!isLoading}
            returnKeyType="next"
          />
        </View>
      </View>

      {/* Email */}
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Email</Text>
        <TextInput
          style={styles.input}
          placeholder=""
          placeholderTextColor="#9CA3AF"
          value={formData.email}
          onChangeText={(text) => {
            setFormData({ ...formData, email: text });
            if (error) setError('');
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          editable={!isLoading}
          returnKeyType="next"
        />
      </View>

      {/* Date of Birth */}
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Date of Birth</Text>
        <TouchableOpacity
          style={styles.dateInputContainer}
          onPress={() => !isLoading && setShowDatePicker(true)}
          disabled={isLoading}
          accessibilityRole="button"
          accessibilityLabel="Select date of birth"
        >
          <Text style={[styles.dateInputText, !formData.dateOfBirth && styles.dateInputPlaceholder]}>
            {formData.dateOfBirth || 'DD / MM / YYYY'}
          </Text>
          <Ionicons name="calendar-outline" size={20} color="#9CA3AF" />
        </TouchableOpacity>
      </View>

      {/* Gender */}
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Gender</Text>
        <View style={styles.genderContainer}>
          <TouchableOpacity
            style={[styles.genderButton, formData.gender === 'male' && styles.genderButtonActive]}
            onPress={() => setFormData({ ...formData, gender: 'male' })}
            disabled={isLoading}
          >
            <Text style={[styles.genderText, formData.gender === 'male' && styles.genderTextActive]}>
              Male
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.genderButton, formData.gender === 'female' && styles.genderButtonActive]}
            onPress={() => setFormData({ ...formData, gender: 'female' })}
            disabled={isLoading}
          >
            <Text style={[styles.genderText, formData.gender === 'female' && styles.genderTextActive]}>
              Female
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.genderButton, formData.gender === 'other' && styles.genderButtonActive]}
            onPress={() => setFormData({ ...formData, gender: 'other' })}
            disabled={isLoading}
          >
            <Text style={[styles.genderText, formData.gender === 'other' && styles.genderTextActive]}>
              Other
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Phone */}
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Phone</Text>
        <View style={styles.phoneInputContainer}>
          <View style={styles.countryCode}>
            <Text style={styles.countryCodeText}>+91</Text>
          </View>
          <TextInput
            style={styles.phoneInput}
            placeholder=""
            placeholderTextColor="#9CA3AF"
            value={formData.phone}
            onChangeText={(text) => {
              setFormData({ ...formData, phone: text.replace(/[^0-9]/g, '') });
              if (error) setError('');
            }}
            keyboardType="phone-pad"
            maxLength={10}
            editable={!isLoading}
            returnKeyType="done"
          />
        </View>
      </View>

      {/* Error Message */}
      {error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={16} color="#B91C1C" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Send OTP Button */}
      <TouchableOpacity
        style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
        onPress={handleSendOTP}
        disabled={isLoading}
        activeOpacity={0.8}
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
      <Text style={styles.otpInstructions}>
        Enter the 6-digit code sent to{'\n'}
        <Text style={styles.emailHighlight}>{formData.email}</Text>
      </Text>

      {/* OTP Input */}
      <View style={styles.otpContainer}>
        {[0, 1, 2, 3, 4, 5].map((index) => (
          <TextInput
            key={index}
            ref={(ref) => { otpRefs.current[index] = ref; }}
            style={styles.otpInput}
            value={formData.otp[index] || ''}
            onChangeText={(text) => handleOTPChange(text, index)}
            onKeyPress={(e) => handleOTPKeyPress(e, index)}
            keyboardType="number-pad"
            maxLength={1}
            editable={!isLoading}
            selectTextOnFocus
          />
        ))}
      </View>

      {/* Resend Timer */}
      <View style={styles.resendContainer}>
        {resendTimer > 0 ? (
          <Text style={styles.resendTimer}>
            Resend in 0:{resendTimer < 10 ? `0${resendTimer}` : resendTimer}
          </Text>
        ) : (
          <TouchableOpacity onPress={handleResendOTP} disabled={isLoading}>
            <Text style={styles.resendText}>Resend OTP</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Error Message */}
      {error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={16} color="#B91C1C" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Verify OTP Button */}
      <TouchableOpacity
        style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
        onPress={handleVerifyOTP}
        disabled={isLoading}
        activeOpacity={0.8}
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
      {/* Set MPIN */}
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Set MPIN (4–6 digits)</Text>
        <View style={styles.mpinInputContainer}>
          <TextInput
            style={styles.mpinInput}
            placeholder=""
            placeholderTextColor="#9CA3AF"
            value={formData.mpin}
            onChangeText={(text) => {
              setFormData({ ...formData, mpin: text.replace(/[^0-9]/g, '').slice(0, 6) });
              if (error) setError('');
            }}
            keyboardType="number-pad"
            maxLength={6}
            secureTextEntry={!showMpin}
            editable={!isLoading}
            returnKeyType="next"
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowMpin(!showMpin)}
            disabled={isLoading}
          >
            <Ionicons
              name={showMpin ? 'eye-off-outline' : 'eye-outline'}
              size={22}
              color="#9CA3AF"
            />
          </TouchableOpacity>
        </View>
        {/* MPIN Dots */}
        {formData.mpin.length > 0 && (
          <View style={styles.dotsContainer}>
            {[...Array(6)].map((_, index) => (
              <View
                key={index}
                style={[styles.dot, index < formData.mpin.length && styles.dotFilled]}
              />
            ))}
          </View>
        )}
      </View>

      {/* Confirm MPIN */}
      <View style={styles.inputContainer}>
        <Text style={styles.label}>Confirm MPIN</Text>
        <View style={styles.mpinInputContainer}>
          <TextInput
            style={styles.mpinInput}
            placeholder=""
            placeholderTextColor="#9CA3AF"
            value={formData.confirmMpin}
            onChangeText={(text) => {
              setFormData({ ...formData, confirmMpin: text.replace(/[^0-9]/g, '').slice(0, 6) });
              if (error) setError('');
            }}
            keyboardType="number-pad"
            maxLength={6}
            secureTextEntry={!showConfirmMpin}
            editable={!isLoading}
            returnKeyType="done"
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowConfirmMpin(!showConfirmMpin)}
            disabled={isLoading}
          >
            <Ionicons
              name={showConfirmMpin ? 'eye-off-outline' : 'eye-outline'}
              size={22}
              color="#9CA3AF"
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Error Message */}
      {error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={16} color="#B91C1C" />
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}

      {/* Register Button */}
      <TouchableOpacity
        style={[styles.primaryButton, isLoading && styles.primaryButtonDisabled]}
        onPress={handleRegister}
        disabled={isLoading}
        activeOpacity={0.8}
      >
        {isLoading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.primaryButtonText}>Set MPIN & Enter MediVault</Text>
        )}
      </TouchableOpacity>
    </>
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior="padding"
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
    >
      {/* Calendar Date Picker Modal */}
      <Modal
        visible={showDatePicker}
        transparent
        animationType="fade"
        onRequestClose={() => { setShowDatePicker(false); setShowYearPicker(false); }}
      >
        <TouchableOpacity
          style={styles.calendarOverlay}
          activeOpacity={1}
          onPress={() => { setShowDatePicker(false); setShowYearPicker(false); }}
        >
          <TouchableOpacity style={styles.calendarContainer} activeOpacity={1} onPress={() => {}}>
            {/* Calendar Header */}
            <View style={styles.calendarHeader}>
              <TouchableOpacity onPress={prevCalendarMonth} style={styles.calendarNavBtn}>
                <Ionicons name="chevron-back" size={20} color="#1B4F8A" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.calendarMonthYearBtn}
                onPress={() => setShowYearPicker(!showYearPicker)}
              >
                <Text style={styles.calendarHeaderText}>{MONTHS[calendarMonth]} {calendarYear}</Text>
                <Ionicons
                  name={showYearPicker ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color="#1B4F8A"
                />
              </TouchableOpacity>
              <TouchableOpacity onPress={nextCalendarMonth} style={styles.calendarNavBtn}>
                <Ionicons name="chevron-forward" size={20} color="#1B4F8A" />
              </TouchableOpacity>
            </View>
            {showYearPicker ? (
              <ScrollView style={styles.yearPickerList} showsVerticalScrollIndicator={false} nestedScrollEnabled>
                {years.map((y) => (
                  <TouchableOpacity
                    key={y}
                    style={[styles.yearPickerItem, y === calendarYear && styles.yearPickerItemActive]}
                    onPress={() => { setCalendarYear(y); setShowYearPicker(false); }}
                  >
                    <Text style={[styles.yearPickerText, y === calendarYear && styles.yearPickerTextActive]}>
                      {y}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            ) : (
              <>
                <View style={styles.calendarWeekRow}>
                  {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                    <Text key={d} style={styles.calendarWeekDay}>{d}</Text>
                  ))}
                </View>
                <View style={styles.calendarDaysGrid}>
                  {Array.from({ length: getFirstDayOfMonth(calendarYear, calendarMonth) }).map((_, i) => (
                    <View key={`blank-${i}`} style={styles.calendarDay} />
                  ))}
                  {Array.from({ length: getDaysInMonth(calendarYear, calendarMonth) }, (_, i) => i + 1).map((day) => {
                    const dd = String(day).padStart(2, '0');
                    const mm = String(calendarMonth + 1).padStart(2, '0');
                    const isSelected = formData.dateOfBirth === `${dd}/${mm}/${calendarYear}`;
                    return (
                      <TouchableOpacity
                        key={day}
                        style={[styles.calendarDay, isSelected && styles.calendarDaySelected]}
                        onPress={() => handleDaySelect(day)}
                      >
                        <Text style={[styles.calendarDayText, isSelected && styles.calendarDayTextSelected]}>
                          {day}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </>
            )}
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => currentStep === 1 ? router.back() : setCurrentStep(currentStep - 1)}
              disabled={isLoading}
            >
              <Ionicons name="arrow-back" size={24} color="#374151" />
            </TouchableOpacity>
            <View style={styles.headerContent}>
              <Ionicons name="shield-checkmark-outline" size={24} color="#1B4F8A" />
              <Text style={styles.headerTitle}>Register</Text>
            </View>
          </View>

          {/* Step Indicator */}
          {renderStepIndicator()}

          {/* Current Step Content */}
          {currentStep === 1 && renderStep1()}
          {currentStep === 2 && renderStep2()}
          {currentStep === 3 && renderStep3()}

          {/* Login Link */}
          <View style={styles.loginContainer}>
            <Text style={styles.loginText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => router.back()} disabled={isLoading}>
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
    backgroundColor: '#1B4F8A',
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
    backgroundColor: '#1B4F8A',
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
    backgroundColor: '#15803D',
  },
  rowContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  halfWidth: {
    flex: 1,
    marginBottom: 0,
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
  dateInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  dateInputText: {
    flex: 1,
    fontSize: 15,
    color: '#1F2937',
  },
  dateInputPlaceholder: {
    color: '#9CA3AF',
  },
  genderContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  genderButton: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    alignItems: 'center',
  },
  genderButtonActive: {
    backgroundColor: '#1F2937',
    borderColor: '#1F2937',
  },
  genderText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6B7280',
  },
  genderTextActive: {
    color: '#FFFFFF',
  },
  phoneInputContainer: {
    flexDirection: 'row',
    backgroundColor: '#F9FAFB',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 12,
  },
  countryCode: {
    backgroundColor: '#F3F4F6',
    paddingHorizontal: 16,
    paddingVertical: 14,
    justifyContent: 'center',
    alignItems: 'center',
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
  },
  countryCodeText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#6B7280',
  },
  phoneInput: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15,
    color: '#1F2937',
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
    color: '#1B4F8A',
    fontWeight: '600',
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
    backgroundColor: '#1B4F8A',
  },
  errorContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 8,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  primaryButton: {
    backgroundColor: '#1B4F8A',
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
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
    color: '#1B4F8A',
    fontSize: 14,
    fontWeight: '600',
  },
  // Calendar styles
  calendarOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  calendarContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    width: '100%',
    maxWidth: 360,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 8,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  calendarNavBtn: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
  },
  calendarMonthYearBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  calendarHeaderText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
  yearPickerList: {
    maxHeight: 240,
  },
  yearPickerItem: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginVertical: 2,
    alignItems: 'center',
  },
  yearPickerItemActive: {
    backgroundColor: '#1B4F8A',
  },
  yearPickerText: {
    fontSize: 15,
    color: '#374151',
    fontWeight: '500',
  },
  yearPickerTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  calendarWeekRow: {
    flexDirection: 'row',
    marginBottom: 8,
  },
  calendarWeekDay: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  calendarDaysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarDay: {
    width: '14.28%',
    aspectRatio: 1,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 8,
  },
  calendarDaySelected: {
    backgroundColor: '#1B4F8A',
  },
  calendarDayText: {
    fontSize: 14,
    color: '#374151',
  },
  calendarDayTextSelected: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
