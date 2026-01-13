import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  Typography,
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  Button,
  TextField,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  CircularProgress,
  Avatar,
  Badge,
  LinearProgress
} from '@mui/material';
import {
  Person as PersonIcon,
  Phone as PhoneIcon,
  LocationOn as LocationIcon,
  Assignment as AssignmentIcon,
  FilterList as FilterIcon,
  Search as SearchIcon,
  Refresh as RefreshIcon,
  TrendingUp as TrendingUpIcon,
  TrendingDown as TrendingDownIcon
} from '@mui/icons-material';
import axios from 'axios';

function Responders() {
  const [responders, setResponders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filters, setFilters] = useState({
    status: 'all',
    type: 'all',
    availability: 'all'
  });
  const [selectedResponder, setSelectedResponder] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [assignmentOpen, setAssignmentOpen] = useState(false);
  const [availableIncidents, setAvailableIncidents] = useState([]);

  useEffect(() => {
    fetchResponders();
    const interval = setInterval(fetchResponders, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, [searchTerm, filters]);

  const fetchResponders = async () => {
    try {
      setLoading(true);
      setError(null);
      
      const params = new URLSearchParams({
        search: searchTerm
      });

      if (filters.status !== 'all') params.append('status', filters.status);
      if (filters.type !== 'all') params.append('type', filters.type);
      if (filters.availability !== 'all') params.append('availability', filters.availability);

      const response = await axios.get(`/api/responders?${params}`);
      setResponders(response.data.responders);
    } catch (error) {
      setError('Failed to fetch responders');
      console.error('Error fetching responders:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchAvailableIncidents = async () => {
    try {
      const response = await axios.get('/api/incidents/available');
      setAvailableIncidents(response.data.incidents);
    } catch (error) {
      console.error('Error fetching incidents:', error);
    }
  };

  const handleViewDetails = (responder) => {
    setSelectedResponder(responder);
    setDetailOpen(true);
  };

  const handleAssignIncident = async (responder, incidentId) => {
    try {
      await axios.post('/api/assignments', {
        responder_id: responder.id,
        incident_id: incidentId
      });
      fetchResponders();
      setAssignmentOpen(false);
    } catch (error) {
      console.error('Assignment error:', error);
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'online': return 'success';
      case 'busy': return 'warning';
      case 'offline': return 'error';
      default: return 'default';
    }
  };

  const getAvailabilityColor = (availability) => {
    switch (availability) {
      case 'available': return 'success';
      case 'assigned': return 'warning';
      case 'unavailable': return 'error';
      default: return 'default';
    }
  };

  const getWorkloadColor = (workload) => {
    if (workload >= 80) return 'error';
    if (workload >= 60) return 'warning';
    return 'success';
  };

  if (loading) {
    return (
      <Box sx={{ width: '100%', mt: 2 }}>
        <LinearProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ mb: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h4" component="h1" gutterBottom>
          Emergency Responders
        </Typography>
        <Box>
          <Button
            variant="outlined"
            startIcon={<RefreshIcon />}
            onClick={fetchResponders}
            sx={{ mr: 1 }}
          >
            Refresh
          </Button>
          <Button
            variant="outlined"
            startIcon={<FilterIcon />}
            onClick={() => {/* Toggle filter panel */}}
          >
            Filters
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      )}

      {/* Search Bar */}
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <TextField
            fullWidth
            placeholder="Search responders by name, agency, or location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            InputProps={{
              startAdornment: <SearchIcon sx={{ mr: 1, color: 'text.secondary' }} />
            }}
          />
        </CardContent>
      </Card>

      {/* Stats Overview */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    Total Responders
                  </Typography>
                  <Typography variant="h4">
                    {responders.length}
                  </Typography>
                </Box>
                <PersonIcon color="primary" fontSize="large" />
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    Available Now
                  </Typography>
                  <Typography variant="h4" color="success.main">
                    {responders.filter(r => r.availability === 'available').length}
                  </Typography>
                </Box>
                <Badge color="success" variant="dot">
                  <PersonIcon color="success" fontSize="large" />
                </Badge>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    Currently Assigned
                  </Typography>
                  <Typography variant="h4" color="warning.main">
                    {responders.filter(r => r.availability === 'assigned').length}
                  </Typography>
                </Box>
                <Badge color="warning" variant="dot">
                  <AssignmentIcon color="warning" fontSize="large" />
                </Badge>
              </Box>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <Card>
            <CardContent>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box>
                  <Typography color="textSecondary" gutterBottom>
                    Average Response
                  </Typography>
                  <Typography variant="h4">
                    12m
                  </Typography>
                </Box>
                <TrendingUpIcon color="info" fontSize="large" />
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Responders Table */}
      <Card>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Responder</TableCell>
                <TableCell>Agency</TableCell>
                <TableCell>Role</TableCell>
                <TableCell>Location</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Availability</TableCell>
                <TableCell>Workload</TableCell>
                <TableCell>Contact</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {responders.map((responder) => (
                <TableRow key={responder.id} hover>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <Avatar sx={{ width: 32, height: 32, mr: 1 }}>
                        {responder.name.charAt(0)}
                      </Avatar>
                      <Box>
                        <Typography variant="body2" fontWeight="medium">
                          {responder.name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          ID: {responder.id}
                        </Typography>
                      </Box>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2">
                      {responder.agency}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip label={responder.role} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <LocationIcon sx={{ mr: 0.5, fontSize: 16 }} />
                      <Typography variant="body2" noWrap sx={{ maxWidth: 120 }}>
                        {responder.current_location}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Chip 
                      label={responder.status} 
                      size="small"
                      color={getStatusColor(responder.status)}
                    />
                  </TableCell>
                  <TableCell>
                    <Chip 
                      label={responder.availability} 
                      size="small"
                      color={getAvailabilityColor(responder.availability)}
                    />
                  </TableCell>
                  <TableCell>
                    <Box sx={{ minWidth: 120 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                        <Typography variant="body2" sx={{ mr: 1 }}>
                          {responder.workload}%
                        </Typography>
                        {responder.trend === 'up' ? (
                          <TrendingUpIcon color="error" fontSize="small" />
                        ) : (
                          <TrendingDownIcon color="success" fontSize="small" />
                        )}
                      </Box>
                      <LinearProgress 
                        variant="determinate" 
                        value={responder.workload}
                        color={getWorkloadColor(responder.workload)}
                        sx={{ height: 4, borderRadius: 2 }}
                      />
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center' }}>
                      <PhoneIcon sx={{ mr: 0.5, fontSize: 16 }} />
                      <Typography variant="body2">
                        {responder.phone}
                      </Typography>
                    </Box>
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={() => handleViewDetails(responder)}
                      >
                        View
                      </Button>
                      {responder.availability === 'available' && (
                        <Button
                          size="small"
                          variant="contained"
                          onClick={async () => {
                            await fetchAvailableIncidents();
                            setSelectedResponder(responder);
                            setAssignmentOpen(true);
                          }}
                        >
                          Assign
                        </Button>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      {/* Responder Detail Dialog */}
      <Dialog 
        open={detailOpen} 
        onClose={() => setDetailOpen(false)} 
        maxWidth="md" 
        fullWidth
      >
        <DialogTitle>
          Responder Details - {selectedResponder?.name}
        </DialogTitle>
        <DialogContent>
          {selectedResponder && (
            <Grid container spacing={2}>
              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" gutterBottom>
                  Basic Information
                </Typography>
                <Typography variant="body2">
                  <strong>Name:</strong> {selectedResponder.name}
                </Typography>
                <Typography variant="body2">
                  <strong>ID:</strong> {selectedResponder.id}
                </Typography>
                <Typography variant="body2">
                  <strong>Agency:</strong> {selectedResponder.agency}
                </Typography>
                <Typography variant="body2">
                  <strong>Role:</strong> {selectedResponder.role}
                </Typography>
                <Typography variant="body2">
                  <strong>Specialization:</strong> {selectedResponder.specialization}
                </Typography>
              </Grid>
              
              <Grid item xs={12} sm={6}>
                <Typography variant="subtitle2" gutterBottom>
                  Current Status
                </Typography>
                <Typography variant="body2">
                  <strong>Status:</strong> 
                  <Chip 
                    label={selectedResponder.status} 
                    size="small"
                    color={getStatusColor(selectedResponder.status)}
                    sx={{ ml: 1 }}
                  />
                </Typography>
                <Typography variant="body2">
                  <strong>Availability:</strong> 
                  <Chip 
                    label={selectedResponder.availability} 
                    size="small"
                    color={getAvailabilityColor(selectedResponder.availability)}
                    sx={{ ml: 1 }}
                  />
                </Typography>
                <Typography variant="body2">
                  <strong>Current Location:</strong> {selectedResponder.current_location}
                </Typography>
                <Typography variant="body2">
                  <strong>Workload:</strong> {selectedResponder.workload}%
                </Typography>
                <Typography variant="body2">
                  <strong>Response Time:</strong> {selectedResponder.avg_response_time} minutes
                </Typography>
              </Grid>
              
              <Grid item xs={12}>
                <Typography variant="subtitle2" gutterBottom>
                  Contact Information
                </Typography>
                <Typography variant="body2">
                  <strong>Phone:</strong> {selectedResponder.phone}
                </Typography>
                <Typography variant="body2">
                  <strong>Email:</strong> {selectedResponder.email}
                </Typography>
                <Typography variant="body2">
                  <strong>Emergency Contact:</strong> {selectedResponder.emergency_contact}
                </Typography>
              </Grid>
              
              <Grid item xs={12}>
                <Typography variant="subtitle2" gutterBottom>
                  Recent Assignments
                </Typography>
                {selectedResponder.recent_assignments && selectedResponder.recent_assignments.length > 0 ? (
                  <TableContainer component={Paper} variant="outlined">
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Incident</TableCell>
                          <TableCell>Status</TableCell>
                          <TableCell>Assigned</TableCell>
                          <TableCell>Completed</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {selectedResponder.recent_assignments.map((assignment, index) => (
                          <TableRow key={index}>
                            <TableCell>{assignment.incident_title}</TableCell>
                            <TableCell>
                              <Chip 
                                label={assignment.status} 
                                size="small"
                                color={assignment.status === 'completed' ? 'success' : 'warning'}
                              />
                            </TableCell>
                            <TableCell>{new Date(assignment.assigned_at).toLocaleString()}</TableCell>
                            <TableCell>
                              {assignment.completed_at ? 
                                new Date(assignment.completed_at).toLocaleString() : 
                                'In Progress'
                              }
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    No recent assignments
                  </Typography>
                )}
              </Grid>
            </Grid>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailOpen(false)}>Close</Button>
          {selectedResponder?.availability === 'available' && (
            <Button 
              variant="contained"
              onClick={async () => {
                await fetchAvailableIncidents();
                setAssignmentOpen(true);
                setDetailOpen(false);
              }}
            >
              Assign Incident
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Assignment Dialog */}
      <Dialog 
        open={assignmentOpen} 
        onClose={() => setAssignmentOpen(false)} 
        maxWidth="md" 
        fullWidth
      >
        <DialogTitle>
          Assign Incident to {selectedResponder?.name}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            Select an incident to assign to this responder
          </Typography>
          {availableIncidents.length === 0 ? (
            <Alert severity="info">
              No unassigned incidents available at this time
            </Alert>
          ) : (
            <TableContainer component={Paper} variant="outlined">
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Incident</TableCell>
                    <TableCell>Severity</TableCell>
                    <TableCell>Location</TableCell>
                    <TableCell>Reported</TableCell>
                    <TableCell>Action</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {availableIncidents.map((incident) => (
                    <TableRow key={incident.id}>
                      <TableCell>
                        <Typography variant="body2" noWrap sx={{ maxWidth: 200 }}>
                          {incident.title}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip 
                          label={incident.severity} 
                          size="small"
                          color={
                            incident.severity === 'critical' ? 'error' :
                            incident.severity === 'high' ? 'warning' :
                            incident.severity === 'medium' ? 'info' : 'success'
                          }
                        />
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', alignItems: 'center' }}>
                          <LocationIcon sx={{ mr: 0.5, fontSize: 16 }} />
                          <Typography variant="body2" noWrap sx={{ maxWidth: 150 }}>
                            {incident.location}
                          </Typography>
                        </Box>
                      </TableCell>
                      <TableCell>
                        {new Date(incident.created_at).toLocaleString()}
                      </TableCell>
                      <TableCell>
                        <Button
                          size="small"
                          variant="contained"
                          onClick={() => handleAssignIncident(selectedResponder, incident.id)}
                        >
                          Assign
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignmentOpen(false)}>Cancel</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}

export default Responders;