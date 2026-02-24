import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RecordVitalsData } from '@/types/doctor';
import RecordVitalsModal from './RecordVitalsModal';

interface VitalsTabProps {
  session: any;
  patientId: string;
}

export default function VitalsTab({ session, patientId }: VitalsTabProps) {
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    session.fetchVitals();
  }, []);

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const month = date.toLocaleDateString('en-US', { month: 'short' });
    const day = date.getDate();
    return `${month} ${day}`;
  };

  if (session.vitalsLoading) {
    return (
      <View style={styles.container}>
        <TouchableOpacity style={styles.actionButton} disabled>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Record Vitals</Text>
        </TouchableOpacity>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Loading vitals...</Text>
        </View>
      </View>
    );
  }

  if (session.vitalsError) {
    return (
      <View style={styles.container}>
        <TouchableOpacity style={styles.actionButton} disabled>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Record Vitals</Text>
        </TouchableOpacity>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
          <Text style={styles.errorTitle}>Failed to Load</Text>
          <Text style={styles.errorText}>{session.vitalsError}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => session.fetchVitals()}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const renderVitalCard = (label: string, value: string | undefined) => {
    if (!value) return null;
    return (
      <View style={styles.vitalCard}>
        <Text style={styles.vitalLabel}>{label}</Text>
        <Text style={styles.vitalValue}>{value}</Text>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Action Button */}
      <TouchableOpacity
        style={styles.actionButton}
        onPress={() => setModalVisible(true)}
      >
        <Ionicons name="add" size={20} color="#FFFFFF" />
        <Text style={styles.actionButtonText}>Record Vitals</Text>
      </TouchableOpacity>

      {/* Vitals List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {session.vitals.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="heart-outline" size={64} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No vitals recorded yet</Text>
            <Text style={styles.emptyText}>
              Tap "Record Vitals" to add a record
            </Text>
          </View>
        ) : (
          session.vitals.map((vital: any) => (
            <View key={vital.id} style={styles.vitalGroupCard}>
              <Text style={styles.dateHeader}>{formatDate(vital.date)}</Text>
              
              <View style={styles.vitalsGrid}>
                {/* Row 1: Temp, Pulse, BP */}
                <View style={styles.vitalsRow}>
                  {renderVitalCard('Temp', vital.temp ? `${vital.temp}°F` : undefined)}
                  {renderVitalCard('Pulse', vital.pulse ? `${vital.pulse} bpm` : undefined)}
                  {renderVitalCard(
                    'BP',
                    vital.bpSystolic && vital.bpDiastolic
                      ? `${vital.bpSystolic}/${vital.bpDiastolic}`
                      : undefined
                  )}
                </View>

                {/* Row 2: SpO2, Weight */}
                <View style={styles.vitalsRow}>
                  {renderVitalCard('SpO₂', vital.spo2 ? `${vital.spo2}%` : undefined)}
                  {renderVitalCard('Weight', vital.weight ? `${vital.weight} kg` : undefined)}
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* Record Vitals Modal */}
      <RecordVitalsModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSave={async (data: RecordVitalsData) => {
          await session.recordVitals(data);
          setModalVisible(false);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#2563EB',
    marginHorizontal: 16,
    marginVertical: 12,
    paddingVertical: 14,
    borderRadius: 10,
    gap: 8,
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 100,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
    marginTop: 12,
    marginBottom: 8,
  },
  errorText: {
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    backgroundColor: '#2563EB',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 64,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1F2937',
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
  },
  vitalGroupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  dateHeader: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 12,
  },
  vitalsGrid: {
    gap: 10,
  },
  vitalsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  vitalCard: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 10,
    minHeight: 60,
    justifyContent: 'center',
  },
  vitalLabel: {
    fontSize: 11,
    color: '#6B7280',
    marginBottom: 4,
  },
  vitalValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1F2937',
  },
});
