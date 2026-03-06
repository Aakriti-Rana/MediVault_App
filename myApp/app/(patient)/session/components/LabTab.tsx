import React from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LabOrder } from '@/types/session';

interface LabTabProps {
  labOrders: LabOrder[];
  loading: boolean;
}

const STATUS_CONFIG: Record<import('@/types/session').LabStatus, { borderColor: string; backgroundColor: string; textColor: string; label: string }> = {
  COMPLETED: {
    borderColor: '#15803D',
    backgroundColor: '#DCFCE7',
    textColor: '#15803D',
    label: 'COMPLETED',
  },
  SAMPLE_COLLECTED: {
    borderColor: '#0369A1',
    backgroundColor: '#E0F2FE',
    textColor: '#0369A1',
    label: 'SAMPLE COLLECTED',
  },
  ORDERED: {
    borderColor: '#1B4F8A',
    backgroundColor: '#EFF6FF',
    textColor: '#1B4F8A',
    label: 'ORDERED',
  },
  PROCESSING: {
    borderColor: '#7C3AED',
    backgroundColor: '#F3E8FF',
    textColor: '#7C3AED',
    label: 'PROCESSING',
  },
};

const RESULT_CONFIG: Record<import('@/types/session').LabResult['interpretation'], { backgroundColor: string; textColor: string }> = {
  NORMAL: {
    backgroundColor: '#DCFCE7',
    textColor: '#15803D',
  },
  ABNORMAL: {
    backgroundColor: '#FEF2F2',
    textColor: '#B91C1C',
  },
  CRITICAL: {
    backgroundColor: '#FEF2F2',
    textColor: '#7F1D1D',
  },
};

export const LabTab = React.memo<LabTabProps>(({ labOrders, loading }) => {
  if (loading) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {[1, 2, 3].map((index) => (
          <View key={index} style={styles.skeletonCard}>
            <View style={styles.skeletonTitle} />
            <View style={styles.skeletonText} />
            <View style={styles.skeletonText} />
          </View>
        ))}
      </ScrollView>
    );
  }

  if (labOrders.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="flask-outline" size={64} color="#CBD5E1" />
        <Text style={styles.emptyText}>No lab orders available</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {labOrders.map((order) => {
        const statusConfig = STATUS_CONFIG[order.status];

        return (
          <View
            key={order.id}
            style={[
              styles.labCard,
              { borderLeftColor: statusConfig.borderColor, borderLeftWidth: 4 },
            ]}
          >
            <View style={styles.cardHeader}>
              <View style={styles.headerLeft}>
                <Text style={styles.testName}>{order.testName}</Text>
                <Text style={styles.orderedDate}>Ordered: {order.orderedDate}</Text>
              </View>
              <View
                style={[
                  styles.statusBadge,
                  { backgroundColor: statusConfig.backgroundColor },
                ]}
              >
                <Text style={[styles.statusText, { color: statusConfig.textColor }]}>
                  {statusConfig.label}
                </Text>
              </View>
            </View>

            {order.result && order.status === 'COMPLETED' && (
              <View style={styles.resultContainer}>
                <View style={styles.resultRow}>
                  <Text style={styles.resultValue}>
                    {order.result.value} {order.result.unit}
                  </Text>
                  <Text style={styles.referenceRange}>
                    Ref: {order.result.referenceRange}
                  </Text>
                  <View
                    style={[
                      styles.interpretationBadge,
                      {
                        backgroundColor:
                          RESULT_CONFIG[order.result.interpretation].backgroundColor,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.interpretationText,
                        {
                          color: RESULT_CONFIG[order.result.interpretation].textColor,
                        },
                      ]}
                    >
                      {order.result.interpretation}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </View>
        );
      })}
    </ScrollView>
  );
});

LabTab.displayName = 'LabTab';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    padding: 16,
  },
  labCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  headerLeft: {
    flex: 1,
    marginRight: 12,
  },
  testName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 6,
  },
  orderedDate: {
    fontSize: 14,
    color: '#64748B',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  resultContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  resultValue: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  referenceRange: {
    fontSize: 13,
    color: '#64748B',
    flex: 1,
  },
  interpretationBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  interpretationText: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyText: {
    fontSize: 16,
    color: '#94A3B8',
    marginTop: 12,
  },
  skeletonCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
  },
  skeletonTitle: {
    width: '60%',
    height: 20,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 12,
  },
  skeletonText: {
    width: '40%',
    height: 16,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 8,
  },
});

export default LabTab;
