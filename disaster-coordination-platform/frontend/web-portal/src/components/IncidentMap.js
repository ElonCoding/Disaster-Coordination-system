import React, { useState, useEffect, useRef } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Chip,
  Button,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Grid,
  IconButton,
  Alert
} from '@mui/material';
import {
  FilterList as FilterIcon,
  Refresh as RefreshIcon,
  LocationOn as LocationIcon,
  Warning as WarningIcon
} from '@mui/icons-material';
import Map, { Marker, Popup, NavigationControl, FullscreenControl } from 'react-map-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import axios from 'axios';

function IncidentMap() {
  const [incidents, setIncidents] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState({
    severity: 'all',
    status: 'all',
    type: 'all',
    timeRange: '24h'
  });
  
  const mapRef = useRef();
  const mapboxToken = process.env.REACT_APP_MAPBOX_TOKEN || 'pk.eyJ1IjoiZGVtby11c2VyIiwiYSI6ImNrbzJ4cW5xYjAwaGMydXBlM2F1dG1jY2YifQ.YB1oZRgTBz1X9zG1KxXf1g';

  const initialViewState = {
    longitude: 78.9629,
    latitude: 20.5937,
    zoom: 5
  };

  useEffect(() => {
    fetchIncidents();
    const interval = setInterval(fetchIncidents, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, [filters]);

  const fetchIncidents = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = new URLSearchParams();
      if (filters.severity !== 'all') params.append('severity', filters.severity);
      if (filters.status !== 'all') params.append('status', filters.status);
      if (filters.type !== 'all') params.append('type', filters.type);
      if (filters.timeRange !== 'all') params.append('timeRange', filters.timeRange);

      const response = await axios.get(`/api/reports/map?${params}`);
      setIncidents(response.data.incidents);
    } catch (error) {
      setError('Failed to fetch incidents');
      console.error('Error fetching incidents:', error);
    } finally {
      setLoading(false);
    }
  };

  const getMarkerColor = (severity) => {
    switch (severity) {
      case 'critical': return '#d32f2f';
      case 'high': return '#f57c00';
      case 'medium': return '#fbc02d';
      case 'low': return '#689f38';
      default: return '#757575';
    }
  };

  const getMarkerSize = (severity) => {
    switch (severity) {
      case 'critical': return 24;
      case 'high': return 20;
      case 'medium': return 16;
      case 'low': return 12;
      default: return 16;
    }
  };

  const handleFilterChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const handleApplyFilters = () => {
    setFilterOpen(false);
    fetchIncidents();
  };

  const handleResetFilters = () => {
    setFilters({
      severity: 'all',
      status: 'all',
      type: 'all',
      timeRange: '24h'
    });
    setFilterOpen(false);
  };

  if (loading && incidents.length === 0) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh' }}>
        <Typography>Loading incidents...</Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Incident Map
        </Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<FilterIcon />}
            onClick={() => setFilterOpen(true)}
            sx={{ mr: 1 }}
          >
            Filters
          </Button>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={fetchIncidents}
          >
            Refresh
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      <Card>
        <CardContent sx={{ p: 0 }}>
          <Box sx={{ height: '70vh', position: 'relative' }}>
            <Map
              ref={mapRef}
              initialViewState={initialViewState}
              style={{ width: '100%', height: '100%' }}
              mapStyle="mapbox://styles/mapbox/streets-v11"
              mapboxAccessToken={mapboxToken}
            >
              <NavigationControl position="top-right" />
              <FullscreenControl position="top-right" />
              
              {incidents.map((incident) => (
                <Marker
                  key={incident.id}
                  longitude={incident.longitude}
                  latitude={incident.latitude}
                  anchor="bottom"
                  onClick={(e) => {
                    e.originalEvent.stopPropagation();
                    setSelectedIncident(incident);
                  }}
                >
                  <div
                    style={{
                      width: getMarkerSize(incident.severity),
                      height: getMarkerSize(incident.severity),
                      backgroundColor: getMarkerColor(incident.severity),
                      borderRadius: '50%',
                      border: '2px solid white',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.3)',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                  >
                    <WarningIcon style={{ color: 'white', fontSize: getMarkerSize(incident.severity) * 0.6 }} />
                  </div>
                </Marker>
              ))}

              {selectedIncident && (
                <Popup
                  longitude={selectedIncident.longitude}
                  latitude={selectedIncident.latitude}
                  anchor="top"
                  onClose={() => setSelectedIncident(null)}
                  closeButton={true}
                  closeOnClick={false}
                >
                  <Box sx={{ minWidth: 300, p: 2 }}>
                    <Typography variant="h6" gutterBottom>
                      {selectedIncident.title}
                    </Typography>
                    <Box sx={{ mb: 1 }}>
                      <Chip 
                        label={selectedIncident.severity} 
                        size="small"
                        color={
                          selectedIncident.severity === 'critical' ? 'error' :
                          selectedIncident.severity === 'high' ? 'warning' :
                          selectedIncident.severity === 'medium' ? 'info' : 'success'
                        }
                        sx={{ mr: 1 }}
                      />
                      <Chip 
                        label={selectedIncident.status} 
                        size="small"
                        variant="outlined"
                      />
                    </Box>
                    <Typography variant="body2" color="text.secondary" gutterBottom>
                      {selectedIncident.description}
                    </Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
                      <LocationIcon sx={{ mr: 1, fontSize: 16 }} />
                      <Typography variant="body2">
                        {selectedIncident.location}
                      </Typography>
                    </Box>
                    <Typography variant="caption" color="text.secondary">
                      Reported: {new Date(selectedIncident.created_at).toLocaleString()}
                    </Typography>
                    <Box sx={{ mt: 2, display: 'flex', gap: 1 }}>
                      <Button 
                        variant="contained" 
                        size="small"
                        onClick={() => {
                          // Navigate to incident details
                          window.location.href = `/reports/${selectedIncident.id}`;
                        }}
                      >
                        View Details
                      </Button>
                      <Button 
                        variant="outlined" 
                        size="small"
                        onClick={() => setSelectedIncident(null)}
                      >
                        Close
                      </Button>
                    </Box>
                  </Box>
                </Popup>
              )}
            </Map>
          </Box>
        </CardContent>
      </Card>

      {/* Filter Dialog */}
      <Dialog open={filterOpen} onClose={() => setFilterOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Filter Incidents</DialogTitle>
        <DialogContent>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Severity</InputLabel>
                <Select
                  value={filters.severity}
                  onChange={(e) => handleFilterChange('severity', e.target.value)}
                >
                  <MenuItem value="all">All Severities</MenuItem>
                  <MenuItem value="critical">Critical</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                  <MenuItem value="medium">Medium</MenuItem>
                  <MenuItem value="low">Low</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Status</InputLabel>
                <Select
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                >
                  <MenuItem value="all">All Status</MenuItem>
                  <MenuItem value="active">Active</MenuItem>
                  <MenuItem value="verified">Verified</MenuItem>
                  <MenuItem value="resolved">Resolved</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Incident Type</InputLabel>
                <Select
                  value={filters.type}
                  onChange={(e) => handleFilterChange('type', e.target.value)}
                >
                  <MenuItem value="all">All Types</MenuItem>
                  <MenuItem value="flood">Flood</MenuItem>
                  <MenuItem value="earthquake">Earthquake</MenuItem>
                  <MenuItem value="cyclone">Cyclone</MenuItem>
                  <MenuItem value="landslide">Landslide</MenuItem>
                  <MenuItem value="fire">Fire</MenuItem>
                  <MenuItem value="other">Other</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth>
                <InputLabel>Time Range</InputLabel>
                <Select
                  value={filters.timeRange}
                  onChange={(e) => handleFilterChange('timeRange', e.target.value)}
                >
                  <MenuItem value="1h">Last Hour</MenuItem>
                  <MenuItem value="6h">Last 6 Hours</MenuItem>
                  <MenuItem value="24h">Last 24 Hours</MenuItem>
                  <MenuItem value="7d">Last 7 Days</MenuItem>
                  <MenuItem value="30d">Last 30 Days</MenuItem>
                  <MenuItem value="all">All Time</MenuItem>
                </Select>
              </FormControl>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={handleResetFilters}>Reset</Button>
          <Button onClick={() => setFilterOpen(false)}>Cancel</Button>
          <Button onClick={handleApplyFilters} variant="contained">Apply</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default IncidentMap;