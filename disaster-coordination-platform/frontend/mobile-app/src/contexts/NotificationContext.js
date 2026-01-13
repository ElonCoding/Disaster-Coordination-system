import React, { createContext, useState, useContext, useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import io from 'socket.io-client';

const NotificationContext = createContext();

export const useNotification = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
};

export const NotificationProvider = ({ children }) => {
  const [notifications, setNotifications] = useState([]);
  const [socket, setSocket] = useState(null);
  const [expoPushToken, setExpoPushToken] = useState('');

  useEffect(() => {
    // Configure notifications
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
      }),
    });

    // Register for push notifications
    registerForPushNotificationsAsync().then(token => {
      if (token) {
        setExpoPushToken(token);
        // Send token to backend
        sendPushTokenToBackend(token);
      }
    });

    // Listen for notifications
    const notificationListener = Notifications.addNotificationReceivedListener(notification => {
      addNotification(notification);
    });

    const responseListener = Notifications.addNotificationResponseReceivedListener(response => {
      handleNotificationTap(response.notification);
    });

    // Initialize socket connection
    initializeSocket();

    return () => {
      Notifications.removeNotificationSubscription(notificationListener);
      Notifications.removeNotificationSubscription(responseListener);
      if (socket) {
        socket.disconnect();
      }
    };
  }, []);

  const registerForPushNotificationsAsync = async () => {
    let token;

    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    if (Device.isDevice) {
      const { status: existingStatus } = await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;
      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }
      if (finalStatus !== 'granted') {
        alert('Failed to get push token for push notification!');
        return;
      }
      token = (await Notifications.getExpoPushTokenAsync()).data;
    } else {
      alert('Must use physical device for Push Notifications');
    }

    return token;
  };

  const sendPushTokenToBackend = async (token) => {
    try {
      // This will be implemented when we have the auth context
      // For now, we'll store it and send it when user logs in
      await AsyncStorage.setItem('pushToken', token);
    } catch (error) {
      console.error('Error storing push token:', error);
    }
  };

  const initializeSocket = () => {
    const socketInstance = io(process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000', {
      transports: ['websocket'],
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    });

    socketInstance.on('connect', () => {
      console.log('Socket connected:', socketInstance.id);
    });

    socketInstance.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    socketInstance.on('new-incident', (data) => {
      addNotification({
        id: `incident-${data.id}`,
        title: 'New Incident Reported',
        body: `${data.type} incident reported near your location`,
        data: { type: 'incident', incidentId: data.id },
        timestamp: new Date(),
      });
    });

    socketInstance.on('incident-update', (data) => {
      addNotification({
        id: `update-${data.id}`,
        title: 'Incident Update',
        body: data.message,
        data: { type: 'update', incidentId: data.id },
        timestamp: new Date(),
      });
    });

    socketInstance.on('emergency-alert', (data) => {
      addNotification({
        id: `emergency-${Date.now()}`,
        title: 'Emergency Alert',
        body: data.message,
        data: { type: 'emergency', alertId: data.id },
        timestamp: new Date(),
        priority: 'high',
      });
    });

    setSocket(socketInstance);
  };

  const addNotification = (notification) => {
    setNotifications(prev => {
      const exists = prev.find(n => n.id === notification.id);
      if (exists) {
        return prev;
      }
      return [notification, ...prev].slice(0, 50); // Keep last 50 notifications
    });

    // Show local notification
    if (notification.title) {
      Notifications.scheduleNotificationAsync({
        content: {
          title: notification.title,
          body: notification.body,
          data: notification.data,
          priority: notification.priority || 'default',
        },
        trigger: null, // Show immediately
      });
    }
  };

  const markAsRead = (notificationId) => {
    setNotifications(prev =>
      prev.map(notification =>
        notification.id === notificationId
          ? { ...notification, read: true }
          : notification
      )
    );
  };

  const markAllAsRead = () => {
    setNotifications(prev =>
      prev.map(notification => ({ ...notification, read: true }))
    );
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const handleNotificationTap = (notification) => {
    // Handle notification tap based on type
    const { data } = notification;
    
    if (data?.type === 'incident' || data?.type === 'update') {
      // Navigate to incident details
      console.log('Navigate to incident:', data.incidentId);
    } else if (data?.type === 'emergency') {
      // Navigate to emergency information
      console.log('Navigate to emergency alert:', data.alertId);
    }
  };

  const getUnreadCount = () => {
    return notifications.filter(n => !n.read).length;
  };

  const value = {
    notifications,
    expoPushToken,
    socket,
    addNotification,
    markAsRead,
    markAllAsRead,
    clearNotifications,
    getUnreadCount,
  };

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
};