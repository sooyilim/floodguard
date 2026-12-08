import { View, Text, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import React, { useEffect, useState } from 'react';
import { ref, onValue, update, get } from 'firebase/database';
import { auth, database } from '../config/firebase';
import { hp, wp } from '../helpers/common';
import { theme } from '../theme/theme';
import ScreenWrapper from '../components/ScreenWrapper';
import Avatar from '../components/Avatar';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { formatDistanceToNow } from 'date-fns';
import { useFocusEffect } from '@react-navigation/native';

const Notifications = ({ navigation }) => {
  const [notifications, setNotifications] = useState([]);
  const user = auth.currentUser;

  useEffect(() => {
    if (user) {
      const notificationsRef = ref(database, `notifications/${user.uid}`);
      markAllAsRead();
      
      const unsubscribe = onValue(notificationsRef, (snapshot) => {
        const notificationsData = [];
        snapshot.forEach((childSnapshot) => {
          const notification = childSnapshot.val();
          const timestamp = notification.timestamp;
          
          notificationsData.push({
            id: childSnapshot.key,
            ...notification,
            timestamp: typeof timestamp === 'number' ? timestamp : Date.now()
          });
        });
        
        // Sort by comparing actual timestamps for "time ago" display
        notificationsData.sort((a, b) => {
          const timeA = new Date(a.timestamp);
          const timeB = new Date(b.timestamp);
          return timeB - timeA;  // Newest first (e.g., "1 minute ago" before "2 hours ago")
        });
        
        setNotifications(notificationsData);
      });
  
      return () => unsubscribe();
    }
  }, [user]);

  // Add useFocusEffect to handle immediate updates
  useFocusEffect(
    React.useCallback(() => {
      if (user) {
        markAllAsRead();
      }
    }, [user])
  );

  const markAllAsRead = async () => {
    if (user) {
      try {
        const notificationsRef = ref(database, `notifications/${user.uid}`);
        const snapshot = await get(notificationsRef);
        
        if (snapshot.exists()) {
          const updates = {};
          snapshot.forEach((childSnapshot) => {
            updates[`notifications/${user.uid}/${childSnapshot.key}/read`] = true;
          });
          
          if (Object.keys(updates).length > 0) {
            await update(ref(database), updates);
            // Force an immediate update of the notifications list
            const updatedSnapshot = await get(notificationsRef);
            const updatedData = [];
            updatedSnapshot.forEach((childSnapshot) => {
              updatedData.push({
                id: childSnapshot.key,
                ...childSnapshot.val(),
                read: true
              });
            });
            setNotifications(updatedData);
          }
        }
      } catch (error) {
        console.error('Error marking notifications as read:', error);
      }
    }
  };

  const renderNotification = ({ item }) => {
    const getNotificationIcon = (type) => {
      switch (type) {
        case 'like':
          return 'heart';
        case 'comment':
          return 'comment-text';
        case 'share':
          return 'share';
        default:
          return 'bell';
      }
    };

    return (
      <TouchableOpacity 
        style={[styles.notificationItem, !item.read && styles.unreadItem]}
        onPress={() => navigation.navigate('PostDetailsScreen', { postId: item.postId })}
      >
        <View style={styles.notificationContent}>
          <Avatar 
            uri={item.senderAvatar} 
            size={hp(5)} 
            rounded={theme.radius.full}
          />
          <View style={styles.textContainer}>
            <Text style={styles.notificationText}>
              <Text style={styles.username}>{item.senderName}</Text>
              {' '}{item.message}
            </Text>
            <Text style={styles.timestamp}>
              {formatDistanceToNow(new Date(item.timestamp), { addSuffix: true })}
            </Text>
          </View>
          <MaterialCommunityIcons 
            name={getNotificationIcon(item.type)}
            size={hp(2.5)}
            color={theme.colors.primary}
          />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScreenWrapper>
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => navigation.goBack()}>
            <MaterialCommunityIcons 
              name="arrow-left" 
              size={hp(3)} 
              color={theme.colors.text}
            />
          </TouchableOpacity>
          <Text style={styles.title}>Notifications</Text>
          <View style={{ width: hp(3) }} />
        </View>

        <FlatList
          data={notifications}
          renderItem={renderNotification}
          keyExtractor={item => item.id}
          contentContainerStyle={styles.listContainer}
          ListEmptyComponent={
            <Text style={styles.emptyText}>No notifications yet</Text>
          }
        />
      </View>
    </ScreenWrapper>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.colors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: wp(4),
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.gray100,
  },
  title: {
    fontSize: hp(2.2),
    fontWeight: theme.fonts.bold,
    color: theme.colors.text,
  },
  listContainer: {
    padding: wp(4),
  },
  notificationItem: {
    paddingVertical: hp(1.5),
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.gray100,
  },
  unreadItem: {
    backgroundColor: theme.colors.gray50,
  },
  notificationContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: wp(3),
  },
  textContainer: {
    flex: 1,
  },
  username: {
    fontWeight: theme.fonts.bold,
    color: theme.colors.textDark,
  },
  notificationText: {
    fontSize: hp(1.8),
    color: theme.colors.text,
  },
  timestamp: {
    fontSize: hp(1.4),
    color: theme.colors.textLight,
    marginTop: hp(0.5),
  },
  emptyText: {
    textAlign: 'center',
    fontSize: hp(2),
    color: theme.colors.textLight,
    marginTop: hp(4),
  },
});

export default Notifications;