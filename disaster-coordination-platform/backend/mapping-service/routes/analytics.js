const express = require('express');
const router = express.Router();
const { MLProcessor } = require('../services/MLProcessor');

// Get incident predictions for a location
router.get('/predictions', async (req, res) => {
  try {
    const { latitude, longitude, timeframe = '24h', includeFactors = false } = req.query;
    
    if (!latitude || !longitude) {
      return res.status(400).json({ error: 'Latitude and longitude are required' });
    }

    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const predictions = await mlProcessor.predictIncidents({
      latitude: parseFloat(latitude),
      longitude: parseFloat(longitude),
      timeframe,
      includeFactors: includeFactors === 'true'
    });
    
    res.json({
      success: true,
      predictions,
      location: { latitude: parseFloat(latitude), longitude: parseFloat(longitude) },
      timeframe,
      includeFactors
    });
  } catch (error) {
    req.logger.error('Incident prediction error:', error);
    res.status(500).json({ error: 'Failed to get incident predictions' });
  }
});

// Get geographic trend analysis
router.get('/trends', async (req, res) => {
  try {
    const { bounds, incidentTypes = [], timeframe = '7d', granularity = 'daily' } = req.query;
    
    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const trends = await mlProcessor.analyzeGeographicTrends({
      bounds: bounds ? JSON.parse(bounds) : null,
      incidentTypes: incidentTypes ? incidentTypes.split(',') : [],
      timeframe,
      granularity
    });
    
    res.json({
      success: true,
      trends,
      timeframe,
      granularity,
      incidentTypes: incidentTypes ? incidentTypes.split(',') : []
    });
  } catch (error) {
    req.logger.error('Trend analysis error:', error);
    res.status(500).json({ error: 'Failed to analyze geographic trends' });
  }
});

// Get risk assessment by area
router.get('/risk', async (req, res) => {
  try {
    const { bounds, includeRecommendations = true, riskFactors = [] } = req.query;
    
    if (!bounds) {
      return res.status(400).json({ error: 'Bounds are required' });
    }

    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const riskAssessment = await mlProcessor.assessAreaRisk({
      bounds: JSON.parse(bounds),
      includeRecommendations: includeRecommendations === 'true',
      riskFactors: riskFactors ? riskFactors.split(',') : []
    });
    
    res.json({
      success: true,
      riskAssessment,
      bounds: JSON.parse(bounds),
      includeRecommendations
    });
  } catch (error) {
    req.logger.error('Risk assessment error:', error);
    res.status(500).json({ error: 'Failed to assess area risk' });
  }
});

// Get anomaly detection results
router.get('/anomalies', async (req, res) => {
  try {
    const { bounds, timeframe = '24h', sensitivity = 'medium', incidentTypes = [] } = req.query;
    
    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const anomalies = await mlProcessor.detectAnomalies({
      bounds: bounds ? JSON.parse(bounds) : null,
      timeframe,
      sensitivity,
      incidentTypes: incidentTypes ? incidentTypes.split(',') : []
    });
    
    res.json({
      success: true,
      anomalies,
      timeframe,
      sensitivity,
      incidentTypes: incidentTypes ? incidentTypes.split(',') : []
    });
  } catch (error) {
    req.logger.error('Anomaly detection error:', error);
    res.status(500).json({ error: 'Failed to detect anomalies' });
  }
});

// Get resource optimization recommendations
router.get('/optimization', async (req, res) => {
  try {
    const { bounds, resourceTypes = ['responders', 'vehicles'], timeframe = '24h' } = req.query;
    
    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const recommendations = await mlProcessor.optimizeResourceAllocation({
      bounds: bounds ? JSON.parse(bounds) : null,
      resourceTypes: resourceTypes.split(','),
      timeframe
    });
    
    res.json({
      success: true,
      recommendations,
      timeframe,
      resourceTypes: resourceTypes.split(',')
    });
  } catch (error) {
    req.logger.error('Resource optimization error:', error);
    res.status(500).json({ error: 'Failed to optimize resource allocation' });
  }
});

// Get ML model performance metrics
router.get('/performance', async (req, res) => {
  try {
    const { model = 'all', timeframe = '30d' } = req.query;
    
    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const performance = await mlProcessor.getModelPerformance({
      model,
      timeframe
    });
    
    res.json({
      success: true,
      performance,
      model,
      timeframe
    });
  } catch (error) {
    req.logger.error('Performance metrics error:', error);
    res.status(500).json({ error: 'Failed to get model performance metrics' });
  }
});

// Train ML models
router.post('/train', async (req, res) => {
  try {
    const { model = 'incidentPrediction', trainingData = null, hyperparameters = {} } = req.body;
    
    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const trainingResults = await mlProcessor.trainModel({
      model,
      trainingData,
      hyperparameters
    });
    
    res.json({
      success: true,
      trainingResults,
      model,
      message: 'Model training completed successfully'
    });
  } catch (error) {
    req.logger.error('Model training error:', error);
    res.status(500).json({ error: 'Failed to train model' });
  }
});

// Update ML model with new data
router.post('/update', async (req, res) => {
  try {
    const { model = 'incidentPrediction', newData, retrain = false } = req.body;
    
    if (!newData) {
      return res.status(400).json({ error: 'New data is required' });
    }

    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const updateResults = await mlProcessor.updateModel({
      model,
      newData,
      retrain
    });
    
    res.json({
      success: true,
      updateResults,
      model,
      retrain,
      message: 'Model updated successfully'
    });
  } catch (error) {
    req.logger.error('Model update error:', error);
    res.status(500).json({ error: 'Failed to update model' });
  }
});

// Get model configuration
router.get('/config', async (req, res) => {
  try {
    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const config = await mlProcessor.getModelConfiguration();
    
    res.json({
      success: true,
      config
    });
  } catch (error) {
    req.logger.error('Get config error:', error);
    res.status(500).json({ error: 'Failed to get model configuration' });
  }
});

// Update model configuration
router.put('/config', async (req, res) => {
  try {
    const { model = 'incidentPrediction', configuration } = req.body;
    
    if (!configuration) {
      return res.status(400).json({ error: 'Configuration is required' });
    }

    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const updateResults = await mlProcessor.updateModelConfiguration({
      model,
      configuration
    });
    
    res.json({
      success: true,
      updateResults,
      model,
      message: 'Model configuration updated successfully'
    });
  } catch (error) {
    req.logger.error('Update config error:', error);
    res.status(500).json({ error: 'Failed to update model configuration' });
  }
});

// Get prediction history
router.get('/history', async (req, res) => {
  try {
    const { model = 'all', timeframe = '7d', location = null } = req.query;
    
    const mlProcessor = new MLProcessor(req.pool, req.redisClient, req.logger);
    const history = await mlProcessor.getPredictionHistory({
      model,
      timeframe,
      location: location ? JSON.parse(location) : null
    });
    
    res.json({
      success: true,
      history,
      model,
      timeframe
    });
  } catch (error) {
    req.logger.error('Get history error:', error);
    res.status(500).json({ error: 'Failed to get prediction history' });
  }
});

module.exports = router;