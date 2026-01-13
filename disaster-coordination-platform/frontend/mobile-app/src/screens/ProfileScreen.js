import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { Card, Title, Text, Button, Chip, ActivityIndicator, Avatar } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import { useNotification } from '../contexts/NotificationContext';

const ProfileScreen = () => {
  const [userProfile, setUserProfile] = useState(null);
  const [userReports, setUserReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const { user, logout } = useAuth();
  const { notifications, markAsRead, getUnreadCount } = useNotification();

  useEffect(() => {
    fetchUserProfile();
    fetchUserReports();
  }, []);

  const fetchUserProfile = async () => {
    try {
      const response = await fetch('/api/users/profile', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setUserProfile(data);
      } else {
        console.error('Failed to fetch user profile');
      }
    } catch (error) {
      console.error('Error fetching user profile:', error);
    }
  };

  const fetchUserReports = async () => {
    try {
      const response = await fetch('/api/users/reports', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setUserReports(data.reports);
      } else {
        console.error('Failed to fetch user reports');
      }
    } catch (error) {
      console.error('Error fetching user reports:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchUserProfile();
    await fetchUserReports();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    try {
      await logout();
      // Navigation will be handled by AuthContext
    } catch (error) {
      console.error('Logout error:', error);
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical': return '#d32f2f';
      case 'high': return '#f57c00';
      case 'medium': return '#1976d2';
      case 'low': return '#388e3c';
      default: return '#757575';
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active': return '#d32f2f';
      case 'acknowledged': return '#f57c00';
      case 'assigned': return '#1976d2';
      case 'resolved': return '#388e3c';
      default: return '#757575';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
        <Text>Loading profile...</Text>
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
      {/* User Profile Header */}
      <Card style={styles.profileCard}>
        <Card.Content>
          <View style={styles.profileHeader}>
            <Avatar.Text 
              size={64} 
              label={user?.name?.charAt(0) || 'U'} 
              style={styles.avatar}
            />
            <View style={styles.profileInfo}>
              <Title>{user?.name || 'User'}</Title>
              <Text style={styles.phoneText}>📱 {user?.phoneNumber}</Text>
              <Text style={styles.emailText}>📧 {user?.email || 'No email'}</Text>
            </View>
          </View>
          
          <View style={styles.userStats}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{userReports.length}</Text>
              <Text style={styles.statLabel}>Reports</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{getUnreadCount()}</Text>
              <Text style={styles.statLabel}>Unread</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{notifications.length}</Text>
              <Text style={styles.statLabel}>Total</Text>
            </View>
          </View>
        </Card.Content>
      </Card>

      {/* Account Settings */}
      <Card style={styles.settingsCard}>
        <Card.Content>
          <Title>Account Settings</Title>
          
          <Button
            mode="outlined"
            onPress={() => {
              // Navigate to edit profile
              console.log('Edit profile');
            }}
            style={styles.settingButton}
            icon="account-edit"
          >
            Edit Profile
          </Button>
          
          <Button
            mode="outlined"
            onPress={() => {
              // Navigate to notification settings
              console.log('Notification settings');
            }}
            style={styles.settingButton}
            icon="bell"
          >
            Notification Settings
          </Button>
          
          <Button
            mode="outlined"
            onPress={() => {
              // Navigate to privacy settings
              console.log('Privacy settings');
            }}
            style={styles.settingButton}
            icon="shield-account"
          >
            Privacy Settings
          </Button>
          
          <Button
            mode="outlined"
            onPress={() => {
              // Navigate to language settings
              console.log('Language settings');
            }}
            style={styles.settingButton}
            icon="translate"
          >
            Language: English
          </Button>
        </Card.Content>
      </Card>

      {/* Recent Reports */}
      <Card style={styles.reportsCard}>
        <Card.Content>
          <Title>Your Recent Reports</Title>
          
          {userReports.length === 0 ? (
            <Text style={styles.noReportsText}>
              You haven't reported any incidents yet
            </Text>
          ) : (
            userReports.slice(0, 5).map((report) => (
              <Card key={report.id} style={styles.reportCard}>
                <Card.Content>
                  <View style={styles.reportHeader}>
                    <Title style={styles.reportTitle}>{report.type}</Title>
                    <View style={styles.reportChips}>
                      <Chip 
                        style={[styles.severityChip, { backgroundColor: getSeverityColor(report.severity) }]}
                        textStyle={{ color: 'white' }}
                      >
                        {report.severity}
                      </Chip>
                      <Chip 
                        style={[styles.statusChip, { backgroundColor: getStatusColor(report.status) }]}
                        textStyle={{ color: 'white' }}
                      >
                        {report.status}
                      </Chip>
                    </View>
                  </View>
                  
                  <Text style={styles.reportDescription} numberOfLines={2}>
                    {report.description}
                  </Text>
                  
                  <Text style={styles.reportTime}>
                    📅 {new Date(report.created_at).toLocaleString()}
                  </Text>
                </Card.Content>
              </Card>
            ))
          )}
        </Card.Content>
      </Card>

      {/* Logout */}
      <Card style={styles.logoutCard}>
        <Card.Content>
          <Button
            mode="contained"
            onPress={handleLogout}
            style={styles.logoutButton}
            icon="logout"
          >
            Logout
          </Button>
        </Card.Content>
      </Card>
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
  profileCard: {
    margin: 16,
    elevation: 4,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatar: {
    marginRight: 16,
  },
  profileInfo: {
    flex: 1,
  },
  phoneText: {
    color: '#666',
    marginTop: 4,
  },
  emailText: {
    color: '#666',
    marginTop: 2,
  },
  userStats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1976d2',
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
  },
  settingsCard: {
    margin: 16,
    elevation: 2,
  },
  settingButton: {
    marginVertical: 4,
  },
  reportsCard: {
    margin: 16,
    elevation: 2,
  },
  noReportsText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 16,
  },
  reportCard: {
    marginTop: 16,
  },
  reportHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  reportTitle: {
    fontSize: 16,
  },
  reportChips: {
    flexDirection: 'row',
  },
  severityChip: {
    marginRight: 4,
  },
  statusChip: {
    marginLeft: 4,
  },
  reportDescription: {
    marginVertical: 8,
  },
  reportTime: {
    fontSize: 12,
    color: '#666',
  },
  logoutCard: {
    margin: 16,
    marginBottom: 32,
    elevation: 2,
  },
  logoutButton: {
    backgroundColor: '#d32f2f',
  },
});

export default ProfileScreen;