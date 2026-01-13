const express = require('express');
const router = express.Router();
const { GeospatialProcessor } = require('../services/GeospatialProcessor');

// Spatial query operations
router.post('/query', async (req, res) => {
  try {
    const { query, parameters = {}, bounds } = req.body;
    
    if (!query) {
      return res.status(400).json({ error: 'Query is required' });
    }

    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const results = await geospatialProcessor.executeSpatialQuery(query, parameters, bounds);
    
    res.json({
      success: true,
      results,
      query,
      parameters,
      count: results.length
    });
  } catch (error) {
    req.logger.error('Spatial query error:', error);
    res.status(500).json({ error: 'Failed to execute spatial query' });
  }
});

// Buffer analysis
router.post('/buffer', async (req, res) => {
  try {
    const { center, radius, units = 'meters', incidentTypes = [] } = req.body;
    
    if (!center || !center.latitude || !center.longitude) {
      return res.status(400).json({ error: 'Center coordinates are required' });
    }

    if (!radius || radius <= 0) {
      return res.status(400).json({ error: 'Valid radius is required' });
    }

    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const bufferResults = await geospatialProcessor.createBufferAnalysis(center, radius, units, incidentTypes);
    
    res.json({
      success: true,
      buffer: bufferResults,
      center,
      radius,
      units,
      incidentTypes
    });
  } catch (error) {
    req.logger.error('Buffer analysis error:', error);
    res.status(500).json({ error: 'Failed to create buffer analysis' });
  }
});

// Incident clustering
router.post('/cluster', async (req, res) => {
  try {
    const { bounds, incidentTypes = [], timeframe = '24h', clusterRadius = 1000, minPoints = 3 } = req.body;
    
    if (!bounds) {
      return res.status(400).json({ error: 'Bounds are required' });
    }

    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const clusters = await geospatialProcessor.clusterIncidents(bounds, {
      incidentTypes,
      timeframe,
      clusterRadius,
      minPoints
    });
    
    res.json({
      success: true,
      clusters,
      clusterCount: clusters.length,
      parameters: {
        clusterRadius,
        minPoints,
        timeframe,
        incidentTypes
      },
      bounds
    });
  } catch (error) {
    req.logger.error('Incident clustering error:', error);
    res.status(500).json({ error: 'Failed to cluster incidents' });
  }
});

// Route calculation
router.post('/route', async (req, res) => {
  try {
    const { origin, destination, mode = 'driving', avoid = [], includeTraffic = false, includeIncidents = false } = req.body;
    
    if (!origin || !destination) {
      return res.status(400).json({ error: 'Origin and destination are required' });
    }

    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const route = await geospatialProcessor.calculateRoute(origin, destination, {
      mode,
      avoid,
      includeTraffic,
      includeIncidents
    });
    
    res.json({
      success: true,
      route,
      origin,
      destination,
      mode,
      avoid,
      includeTraffic,
      includeIncidents
    });
  } catch (error) {
    req.logger.error('Route calculation error:', error);
    res.status(500).json({ error: 'Failed to calculate route' });
  }
});

// Get geofenced zones
router.get('/zones', async (req, res) => {
  try {
    const { bounds, zoneTypes = ['alert', 'evacuation', 'restricted'], active = true } = req.query;
    
    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const zones = await geospatialProcessor.getGeofencedZones({
      bounds: bounds ? JSON.parse(bounds) : null,
      zoneTypes: zoneTypes.split(','),
      active: active === 'true'
    });
    
    res.json({
      success: true,
      zones,
      count: zones.length,
      zoneTypes: zoneTypes.split(','),
      active
    });
  } catch (error) {
    req.logger.error('Get zones error:', error);
    res.status(500).json({ error: 'Failed to get geofenced zones' });
  }
});

// Create geofenced zone
router.post('/zones', async (req, res) => {
  try {
    const { name, description, geometry, zoneType, active = true, metadata = {} } = req.body;
    
    if (!name || !geometry || !zoneType) {
      return res.status(400).json({ error: 'Name, geometry, and zone type are required' });
    }

    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const zone = await geospatialProcessor.createGeofencedZone({
      name,
      description,
      geometry,
      zoneType,
      active,
      metadata
    });
    
    res.json({
      success: true,
      zone,
      message: 'Geofenced zone created successfully'
    });
  } catch (error) {
    req.logger.error('Create zone error:', error);
    res.status(500).json({ error: 'Failed to create geofenced zone' });
  }
});

// Update geofenced zone
router.put('/zones/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;
    
    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const zone = await geospatialProcessor.updateGeofencedZone(id, updates);
    
    res.json({
      success: true,
      zone,
      message: 'Geofenced zone updated successfully'
    });
  } catch (error) {
    req.logger.error('Update zone error:', error);
    res.status(500).json({ error: 'Failed to update geofenced zone' });
  }
});

// Delete geofenced zone
router.delete('/zones/:id', async (req, res) => {
  try {
    const { id } = req.params;
    
    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    await geospatialProcessor.deleteGeofencedZone(id);
    
    res.json({
      success: true,
      message: 'Geofenced zone deleted successfully'
    });
  } catch (error) {
    req.logger.error('Delete zone error:', error);
    res.status(500).json({ error: 'Failed to delete geofenced zone' });
  }
});

// Distance calculation
router.post('/distance', async (req, res) => {
  try {
    const { point1, point2, mode = 'straight' } = req.body;
    
    if (!point1 || !point2) {
      return res.status(400).json({ error: 'Both points are required' });
    }

    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const distance = await geospatialProcessor.calculateDistance(point1, point2, mode);
    
    res.json({
      success: true,
      distance,
      mode,
      point1,
      point2
    });
  } catch (error) {
    req.logger.error('Distance calculation error:', error);
    res.status(500).json({ error: 'Failed to calculate distance' });
  }
});

// Area calculation
router.post('/area', async (req, res) => {
  try {
    const { geometry, units = 'square_meters' } = req.body;
    
    if (!geometry) {
      return res.status(400).json({ error: 'Geometry is required' });
    }

    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const area = await geospatialProcessor.calculateArea(geometry, units);
    
    res.json({
      success: true,
      area,
      units,
      geometry
    });
  } catch (error) {
    req.logger.error('Area calculation error:', error);
    res.status(500).json({ error: 'Failed to calculate area' });
  }
});

// Intersection analysis
router.post('/intersection', async (req, res) => {
  try {
    const { geometry1, geometry2 } = req.body;
    
    if (!geometry1 || !geometry2) {
      return res.status(400).json({ error: 'Both geometries are required' });
    }

    const geospatialProcessor = new GeospatialProcessor(req.pool, req.redisClient, req.logger);
    const intersection = await geospatialProcessor.calculateIntersection(geometry1, geometry2);
    
    res.json({
      success: true,
      intersection,
      geometry1,
      geometry2
    });
  } catch (error) {
    req.logger.error('Intersection analysis error:', error);
    res.status(500).json({ error: 'Failed to calculate intersection' });
  }
});

module.exports = router;