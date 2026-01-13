import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { Card, Title, Paragraph, Button, Chip, ActivityIndicator, Text } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import { useLocation } from '../contexts/LocationContext';
import { useNotification } from '../contexts/NotificationContext';

const HomeScreen = () => {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState({
    activeIncidents: 0,
    resolvedToday: 0,
    nearbyIncidents: 0
  });

  const { user } = useAuth();
  const { location, getCurrentLocation } = useLocation();
  const { notifications, getUnreadCount } = useNotification();

  useEffect(() => {
    fetchIncidents();
    getCurrentLocation();
  }, []);

  const fetchIncidents = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/incidents/nearby', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setIncidents(data.incidents);
        setStats(data.stats);
      } else {
        console.error('Failed to fetch incidents');
      }
    } catch (error) {
      console.error('Error fetching incidents:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchIncidents();
    setRefreshing(false);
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
        <Text>Loading incidents...</Text>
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
      {/* Welcome Section */}
      <Card style={styles.welcomeCard}>
        <Card.Content>
          <Title>Welcome, {user?.name || 'User'}</Title>
          <Paragraph>Stay safe and help others in your community</Paragraph>
          
          {location && (
            <Text style={styles.locationText}>
              📍 {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
            </Text>
          )}
        </Card.Content>
      </Card>

      {/* Quick Stats */}
      <View style={styles.statsContainer}>
        <Card style={styles.statCard}>
          <Card.Content>
            <Title style={styles.statNumber}>{stats.activeIncidents}</Title>
            <Text>Active Incidents</Text>
          </Card.Content>
        </Card>
        
        <Card style={styles.statCard}>
          <Card.Content>
            <Title style={styles.statNumber}>{stats.resolvedToday}</Title>
            <Text>Resolved Today</Text>
          </Card.Content>
        </Card>
        
        <Card style={styles.statCard}>
          <Card.Content>
            <Title style={styles.statNumber}>{stats.nearbyIncidents}</Title>
            <Text>Nearby</Text>
          </Card.Content>
        </Card>
      </View>

      {/* Recent Incidents */}
      <Card style={styles.incidentsCard}>
        <Card.Content>
          <Title>Recent Incidents Nearby</Title>
          
          {incidents.length === 0 ? (
            <Text style={styles.noIncidentsText}>
              No incidents reported in your area recently
            </Text>
          ) : (
            incidents.slice(0, 5).map((incident) => (
              <Card key={incident.id} style={styles.incidentCard}>
                <Card.Content>
                  <View style={styles.incidentHeader}>
                    <Title style={styles.incidentTitle}>{incident.type}</Title>
                    <View style={styles.chipsContainer}>
                      <Chip 
                        style={[styles.severityChip, { backgroundColor: getSeverityColor(incident.severity) }]}
                        textStyle={{ color: 'white' }}
                      >
                        {incident.severity}
                      </Chip>
                      <Chip 
                        style={[styles.statusChip, { backgroundColor: getStatusColor(incident.status) }]}
                        textStyle={{ color: 'white' }}
                      >
                        {incident.status}
                      </Chip>
                    </View>
                  </View>
                  
                  <Paragraph numberOfLines={2}>{incident.description}</Paragraph>
                  
                  <View style={styles.incidentFooter}>
                    <Text style={styles.distanceText}>
                      📍 {incident.distance?.toFixed(1) || 'N/A'} km away
                    </Text>
                    <Text style={styles.timeText}>
                      🕐 {new Date(incident.created_at).toLocaleTimeString()}
                    </Text>
                  </View>
                </Card.Content>
              </Card>
            ))
          )}
        </Card.Content>
      </Card>

      {/* Emergency Button */}
      <Card style={styles.emergencyCard}>
        <Card.Content>
          <Button 
            mode="contained" 
            style={styles.emergencyButton}
            onPress={() => navigation.navigate('Report', { emergency: true })}
          >
            🚨 Report Emergency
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
  welcomeCard: {
    margin: 16,
    elevation: 4,
  },
  locationText: {
    marginTop: 8,
    color: '#666',
    fontSize: 12,
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    marginHorizontal: 4,
    elevation: 2,
  },
  statNumber: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1976d2',
  },
  incidentsCard: {
    margin: 16,
    elevation: 4,
  },
  noIncidentsText: {
    textAlign: 'center',
    color: '#666',
    marginTop: 16,
  },
  incidentCard: {
    marginTop: 16,
    elevation: 2,
  },
  incidentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  incidentTitle: {
    fontSize: 16,
  },
  chipsContainer: {
    flexDirection: 'row',
  },
  severityChip: {
    marginRight: 4,
  },
  statusChip: {
    marginLeft: 4,
  },
  incidentFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  distanceText: {
    fontSize: 12,
    color: '#666',
  },
  timeText: {
    fontSize: 12,
    color: '#666',
  },
  emergencyCard: {
    margin: 16,
    elevation: 8,
  },
  emergencyButton: {
    backgroundColor: '#d32f2f',
    paddingVertical: 8,
  },
});

export default HomeScreen;