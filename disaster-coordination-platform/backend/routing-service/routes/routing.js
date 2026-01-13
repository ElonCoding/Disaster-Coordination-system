const express = require('express');
const router = express.Router();
const { RoutingEngine } = require('../services/RoutingEngine');
const { authenticateToken } = require('../middleware/auth');

// Calculate optimal routes
router.post('/calculate', authenticateToken, async (req, res) => {
  try {
    const { incidents, responders, optimization = 'time', constraints = {} } = req.body;
    
    if (!Array.isArray(incidents) || !Array.isArray(responders)) {
      return res.status(400).json({ error: 'Incidents and responders arrays are required' });
    }

    if (incidents.length === 0 || responders.length === 0) {
      return res.status(400).json({ error: 'Incidents and responders arrays cannot be empty' });
    }

    const routingEngine = new RoutingEngine(req.pool, req.redisClient);
    const routingResult = await routingEngine.calculateOptimalRoutes({
      incidents,
      responders,
      optimization,
      constraints: {
        maxDistance: constraints.maxDistance || 50000,
        maxIncidents: constraints.maxIncidents || 5,
        skillsRequired: constraints.skillsRequired !== false,
        timeWindow: constraints.timeWindow || null,
        vehicleType: constraints.vehicleType || null
      }
    });

    res.json({
      success: true,
      routes: routingResult.routes,
      metrics: routingResult.metrics,
      optimization: routingResult.optimization,
      calculationTime: routingResult.calculationTime
    });
  } catch (error) {
    console.error('Route calculation error:', error);
    res.status(500).json({ error: 'Failed to calculate routes' });
  }
});

// Get routing matrix for zone
router.get('/matrix/:zone', authenticateToken, async (req, res) => {
  try {
    const { zone } = req.params;
    const { includeTraffic = true, timeOfDay = null } = req.query;
    
    const routingEngine = new RoutingEngine(req.pool, req.redisClient);
    const matrix = await routingEngine.getRoutingMatrix(zone, {
      includeTraffic: includeTraffic === 'true',
      timeOfDay: timeOfDay ? new Date(timeOfDay) : null
    });

    res.json({
      success: true,
      zone,
      matrix,
      generatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Routing matrix error:', error);
    res.status(500).json({ error: 'Failed to get routing matrix' });
  }
});

// Optimize existing routes
router.post('/optimize', authenticateToken, async (req, res) => {
  try {
    const { routes, optimizationType = 'time', constraints = {} } = req.body;
    
    if (!Array.isArray(routes) || routes.length === 0) {
      return res.status(400).json({ error: 'Routes array is required' });
    }

    const routingEngine = new RoutingEngine(req.pool, req.redisClient);
    const optimizedResult = await routingEngine.optimizeExistingRoutes({
      routes,
      optimizationType,
      constraints: {
        preserveAssignments: constraints.preserveAssignments !== false,
        maxDetour: constraints.maxDetour || 0.2,
        timeSlack: constraints.timeSlack || 300,
        capacity: constraints.capacity || null
      }
    });

    res.json({
      success: true,
      originalMetrics: optimizedResult.originalMetrics,
      optimizedMetrics: optimizedResult.optimizedMetrics,
      improvement: optimizedResult.improvement,
      optimizedRoutes: optimizedResult.optimizedRoutes
    });
  } catch (error) {
    console.error('Route optimization error:', error);
    res.status(500).json({ error: 'Failed to optimize routes' });
  }
});

// Get route alternatives
router.post('/alternatives', authenticateToken, async (req, res) => {
  try {
    const { origin, destination, options = {} } = req.body;
    
    if (!origin || !destination) {
      return res.status(400).json({ error: 'Origin and destination are required' });
    }

    const routingEngine = new RoutingEngine(req.pool, req.redisClient);
    const alternatives = await routingEngine.getRouteAlternatives(origin, destination, {
      maxAlternatives: options.maxAlternatives || 3,
      avoidTolls: options.avoidTolls === true,
      avoidHighways: options.avoidHighways === true,
      avoidFerries: options.avoidFerries === true,
      timePreference: options.timePreference || 'balanced'
    });

    res.json({
      success: true,
      alternatives,
      origin,
      destination
    });
  } catch (error) {
    console.error('Route alternatives error:', error);
    res.status(500).json({ error: 'Failed to get route alternatives' });
  }
});

// Get real-time traffic data
router.get('/traffic/:zone', authenticateToken, async (req, res) => {
  try {
    const { zone } = req.params;
    const { segments = 'all', includeIncidents = true } = req.query;
    
    const routingEngine = new RoutingEngine(req.pool, req.redisClient);
    const trafficData = await routingEngine.getTrafficData(zone, {
      segments: segments === 'all' ? null : segments.split(','),
      includeIncidents: includeIncidents === 'true'
    });

    res.json({
      success: true,
      zone,
      traffic: trafficData,
      updatedAt: new Date().toISOString()
    });
  } catch (error) {
    console.error('Traffic data error:', error);
    res.status(500).json({ error: 'Failed to get traffic data' });
  }
});

// Predict travel time
router.post('/predict-time', authenticateToken, async (req, res) => {
  try {
    const { origin, destination, departureTime = null, vehicleType = 'car' } = req.body;
    
    if (!origin || !destination) {
      return res.status(400).json({ error: 'Origin and destination are required' });
    }

    const routingEngine = new RoutingEngine(req.pool, req.redisClient);
    const prediction = await routingEngine.predictTravelTime(origin, destination, {
      departureTime: departureTime ? new Date(departureTime) : new Date(),
      vehicleType,
      includeWeather: true,
      includeEvents: true
    });

    res.json({
      success: true,
      prediction,
      confidence: prediction.confidence,
      factors: prediction.factors
    });
  } catch (error) {
    console.error('Travel time prediction error:', error);
    res.status(500).json({ error: 'Failed to predict travel time' });
  }
});

// Get routing analytics
router.get('/analytics', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '24h', zone, metric = 'all' } = req.query;
    
    const routingEngine = new RoutingEngine(req.pool, req.redisClient);
    const analytics = await routingEngine.getRoutingAnalytics({
      timeframe,
      zone,
      metric
    });

    res.json({
      success: true,
      analytics,
      timeframe,
      zone: zone || 'all'
    });
  } catch (error) {
    console.error('Routing analytics error:', error);
    res.status(500).json({ error: 'Failed to get routing analytics' });
  }
});

// Batch routing operations
router.post('/batch', authenticateToken, async (req, res) => {
  try {
    const { requests, optimization = 'time' } = req.body;
    
    if (!Array.isArray(requests) || requests.length === 0) {
      return res.status(400).json({ error: 'Requests array is required' });
    }

    if (requests.length > 100) {
      return res.status(400).json({ error: 'Maximum 100 requests allowed per batch' });
    }

    const routingEngine = new RoutingEngine(req.pool, req.redisClient);
    const batchResults = await routingEngine.processBatchRequests(requests, optimization);

    res.json({
      success: true,
      batchResults,
      processedCount: batchResults.length,
      optimization
    });
  } catch (error) {
    console.error('Batch routing error:', error);
    res.status(500).json({ error: 'Failed to process batch routing' });
  }
});

module.exports = router;