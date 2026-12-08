import React, { useState, useEffect, useRef } from 'react';
import { TouchableOpacity, Text, View, StyleSheet, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { theme } from '../theme/theme';
import { auth, database } from '../config/firebase';
import { ref, get } from 'firebase/database';
import { ReportActivityService } from '../services/reportActivityService';

const SupportButton = ({ 
  reportId, 
  supportUsername,
  initialSupportCount = 0, 
  onSupportChange 
}) => {
  const [supportCount, setSupportCount] = useState(initialSupportCount || 0);
  const [hasSupported, setHasSupported] = useState(false);
  const [loading, setLoading] = useState(false);
  const user = auth.currentUser;
  const isMountedRef = useRef(true);

  useEffect(() => {
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    // Check if user has already supported this report
    checkUserSupport();
  }, [reportId, user?.uid]);

  useEffect(() => {
    // Update local count when initialSupportCount changes
    if (isMountedRef.current) {
      setSupportCount(initialSupportCount || 0);
    }
  }, [initialSupportCount]);

  const checkUserSupport = async () => {
    // 🔍 检查当前用户是否已经支持过这个报告
    if (!user?.uid || !reportId) {
      if (isMountedRef.current) {
        setHasSupported(false);
      }
      return;
    }

    try {
      // 方法1: 检查 floodReports/{reportId}/supporters/{userId} 是否存在
      const supportRef = ref(database, `floodReports/${reportId}/supporters/${user.uid}`);
      const supportSnapshot = await get(supportRef);
      
      const isSupporting = supportSnapshot.exists();
      if (isMountedRef.current) {
        setHasSupported(isSupporting);
      }
      
      console.log(`🔍 User ${user.uid} support status for report ${reportId}: ${isSupporting}`);
    } catch (error) {
      console.error('Error checking user support:', error);
      // 🛡️ 出错时默认为未支持状态，避免重复支持
      if (isMountedRef.current) {
        setHasSupported(false);
      }
    }
  };

  const handleSupportPress = async () => {
    if (!user) {
      Alert.alert('Authentication Required', 'Please sign in to support this report');
      return;
    }

    if (loading || !isMountedRef.current) return;

    if (isMountedRef.current) {
      setLoading(true);
    }
    
    try {
      // 📊 使用 ReportActivityService 处理支持切换，自动更新 lastActivity
      const result = await ReportActivityService.handleSupportToggle(
        reportId, 
        user.uid, 
        supportUsername,
        !hasSupported  // 使用当前的 hasSupported 状态来决定是添加还是移除支持
        //一开始hasSupported = false
        //!hasSupported 就是 = true =》要addSupport
        //hasSupported 就是 = false =》要removeSupport
      );
      
      if (result !== undefined && result !== null && isMountedRef.current) {
        // 🔄 更新本地状态
        setSupportCount(result);
        setHasSupported(!hasSupported);
        
        // 📢 通知父组件支持数量变化
        if (onSupportChange) {
          onSupportChange(result);
        }
        
        console.log(`📊 Support ${!hasSupported ? 'added' : 'removed'} for report ${reportId}, new count: ${result}`);
      } else if (result === undefined || result === null) {
        throw new Error('Failed to get updated support count');
      }
    } catch (error) {
      console.error('Error updating support:', error);
      if (isMountedRef.current) {
        Alert.alert('Error', 'Failed to update support. Please try again.');
      }
    } finally {
      if (isMountedRef.current) {
        setLoading(false);
      }
    }
  };

  return (
    <TouchableOpacity
      style={[
        styles.supportButton,
        hasSupported && styles.supportButtonActive
      ]}
      onPress={handleSupportPress}
      disabled={loading}
    >
      <MaterialCommunityIcons
        name={hasSupported ? "account-multiple-plus" : "account-multiple-plus-outline"}
        size={20}
        color={hasSupported ? "#fff" : theme.colors.primary}
      />
      <Text style={[
        styles.supportText,
        hasSupported && styles.supportTextActive
      ]}>
        {supportCount} {supportCount === 1 ? 'person' : 'people'} affected
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  supportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f3f4f6',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: theme.colors.primary,
    marginTop: 8,
  },
  supportButtonActive: {
    backgroundColor: theme.colors.primary,
    borderColor: theme.colors.primary,
  },
  supportText: {
    marginLeft: 6,
    fontSize: 14,
    color: theme.colors.primary,
    fontWeight: '500',
  },
  supportTextActive: {
    color: '#fff',
  },
});

export default SupportButton;
