import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Prescription } from '@/types/session';

interface RxTabProps {
  prescriptions: Prescription[];
  loading: boolean;
}

export const RxTab = React.memo<RxTabProps>(({ prescriptions, loading }) => {
  const handleDownloadPDF = (prescriptionId: string) => {
    // In production, this would be a real PDF URL from the backend
    const pdfUrl = `https://api.medivault.app/patient/prescriptions/${prescriptionId}/pdf`;
    Linking.openURL(pdfUrl).catch((err) => {
      console.error('Failed to open PDF:', err);
    });
  };

  if (loading) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        {[1, 2].map((index) => (
          <View key={index} style={styles.skeletonCard}>
            <View style={styles.skeletonHeader} />
            <View style={styles.skeletonText} />
            <View style={styles.skeletonText} />
          </View>
        ))}
      </ScrollView>
    );
  }

  if (prescriptions.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="document-text-outline" size={64} color="#CBD5E1" />
        <Text style={styles.emptyText}>No prescriptions available</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {prescriptions.map((prescription) => (
        <View key={prescription.id} style={styles.prescriptionSection}>
          <View style={styles.headerRow}>
            <View>
              <Text style={styles.dateText}>{prescription.date}</Text>
              <Text style={styles.doctorText}>{prescription.doctorName}</Text>
            </View>
            <TouchableOpacity
              style={styles.pdfButton}
              onPress={() => handleDownloadPDF(prescription.id)}
            >
              <Ionicons name="download-outline" size={20} color="#1B4F8A" />
              <Text style={styles.pdfButtonText}>PDF</Text>
            </TouchableOpacity>
          </View>

          {prescription.medicines.map((medicine) => (
            <View key={medicine.id} style={styles.medicineCard}>
              <Text style={styles.medicineName}>{medicine.name}</Text>
              <Text style={styles.medicineDetails}>
                {medicine.dosage} · {medicine.frequency} · {medicine.duration} · {medicine.route}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </ScrollView>
  );
});

RxTab.displayName = 'RxTab';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    padding: 16,
  },
  prescriptionSection: {
    marginBottom: 24,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  dateText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 4,
  },
  doctorText: {
    fontSize: 14,
    color: '#64748B',
  },
  pdfButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    gap: 4,
  },
  pdfButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1B4F8A',
  },
  medicineCard: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  medicineName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 6,
  },
  medicineDetails: {
    fontSize: 14,
    color: '#64748B',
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
    marginBottom: 16,
  },
  skeletonHeader: {
    width: '40%',
    height: 20,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 12,
  },
  skeletonText: {
    width: '80%',
    height: 16,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 8,
  },
});

export default RxTab;
