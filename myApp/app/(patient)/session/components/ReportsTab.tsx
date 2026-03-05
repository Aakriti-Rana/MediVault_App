import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { UploadedReport } from '@/types/session';

interface ReportsTabProps {
  reports: UploadedReport[];
  loading: boolean;
  onUpload: (file: any) => Promise<void>;
  onDelete: (reportId: string) => Promise<void>;
}

const FILE_ICON_CONFIG = {
  pdf: { name: 'document-text' as const, color: '#1B4F8A' },
  jpg: { name: 'image' as const, color: '#15803D' },
  png: { name: 'image' as const, color: '#15803D' },
};

export const ReportsTab = React.memo<ReportsTabProps>(
  ({ reports, loading, onUpload, onDelete }) => {
    const [uploading, setUploading] = useState(false);

    const formatFileSize = (sizeKB: number): string => {
      if (sizeKB < 1024) {
        return `${sizeKB} KB`;
      }
      return `${(sizeKB / 1024).toFixed(1)} MB`;
    };

    const formatTimeAgo = (dateString: string): string => {
      const date = new Date(dateString);
      const now = new Date();
      const diffMs = now.getTime() - date.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffDays === 0) return 'Today';
      if (diffDays === 1) return '1 day ago';
      if (diffDays < 7) return `${diffDays} days ago`;
      if (diffDays < 30) return `${Math.floor(diffDays / 7)} week${diffDays >= 14 ? 's' : ''} ago`;
      return `${Math.floor(diffDays / 30)} month${diffDays >= 60 ? 's' : ''} ago`;
    };

    const handlePickDocument = async () => {
      try {
        const result = await DocumentPicker.getDocumentAsync({
          type: 'application/pdf',
          copyToCacheDirectory: true,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          const file = result.assets[0];
          await handleUpload({
            uri: file.uri,
            name: file.name,
            type: 'application/pdf',
            size: file.size,
          });
        }
      } catch (error) {
        console.error('Error picking document:', error);
        Alert.alert('Error', 'Failed to pick document');
      }
    };

    const handlePickImage = async () => {
      try {
        const permissionResult = await ImagePicker.requestMediaLibraryPermissionsAsync();
        
        if (!permissionResult.granted) {
          Alert.alert('Permission Required', 'Please allow access to your photo library');
          return;
        }

        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: false,
          quality: 0.8,
        });

        if (!result.canceled && result.assets && result.assets.length > 0) {
          const image = result.assets[0];
          const fileName = image.uri.split('/').pop() || 'image.jpg';
          await handleUpload({
            uri: image.uri,
            name: fileName,
            type: 'image/jpeg',
            size: image.fileSize || 0,
          });
        }
      } catch (error) {
        console.error('Error picking image:', error);
        Alert.alert('Error', 'Failed to pick image');
      }
    };

    const handleUploadChoice = () => {
      Alert.alert(
        'Upload File',
        'Choose file type to upload',
        [
          {
            text: 'PDF Document',
            onPress: handlePickDocument,
          },
          {
            text: 'Image (JPG/PNG)',
            onPress: handlePickImage,
          },
          {
            text: 'Cancel',
            style: 'cancel',
          },
        ],
        { cancelable: true }
      );
    };

    const handleUpload = async (file: any) => {
      try {
        setUploading(true);
        await onUpload(file);
      } catch (error: any) {
        Alert.alert('Upload Failed', error.message || 'Failed to upload file');
      } finally {
        setUploading(false);
      }
    };

    const handleDeleteReport = (reportId: string, fileName: string) => {
      Alert.alert(
        'Delete Report',
        `Are you sure you want to delete "${fileName}"?`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
          },
          {
            text: 'Delete',
            style: 'destructive',
            onPress: async () => {
              try {
                await onDelete(reportId);
              } catch (error: any) {
                Alert.alert('Delete Failed', error.message || 'Failed to delete report');
              }
            },
          },
        ]
      );
    };

    if (loading) {
      return (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#1B4F8A" />
        </View>
      );
    }

    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
        <TouchableOpacity
          style={styles.uploadCard}
          onPress={handleUploadChoice}
          disabled={uploading}
        >
          {uploading ? (
            <ActivityIndicator size="large" color="#1B4F8A" />
          ) : (
            <>
              <Ionicons name="cloud-upload-outline" size={48} color="#1B4F8A" />
              <Text style={styles.uploadTitle}>Upload Medical Reports</Text>
              <Text style={styles.uploadSubtitle}>
                Drag & drop or tap to browse · PDF, JPG, PNG
              </Text>
            </>
          )}
        </TouchableOpacity>

        {reports.length > 0 && (
          <>
            <Text style={styles.sectionLabel}>UPLOADED REPORTS</Text>
            {reports.map((report) => {
              const iconConfig = FILE_ICON_CONFIG[report.fileType];
              return (
                <View key={report.id} style={styles.reportRow}>
                  <View style={[styles.fileIcon, { backgroundColor: `${iconConfig.color}15` }]}>
                    <Ionicons name={iconConfig.name} size={24} color={iconConfig.color} />
                  </View>
                  <View style={styles.fileInfo}>
                    <Text style={styles.fileName}>{report.fileName}</Text>
                    <Text style={styles.fileMeta}>
                      {formatFileSize(report.fileSizeKB)} · {formatTimeAgo(report.uploadedAt)}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleDeleteReport(report.id, report.fileName)}
                    style={styles.deleteButton}
                  >
                    <Ionicons name="close-circle" size={24} color="#94A3B8" />
                  </TouchableOpacity>
                </View>
              );
            })}
          </>
        )}

        {reports.length === 0 && (
          <Text style={styles.noReportsText}>No reports uploaded yet</Text>
        )}
      </ScrollView>
    );
  }
);

ReportsTab.displayName = 'ReportsTab';

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  contentContainer: {
    padding: 16,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    marginBottom: 24,
  },
  uploadTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginTop: 12,
  },
  uploadSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    textAlign: 'center',
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
    letterSpacing: 0.5,
    marginBottom: 12,
  },
  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 12,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  fileIcon: {
    width: 48,
    height: 48,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  fileInfo: {
    flex: 1,
  },
  fileName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#1E293B',
    marginBottom: 4,
  },
  fileMeta: {
    fontSize: 13,
    color: '#64748B',
  },
  deleteButton: {
    padding: 8,
  },
  noReportsText: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 12,
  },
});

export default ReportsTab;
