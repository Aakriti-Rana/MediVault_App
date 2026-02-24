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
import { OrderLabsData } from '@/types/doctor';
import OrderLabModal from './OrderLabModal';

interface LabTabProps {
  session: any;
  patientId: string;
}

export default function LabTab({ session, patientId }: LabTabProps) {
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    session.fetchLabs();
  }, []);

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const day = date.getDate();
    const month = date.toLocaleDateString('en-US', { month: 'long' });
    const year = date.getFullYear();
    return `${day} ${month} ${year}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return { bg: '#D1FAE5', text: '#065F46' };
      case 'SAMPLE_COLLECTED':
        return { bg: '#FEF3C7', text: '#92400E' };
      case 'ORDERED':
        return { bg: '#DBEAFE', text: '#1D4ED8' };
      default:
        return { bg: '#F3F4F6', text: '#6B7280' };
    }
  };

  const getBorderColor = (status: string) => {
    switch (status) {
      case 'COMPLETED':
        return '#10B981';
      case 'SAMPLE_COLLECTED':
        return '#F59E0B';
      case 'ORDERED':
        return '#3B82F6';
      default:
        return '#9CA3AF';
    }
  };

  const getInterpretationColor = (interpretation: string) => {
    if (interpretation === 'NORMAL') {
      return { bg: '#D1FAE5', text: '#065F46' };
    }
    return { bg: '#FEE2E2', text: '#991B1B' };
  };

  if (session.labsLoading) {
    return (
      <View style={styles.container}>
        <TouchableOpacity style={styles.actionButton} disabled>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Order Lab Tests</Text>
        </TouchableOpacity>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
          <Text style={styles.loadingText}>Loading lab orders...</Text>
        </View>
      </View>
    );
  }

  if (session.labsError) {
    return (
      <View style={styles.container}>
        <TouchableOpacity style={styles.actionButton} disabled>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>Order Lab Tests</Text>
        </TouchableOpacity>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
          <Text style={styles.errorTitle}>Failed to Load</Text>
          <Text style={styles.errorText}>{session.labsError}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => session.fetchLabs()}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Action Button */}
      <TouchableOpacity
        style={styles.actionButton}
        onPress={() => setModalVisible(true)}
      >
        <Ionicons name="add" size={20} color="#FFFFFF" />
        <Text style={styles.actionButtonText}>Order Lab Tests</Text>
      </TouchableOpacity>

      {/* Lab Orders List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {session.labs.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="flask-outline" size={64} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No lab orders yet</Text>
            <Text style={styles.emptyText}>
              Tap "Order Lab Tests" to create one
            </Text>
          </View>
        ) : (
          session.labs.map((lab: any) => {
            const statusColor = getStatusColor(lab.status);
            const borderColor = getBorderColor(lab.status);

            return (
              <View
                key={lab.id}
                style={[styles.labCard, { borderLeftColor: borderColor }]}
              >
                <View style={styles.labHeader}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.testName}>{lab.testName}</Text>
                    <Text style={styles.orderedDate}>
                      Ordered: {formatDate(lab.orderedDate)}
                    </Text>
                  </View>
                  <View
                    style={[styles.statusBadge, { backgroundColor: statusColor.bg }]}
                  >
                    <Text style={[styles.statusText, { color: statusColor.text }]}>
                      {lab.status.replace('_', ' ')}
                    </Text>
                  </View>
                </View>

                {lab.result && (
                  <>
                    <View style={styles.resultCard}>
                      <View style={styles.resultRow}>
                        <Text style={styles.resultValue}>{lab.result.value}</Text>
                        <Text style={styles.resultUnit}>{lab.result.unit}</Text>
                        <Text style={styles.resultRef}>
                          Ref: {lab.result.referenceRange}
                        </Text>
                        <View
                          style={[
                            styles.interpretationBadge,
                            {
                              backgroundColor: getInterpretationColor(
                                lab.result.interpretation
                              ).bg,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.interpretationText,
                              {
                                color: getInterpretationColor(
                                  lab.result.interpretation
                                ).text,
                              },
                            ]}
                          >
                            {lab.result.interpretation}
                          </Text>
                        </View>
                      </View>
                    </View>

                    {!lab.isReviewed && (
                      <TouchableOpacity
                        style={styles.reviewButton}
                        onPress={() => session.markLabReviewed(lab.id)}
                      >
                        <Text style={styles.reviewButtonText}>Mark Reviewed</Text>
                      </TouchableOpacity>
                    )}

                    {lab.isReviewed && (
                      <View style={styles.reviewedBadge}>
                        <Ionicons name="checkmark-circle" size={16} color="#10B981" />
                        <Text style={styles.reviewedText}>Reviewed</Text>
                      </View>
                    )}
                  </>
                )}
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Order Lab Modal */}
      <OrderLabModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSave={async (data: OrderLabsData) => {
          await session.orderLabs(data);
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
  labCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  labHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  testName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  orderedDate: {
    fontSize: 13,
    color: '#6B7280',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  resultCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  resultValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1F2937',
  },
  resultUnit: {
    fontSize: 13,
    color: '#6B7280',
  },
  resultRef: {
    fontSize: 13,
    color: '#6B7280',
  },
  interpretationBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 20,
  },
  interpretationText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  reviewButton: {
    borderWidth: 1.5,
    borderColor: '#6B7280',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  reviewButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1F2937',
  },
  reviewedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  reviewedText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10B981',
  },
});
