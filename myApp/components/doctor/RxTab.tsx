import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NewPrescriptionData } from '@/types/doctor';
import NewPrescriptionModal from './NewPrescriptionModal';

interface RxTabProps {
  session: any; // UsePatientSessionReturn type
  patientId: string;
}

export default function RxTab({ session, patientId }: RxTabProps) {
  const [modalVisible, setModalVisible] = useState(false);

  useEffect(() => {
    session.fetchPrescriptions();
  }, []);

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const day = date.getDate();
    const month = date.toLocaleDateString('en-US', { month: 'long' });
    const year = date.getFullYear();
    return `${day} ${month} ${year}`;
  };

  const handleDownloadPDF = (pdfUrl: string) => {
    Linking.openURL(pdfUrl).catch(() => {
      alert('Could not open PDF');
    });
  };

  if (session.prescriptionsLoading) {
    return (
      <View style={styles.container}>
        <TouchableOpacity style={styles.actionButton} disabled>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>New Prescription</Text>
        </TouchableOpacity>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1B4F8A" />
          <Text style={styles.loadingText}>Loading prescriptions...</Text>
        </View>
      </View>
    );
  }

  if (session.prescriptionsError) {
    return (
      <View style={styles.container}>
        <TouchableOpacity style={styles.actionButton} disabled>
          <Ionicons name="add" size={20} color="#FFFFFF" />
          <Text style={styles.actionButtonText}>New Prescription</Text>
        </TouchableOpacity>
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle-outline" size={48} color="#B91C1C" />
          <Text style={styles.errorTitle}>Failed to Load</Text>
          <Text style={styles.errorText}>{session.prescriptionsError}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => session.fetchPrescriptions()}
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
        <Text style={styles.actionButtonText}>New Prescription</Text>
      </TouchableOpacity>

      {/* Prescription List */}
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {session.prescriptions.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={64} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No prescriptions yet</Text>
            <Text style={styles.emptyText}>
              Tap "New Prescription" to create one
            </Text>
          </View>
        ) : (
          session.prescriptions.map((prescription: any) => (
            <View key={prescription.id} style={styles.prescriptionCard}>
              <View style={styles.prescriptionHeader}>
                <View>
                  <Text style={styles.prescriptionDate}>
                    {formatDate(prescription.date)}
                  </Text>
                  <Text style={styles.doctorName}>{prescription.doctorName}</Text>
                </View>
                <TouchableOpacity
                  style={styles.pdfButton}
                  onPress={() => handleDownloadPDF(prescription.pdfUrl)}
                >
                  <Ionicons name="download-outline" size={16} color="#1B4F8A" />
                  <Text style={styles.pdfButtonText}>PDF</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.medicinesContainer}>
                {prescription.medicines.map((medicine: any) => (
                  <View key={medicine.id} style={styles.medicineCard}>
                    <Text style={styles.medicineName}>{medicine.name}</Text>
                    <Text style={styles.medicineDetails}>
                      {medicine.dose} · {medicine.frequency} · {medicine.duration} ·{' '}
                      {medicine.route}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          ))
        )}
      </ScrollView>

      {/* New Prescription Modal */}
      <NewPrescriptionModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
        onSave={async (data: NewPrescriptionData) => {
          await session.addPrescription(data);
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
    backgroundColor: '#1B4F8A',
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
    backgroundColor: '#1B4F8A',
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
  prescriptionCard: {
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
  prescriptionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  prescriptionDate: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1F2937',
    marginBottom: 4,
  },
  doctorName: {
    fontSize: 13,
    color: '#6B7280',
  },
  pdfButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1.5,
    borderColor: '#1B4F8A',
    borderRadius: 8,
  },
  pdfButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1B4F8A',
  },
  medicinesContainer: {
    gap: 10,
  },
  medicineCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 8,
    padding: 12,
  },
  medicineName: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F2937',
    marginBottom: 4,
  },
  medicineDetails: {
    fontSize: 13,
    color: '#6B7280',
  },
});
