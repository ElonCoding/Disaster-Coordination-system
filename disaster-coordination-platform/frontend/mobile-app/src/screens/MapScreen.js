import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { Card, Title, Text, Button, Chip, ActivityIndicator } from 'react-native-paper';
import MapView, { Marker, Circle } from 'react-native-maps';
import { useAuth } from '../contexts/AuthContext';
import { useLocation } from '../contexts/LocationContext';

const MapScreen = () => {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [mapRegion, setMapRegion] = useState(null);

  const { user } = useAuth();
  const { location } = useLocation();

  useEffect(() => {
    if (location) {
      setMapRegion({
        latitude: location.latitude,
        longitude: location.longitude,
        latitudeDelta: 0.0922,
        longitudeDelta: 0.0421,
      });
      fetchIncidents();
    }
  }, [location]);

  const fetchIncidents = async () => {
    try {
      const response = await fetch('/api/incidents/map', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setIncidents(data.incidents);
      } else {
        console.error('Failed to fetch incidents for map');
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

  const getMarkerColor = (severity) => {
    switch (severity) {
      case 'critical': return '#d32f2f';
      case 'high': return '#f57c00';
      case 'medium': return '#1976d2';
      case 'low': return '#388e3c';
      default: return '#757575';
    }
  };

  const getIncidentIcon = (type) => {
    switch (type) {
      case 'flood': return '🌊';
      case 'earthquake': return '🏠';
      case 'fire': return '🔥';
      case 'landslide': return '🏔️';
      case 'cyclone': return '🌪️';
      case 'medical': return '🏥';
      default: return '📋';
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
        <Text>Loading map...</Text>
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
      {/* Map */}
      <Card style={styles.mapCard}>
        <MapView
          style={styles.map}
          region={mapRegion}
          onRegionChangeComplete={setMapRegion}
          showsUserLocation={true}
          showsMyLocationButton={true}
        >
          {/* User location circle */}
          {location && (
            <Circle
              center={{
                latitude: location.latitude,
                longitude: location.longitude,
              }}
              radius={location.accuracy}
              fillColor="rgba(0, 122, 255, 0.1)"
              strokeColor="rgba(0, 122, 255, 0.5)"
              strokeWidth={1}
            />
          )}

          {/* Incident markers */}
          {incidents.map((incident) => (
            <Marker
              key={incident.id}
              coordinate={{
                latitude: incident.latitude,
                longitude: incident.longitude,
              }}
              pinColor={getMarkerColor(incident.severity)}
              onPress={() => setSelectedIncident(incident)}
              title={incident.type}
              description={incident.description}
            />
          ))}
        </MapView>
      </Card>

      {/* Legend */}
      <Card style={styles.legendCard}>
        <Card.Content>
          <Title>Incident Severity</Title>
          <View style={styles.legendContainer}>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#d32f2f' }]} />
              <Text>Critical</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#f57c00' }]} />
              <Text>High</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#1976d2' }]} />
              <Text>Medium</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendDot, { backgroundColor: '#388e3c' }]} />
              <Text>Low</Text>
            </View>
          </View>
        </Card.Content>
      </Card>

      {/* Selected Incident Details */}
      {selectedIncident && (
        <Card style={styles.incidentCard}>
          <Card.Content>
            <Title>
              {getIncidentIcon(selectedIncident.type)} {selectedIncident.type}
            </Title>
            
            <View style={styles.incidentHeader}>
              <Chip 
                style={[styles.severityChip, { backgroundColor: getMarkerColor(selectedIncident.severity) }]}
                textStyle={{ color: 'white' }}
              >
                {selectedIncident.severity}
              </Chip>
              <Chip 
                style={[styles.statusChip, { backgroundColor: '#1976d2' }]}
                textStyle={{ color: 'white' }}
              >
                {selectedIncident.status}
              </Chip>
            </View>

            <Text style={styles.description}>{selectedIncident.description}</Text>
            
            <View style={styles.incidentDetails}>
              <Text style={styles.detailText}>
                📍 Distance: {selectedIncident.distance?.toFixed(1) || 'N/A'} km
              </Text>
              <Text style={styles.detailText}>
                🕐 Reported: {new Date(selectedIncident.created_at).toLocaleString()}
              </Text>
              <Text style={styles.detailText}>
                👤 Reporter: {selectedIncident.reporter_name || 'Anonymous'}
              </Text>
            </View>

            <Button
              mode="contained"
              onPress={() => {
                // Navigate to detailed view or report screen
                console.log('View details for incident:', selectedIncident.id);
              }}
              style={styles.viewDetailsButton}
            >
              View Details
            </Button>
          </Card.Content>
        </Card>
      )}

      {/* Quick Actions */}
      <Card style={styles.actionsCard}>
        <Card.Content>
          <Title>Quick Actions</Title>
          <View style={styles.actionButtons}>
            <Button
              mode="contained"
              onPress={() => navigation.navigate('Report')}
              style={styles.actionButton}
              icon="alert-circle"
            >
              Report Incident
            </Button>
            <Button
              mode="outlined"
              onPress={() => fetchIncidents()}
              style={styles.actionButton}
              icon="refresh"
            >
              Refresh Map
            </Button>
          </View>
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
  mapCard: {
    margin: 16,
    height: 400,
    elevation: 4,
  },
  map: {
    height: '100%',
    width: '100%',
  },
  legendCard: {
    margin: 16,
    elevation: 2,
  },
  legendContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 8,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 4,
  },
  incidentCard: {
    margin: 16,
    elevation: 4,
  },
  incidentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 8,
  },
  severityChip: {
    marginRight: 4,
  },
  statusChip: {
    marginLeft: 4,
  },
  description: {
    marginVertical: 8,
  },
  incidentDetails: {
    marginVertical: 8,
  },
  detailText: {
    fontSize: 14,
    color: '#666',
    marginVertical: 2,
  },
  viewDetailsButton: {
    marginTop: 16,
  },
  actionsCard: {
    margin: 16,
    marginBottom: 32,
    elevation: 2,
  },
  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  actionButton: {
    flex: 1,
    marginHorizontal: 4,
  },
});

export default MapScreen;