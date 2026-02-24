import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';

interface ProfileHeaderProps {
  firstName: string;
  lastName: string;
  patientId: string;
  onEditPress: () => void;
  loading: boolean;
}

export const ProfileHeader = React.memo<ProfileHeaderProps>(
  ({ firstName, lastName, patientId, onEditPress, loading }) => {
    if (loading) {
      return (
        <View style={styles.container}>
          <View style={styles.skeletonAvatar} />
          <View style={styles.skeletonName} />
          <View style={styles.skeletonId} />
          <View style={styles.skeletonButton} />
        </View>
      );
    }

    const initial = firstName.charAt(0).toUpperCase();
    const fullName = `${firstName} ${lastName}`;

    return (
      <View style={styles.container}>
        <LinearGradient
          colors={['#3B82F6', '#06B6D4']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.avatar}
        >
          <Text style={styles.avatarText}>{initial}</Text>
        </LinearGradient>

        <Text style={styles.name}>{fullName}</Text>
        <Text style={styles.patientId}>{patientId}</Text>

        <TouchableOpacity style={styles.editButton} onPress={onEditPress}>
          <Ionicons name="pencil" size={16} color="#64748B" />
          <Text style={styles.editButtonText}>Edit Profile</Text>
        </TouchableOpacity>
      </View>
    );
  }
);

ProfileHeader.displayName = 'ProfileHeader';

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
    backgroundColor: '#F8FAFC',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  name: {
    fontSize: 24,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
  },
  patientId: {
    fontSize: 14,
    color: '#06B6D4',
    marginBottom: 16,
    fontWeight: '500',
  },
  editButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 6,
  },
  editButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#64748B',
  },
  skeletonAvatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#E2E8F0',
    marginBottom: 16,
  },
  skeletonName: {
    width: 150,
    height: 24,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 6,
  },
  skeletonId: {
    width: 100,
    height: 16,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginBottom: 16,
  },
  skeletonButton: {
    width: 120,
    height: 40,
    backgroundColor: '#E2E8F0',
    borderRadius: 24,
  },
});
