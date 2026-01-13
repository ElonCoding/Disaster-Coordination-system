const express = require('express');
const router = express.Router();
const { MapService } = require('../services/MapService');

// Get map tiles
router.get('/tiles/:z/:x/:y', async (req, res) => {
  try {
    const { z, x, y } = req.params;
    const { layer = 'osm', format = 'png' } = req.query;
    
    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const tile = await mapService.getTile(parseInt(z), parseInt(x), parseInt(y), layer, format);
    
    if (!tile) {
      return res.status(404).json({ error: 'Tile not found' });
    }

    res.setHeader('Content-Type', `image/${format}`);
    res.setHeader('Cache-Control', 'public, max-age=3600');
    res.send(tile);
  } catch (error) {
    req.logger.error('Get tile error:', error);
    res.status(500).json({ error: 'Failed to get tile' });
  }
});

// Get available map layers
router.get('/layers', async (req, res) => {
  try {
    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const layers = await mapService.getAvailableLayers();
    
    res.json({
      success: true,
      layers
    });
  } catch (error) {
    req.logger.error('Get layers error:', error);
    res.status(500).json({ error: 'Failed to get layers' });
  }
});

// Get incidents for map bounds
router.post('/incidents', async (req, res) => {
  try {
    const { bounds, filters = {}, includePredictions = false } = req.body;
    
    if (!bounds || !bounds.north || !bounds.south || !bounds.east || !bounds.west) {
      return res.status(400).json({ error: 'Bounds are required' });
    }

    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const incidents = await mapService.getIncidentsForBounds(bounds, filters, includePredictions);
    
    res.json({
      success: true,
      incidents,
      count: incidents.length,
      bounds,
      includePredictions
    });
  } catch (error) {
    req.logger.error('Get incidents error:', error);
    res.status(500).json({ error: 'Failed to get incidents' });
  }
});

// Get incident heatmaps
router.get('/heatmaps', async (req, res) => {
  try {
    const { bounds, severity, incidentType, timeframe = '24h', resolution = 'medium' } = req.query;
    
    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const heatmap = await mapService.getIncidentHeatmap({
      bounds: bounds ? JSON.parse(bounds) : null,
      severity: severity ? severity.split(',') : null,
      incidentType: incidentType ? incidentType.split(',') : null,
      timeframe,
      resolution
    });
    
    res.json({
      success: true,
      heatmap,
      resolution,
      timeframe
    });
  } catch (error) {
    req.logger.error('Get heatmap error:', error);
    res.status(500).json({ error: 'Failed to get heatmap' });
  }
});

// Get responders for map display
router.post('/responders', async (req, res) => {
  try {
    const { bounds, status, role, availability } = req.body;
    
    if (!bounds) {
      return res.status(400).json({ error: 'Bounds are required' });
    }

    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const responders = await mapService.getRespondersForBounds(bounds, {
      status,
      role,
      availability
    });
    
    res.json({
      success: true,
      responders,
      count: responders.length,
      bounds
    });
  } catch (error) {
    req.logger.error('Get responders error:', error);
    res.status(500).json({ error: 'Failed to get responders' });
  }
});

// Get shelters and facilities
router.post('/facilities', async (req, res) => {
  try {
    const { bounds, facilityTypes = ['shelter', 'hospital', 'police'] } = req.body;
    
    if (!bounds) {
      return res.status(400).json({ error: 'Bounds are required' });
    }

    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const facilities = await mapService.getFacilitiesForBounds(bounds, facilityTypes);
    
    res.json({
      success: true,
      facilities,
      count: facilities.length,
      facilityTypes,
      bounds
    });
  } catch (error) {
    req.logger.error('Get facilities error:', error);
    res.status(500).json({ error: 'Failed to get facilities' });
  }
});

// Get real-time map updates
router.get('/updates', async (req, res) => {
  try {
    const { since, bounds, types = ['incidents', 'responders'] } = req.query;
    
    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const updates = await mapService.getRealTimeUpdates({
      since: since ? new Date(since) : new Date(Date.now() - 30000), // 30 seconds ago
      bounds: bounds ? JSON.parse(bounds) : null,
      types: types.split(',')
    });
    
    res.json({
      success: true,
      updates,
      since: since || new Date(Date.now() - 30000).toISOString(),
      types
    });
  } catch (error) {
    req.logger.error('Get updates error:', error);
    res.status(500).json({ error: 'Failed to get updates' });
  }
});

// Get map configuration
router.get('/config', async (req, res) => {
  try {
    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const config = await mapService.getMapConfiguration();
    
    res.json({
      success: true,
      config
    });
  } catch (error) {
    req.logger.error('Get config error:', error);
    res.status(500).json({ error: 'Failed to get map configuration' });
  }
});

// Get weather overlay data
router.get('/weather', async (req, res) => {
  try {
    const { bounds, layers = 'radar,temperature' } = req.query;
    
    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const weatherData = await mapService.getWeatherOverlay({
      bounds: bounds ? JSON.parse(bounds) : null,
      layers: layers.split(',')
    });
    
    res.json({
      success: true,
      weather: weatherData,
      layers: layers.split(',')
    });
  } catch (error) {
    req.logger.error('Get weather error:', error);
    res.status(500).json({ error: 'Failed to get weather data' });
  }
});

// Get traffic overlay data
router.get('/traffic', async (req, res) => {
  try {
    const { bounds, includeIncidents = true } = req.query;
    
    const mapService = new MapService(req.pool, req.redisClient, req.logger);
    const trafficData = await mapService.getTrafficOverlay({
      bounds: bounds ? JSON.parse(bounds) : null,
      includeIncidents: includeIncidents === 'true'
    });
    
    res.json({
      success: true,
      traffic: trafficData,
      includeIncidents
    });
  } catch (error) {
    req.logger.error('Get traffic error:', error);
    res.status(500).json({ error: 'Failed to get traffic data' });
  }
});

module.exports = router;