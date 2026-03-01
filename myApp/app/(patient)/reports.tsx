/**
 * Patient — My Reports
 * Shows all medical reports across all sessions, grouped by session.
 * Supports upload (PDF / JPG / PNG) and delete.
 */
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as DocumentPicker from 'expo-document-picker';
import { useSession } from '@/context/SessionContext';
import { useAuth } from '@/context/AuthContext';
import { DiagnosisSession, MedicalReport } from '@/types/session';

const C = {
  bg:          '#F8FAFC',
  surface:     '#FFFFFF',
  primary:     '#1B4F8A',
  primarySoft: '#EFF6FF',
  info:        '#0369A1',
  infoSoft:    '#E0F2FE',
  text:        '#0F172A',
  sub:         '#475569',
  muted:       '#94A3B8',
  border:      '#E2E8F0',
  divider:     '#F1F5F9',
  red:         '#B91C1C',
  redSoft:     '#FEF2F2',
};

const FILE_ICON: Record<string, { name: keyof typeof Ionicons.glyphMap; color: string }> = {
  pdf: { name: 'document-text-outline', color: C.primary },
  jpg: { name: 'image-outline',         color: C.info },
  png: { name: 'image-outline',         color: C.info },
  dicom: { name: 'pulse-outline',       color: C.sub },
};

function sizeLabel(kb: number) {
  return kb < 1024 ? `${kb} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

/** Bottom-sheet to pick which session to attach upload to */
function SessionPickerModal({
  visible,
  sessions,
  onSelect,
  onClose,
}: {
  visible: boolean;
  sessions: DiagnosisSession[];
  onSelect: (s: DiagnosisSession) => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.pickerOverlay}>
        <View style={styles.pickerSheet}>
          <View style={styles.pickerHandle} />
          <Text style={styles.pickerTitle}>Attach to Session</Text>
          <Text style={styles.pickerSubtitle}>Choose which session this report belongs to.</Text>
          <ScrollView style={{ maxHeight: 320 }}>
            {sessions.map((s) => (
              <TouchableOpacity
                key={s.id}
                style={styles.pickerRow}
                onPress={() => onSelect(s)}
              >
                <View style={styles.pickerAvatar}>
                  <Text style={styles.pickerAvatarText}>{s.doctorInitials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.pickerDoctor}>{s.doctorName}</Text>
                  <Text style={styles.pickerComplaint} numberOfLines={1}>
                    {s.chiefComplaint}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={C.muted} />
              </TouchableOpacity>
            ))}
          </ScrollView>
          <TouchableOpacity style={styles.pickerCancel} onPress={onClose}>
            <Text style={styles.pickerCancelText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

export default function ReportsScreen() {
  const router = useRouter();
  const { state } = useAuth();
  const userId = state.user?._id ?? '';
  const { sessions, reports, uploadReport, deleteReport } = useSession();

  const [uploading, setUploading] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [pendingFile, setPendingFile] = useState<{
    name: string; type: MedicalReport['fileType']; sizeKB: number; uri: string;
  } | null>(null);

  // All reports visible to this patient
  const myReports = reports; // TODO: filter by patient once backend adds patientId to reports

  // Group reports by sessionId
  const grouped: { session: DiagnosisSession; reports: MedicalReport[] }[] = [];
  for (const s of sessions) {
    const sr = myReports.filter((r) => r.sessionId === s.id);
    if (sr.length > 0) grouped.push({ session: s, reports: sr });
  }

  const totalCount = myReports.length;

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/pdf', 'image/jpeg', 'image/png'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.length) return;
      const file = result.assets[0];
      const ext = (file.name.split('.').pop() ?? 'pdf').toLowerCase();
      const fileType: MedicalReport['fileType'] =
        ext === 'png' ? 'png' : ext === 'jpg' || ext === 'jpeg' ? 'jpg' : 'pdf';
      const sizeKB = Math.round((file.size ?? 0) / 1024) || 100;
      setPendingFile({ name: file.name, type: fileType, sizeKB, uri: file.uri });
      setShowPicker(true);
    } catch (err: any) {
      const msg = err?.message || 'Failed to select file';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Error', msg);
    }
  };

  const handleSessionSelected = async (s: DiagnosisSession) => {
    if (!pendingFile) return;
    setShowPicker(false);
    setUploading(true);
    try {
      await uploadReport(s.id, pendingFile.name, pendingFile.type, pendingFile.sizeKB, 'OTHER', userId);
      setPendingFile(null);
    } catch (err: any) {
      const msg = err?.message || 'Upload failed';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Upload Failed', msg);
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = (reportId: string, fileName: string) => {
    const doDelete = async () => {
      try { await deleteReport(reportId); }
      catch (err: any) {
        const msg = err?.message || 'Delete failed';
        if (Platform.OS === 'web') window.alert(msg);
        else Alert.alert('Error', msg);
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete "${fileName}"?`)) doDelete();
      return;
    }
    Alert.alert('Delete Report', `Remove "${fileName}"?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDelete },
    ]);
  };

  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: C.bg }}>
      <StatusBar style="dark" />

      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.back} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={C.text} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.headerTitle}>My Reports</Text>
          <Text style={styles.headerSub}>{totalCount} report{totalCount !== 1 ? 's' : ''} total</Text>
        </View>
        <TouchableOpacity
          style={styles.uploadBtn}
          onPress={handlePickFile}
          disabled={uploading}
        >
          {uploading
            ? <ActivityIndicator size="small" color="#FFFFFF" />
            : <Ionicons name="cloud-upload-outline" size={18} color="#FFFFFF" />}
          <Text style={styles.uploadBtnText}>{uploading ? 'Uploading…' : 'Upload'}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {grouped.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="document-text-outline" size={56} color={C.border} />
            <Text style={styles.emptyTitle}>No reports yet</Text>
            <Text style={styles.emptyHint}>
              Tap Upload to add your first medical report.
            </Text>
            <TouchableOpacity style={styles.emptyUploadBtn} onPress={handlePickFile}>
              <Ionicons name="cloud-upload-outline" size={16} color="#FFFFFF" />
              <Text style={styles.emptyUploadBtnText}>Upload Report</Text>
            </TouchableOpacity>
          </View>
        ) : (
          grouped.map(({ session: s, reports: sr }) => (
            <View key={s.id} style={styles.group}>
              {/* Session header */}
              <TouchableOpacity
                style={styles.groupHeader}
                onPress={() => router.push(`/(patient)/session/${s.id}` as any)}
              >
                <View style={styles.groupAvatar}>
                  <Text style={styles.groupAvatarText}>{s.doctorInitials}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.groupDoctor}>{s.doctorName}</Text>
                  <Text style={styles.groupSpecialty}>{s.doctorSpecialty}</Text>
                </View>
                <View style={styles.groupCount}>
                  <Text style={styles.groupCountText}>{sr.length}</Text>
                </View>
                <Ionicons name="chevron-forward" size={14} color={C.muted} />
              </TouchableOpacity>

              {/* Reports in this session */}
              {sr.map((r) => {
                const ic = FILE_ICON[r.fileType] ?? FILE_ICON.pdf;
                return (
                  <View key={r.id} style={styles.reportRow}>
                    <View style={[styles.fileIcon, { backgroundColor: ic.color + '18' }]}>
                      <Ionicons name={ic.name} size={22} color={ic.color} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.fileName} numberOfLines={1}>{r.fileName}</Text>
                      <Text style={styles.fileMeta}>
                        {r.category.replace('_', ' ')} · {sizeLabel(r.fileSizeKB)} · {shortDate(r.uploadedAt)}
                      </Text>
                    </View>
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDelete(r.id, r.fileName)}
                    >
                      <Ionicons name="trash-outline" size={18} color={C.red} />
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          ))
        )}
      </ScrollView>

      {/* Session picker modal */}
      <SessionPickerModal
        visible={showPicker}
        sessions={sessions}
        onSelect={handleSessionSelected}
        onClose={() => { setShowPicker(false); setPendingFile(null); }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.surface,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  back: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '700', color: C.text },
  headerSub:   { fontSize: 12, color: C.muted, marginTop: 1 },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: C.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  uploadBtnText: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' },

  scroll: { padding: 16, paddingBottom: 100 },

  emptyState: { alignItems: 'center', paddingTop: 80, gap: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: C.text },
  emptyHint:  { fontSize: 13, color: C.muted, textAlign: 'center', paddingHorizontal: 32 },
  emptyUploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: C.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    marginTop: 4,
  },
  emptyUploadBtnText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },

  group: {
    backgroundColor: C.surface,
    borderRadius: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: C.border,
    overflow: 'hidden',
  },
  groupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: C.primarySoft,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  groupAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: C.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  groupAvatarText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  groupDoctor:     { fontSize: 13, fontWeight: '700', color: C.text },
  groupSpecialty:  { fontSize: 11, color: C.info, marginTop: 1 },
  groupCount: {
    backgroundColor: C.primary,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  groupCountText: { fontSize: 11, fontWeight: '700', color: '#FFFFFF' },

  reportRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: C.divider,
  },
  fileIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fileName: { fontSize: 13, fontWeight: '600', color: C.text, marginBottom: 3 },
  fileMeta: { fontSize: 11, color: C.muted },
  deleteBtn: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },

  // Session picker modal
  pickerOverlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.4)' },
  pickerSheet: {
    backgroundColor: C.surface,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 36,
  },
  pickerHandle: {
    width: 40, height: 4, backgroundColor: C.border,
    borderRadius: 2, alignSelf: 'center', marginBottom: 16,
  },
  pickerTitle:    { fontSize: 17, fontWeight: '700', color: C.text, marginBottom: 4 },
  pickerSubtitle: { fontSize: 13, color: C.muted, marginBottom: 16 },
  pickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: C.divider,
  },
  pickerAvatar: {
    width: 38, height: 38, borderRadius: 19,
    backgroundColor: C.primary, justifyContent: 'center', alignItems: 'center',
  },
  pickerAvatarText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  pickerDoctor:    { fontSize: 14, fontWeight: '600', color: C.text },
  pickerComplaint: { fontSize: 12, color: C.muted, marginTop: 2 },
  pickerCancel: {
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: C.border,
    alignItems: 'center',
  },
  pickerCancelText: { fontSize: 14, fontWeight: '600', color: C.sub },
});
