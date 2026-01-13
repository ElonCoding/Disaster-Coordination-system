import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl, Linking } from 'react-native';
import { Card, Title, Text, Button, Chip, ActivityIndicator, Avatar } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';

const NotificationsScreen = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const { user } = useAuth();
  const { notifications: contextNotifications, markAsRead, markAllAsRead, clearNotifications } = useNotification();

  useEffect(() => {
    fetchNotifications();
  }, []);

  useEffect(() => {
    // Sync with context notifications
    setNotifications(contextNotifications);
  }, [contextNotifications]);

  const fetchNotifications = async () => {
    try {
      const response = await fetch('/api/notifications', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setNotifications(data.notifications);
      } else {
        console.error('Failed to fetch notifications');
      }
    } catch (error) {
      console.error('Error fetching notifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  };

  const handleNotificationTap = (notification) => {
    // Mark as read
    markAsRead(notification.id);
    
    // Handle different notification types
    const { data } = notification;
    
    if (data?.type === 'incident' || data?.type === 'update') {
      // Navigate to incident details
      console.log('Navigate to incident:', data.incidentId);
    } else if (data?.type === 'emergency') {
      // Navigate to emergency information
      console.log('Navigate to emergency alert:', data.alertId);
    } else if (data?.url) {
      // Open URL if available
      Linking.openURL(data.url).catch(err => 
        console.error('Failed to open URL:', err)
      );
    }
  };

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'incident': return 'alert-circle';
      case 'update': return 'update';
      case 'emergency': return 'alert';
      case 'info': return 'information';
      default: return 'bell';
    }
  };

  const getNotificationColor = (type) => {
    switch (type) {
      case 'emergency': return '#d32f2f';
      case 'incident': return '#f57c00';
      case 'update': return '#1976d2';
      case 'info': return '#388e3c';
      default: return '#757575';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
        <Text>Loading notifications...</Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={styles.container}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }
    >
      {/* Header */}
      <Card style={styles.headerCard}>
        <Card.Content>
          <Title>Notifications</Title>
          <Text style={styles.headerText}>
            Stay updated with the latest incident reports and emergency alerts
          </Text>
          
          <View style={styles.headerActions}>
            <Button
              mode="text"
              onPress={markAllAsRead}
              style={styles.headerButton}
              icon="check-all"
            >
              Mark All Read
            </Button>
            <Button
              mode="text"
              onPress={clearNotifications}
              style={styles.headerButton}
              icon="delete"
            >
              Clear All
            </Button>
          </View>
        </Card.Content>
      </Card>

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <Card style={styles.emptyCard}>
          <Card.Content>
            <View style={styles.emptyContent}>
              <Avatar.Icon size={64} icon="bell-off" style={styles.emptyIcon} />
              <Title>No Notifications</Title>
              <Text style={styles.emptyText}>
                You don't have any notifications at the moment
              </Text>
            </View>
          </Card.Content>
        </Card>
      ) : (
        notifications.map((notification) => (
          <Card 
            key={notification.id} 
            style={[
              styles.notificationCard,
              !notification.read && styles.unreadCard
            ]}
            onPress={() => handleNotificationTap(notification)}
          >
            <Card.Content>
              <View style={styles.notificationHeader}>
                <Avatar.Icon 
                  size={40} 
                  icon={getNotificationIcon(notification.data?.type)} 
                  style={[styles.notificationIcon, { backgroundColor: getNotificationColor(notification.data?.type) }]}
                />
                <View style={styles.notificationContent}>
                  <Title style={styles.notificationTitle}>{notification.title}</Title>
                  <Text style={styles.notificationBody}>{notification.body}</Text>
                  <Text style={styles.notificationTime}>
                    {new Date(notification.timestamp).toLocaleString()}
                  </Text>
                </View>
                {!notification.read && <View style={styles.unreadDot} />}
              </View>
            </Card.Content>
          </Card>
        ))
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerCard: {
    margin: 16,
    elevation: 2,
  },
  headerText: {
    color: '#666',
    marginBottom: 16,
  },
  headerActions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  headerButton: {
    flex: 1,
    marginHorizontal: 4,
  },
  emptyCard: {
    margin: 16,
    elevation: 2,
  },
  emptyContent: {
    alignItems: 'center',
    paddingVertical: 32,
  },
  emptyIcon: {
    backgroundColor: '#e0e0e0',
    marginBottom: 16,
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 8,
  },
  notificationCard: {
    marginHorizontal: 16,
    marginVertical: 4,
    elevation: 2,
  },
  unreadCard: {
    borderLeftWidth: 4,
    borderLeftColor: '#1976d2',
  },
  notificationHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  notificationIcon: {
    marginRight: 12,
  },
  notificationContent: {
    flex: 1,
  },
  notificationTitle: {
    fontSize: 16,
    marginBottom: 4,
  },
  notificationBody: {
    color: '#666',
    marginBottom: 8,
  },
  notificationTime: {
    fontSize: 12,
    color: '#999',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#1976d2',
    marginLeft: 8,
  },
});

export default NotificationsScreen;