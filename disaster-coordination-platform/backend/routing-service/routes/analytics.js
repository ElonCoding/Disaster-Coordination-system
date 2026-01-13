const express = require('express');
const router = express.Router();
const { AnalyticsEngine } = require('../services/AnalyticsEngine');
const { authenticateToken } = require('../middleware/auth');

// Get performance metrics
router.get('/performance', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '24h', zone, responderType, incidentType } = req.query;
    
    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const metrics = await analyticsEngine.getPerformanceMetrics({
      timeframe,
      zone,
      responderType,
      incidentType
    });

    res.json({
      success: true,
      metrics,
      timeframe,
      filters: { zone, responderType, incidentType }
    });
  } catch (error) {
    console.error('Performance metrics error:', error);
    res.status(500).json({ error: 'Failed to get performance metrics' });
  }
});

// Get resource utilization statistics
router.get('/utilization', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '24h', zone, resourceType = 'all' } = req.query;
    
    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const utilization = await analyticsEngine.getResourceUtilization({
      timeframe,
      zone,
      resourceType
    });

    res.json({
      success: true,
      utilization,
      timeframe,
      resourceType
    });
  } catch (error) {
    console.error('Resource utilization error:', error);
    res.status(500).json({ error: 'Failed to get resource utilization' });
  }
});

// Get incident trend analysis
router.get('/trends', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '7d', zone, incidentType, granularity = 'hour' } = req.query;
    
    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const trends = await analyticsEngine.getIncidentTrends({
      timeframe,
      zone,
      incidentType,
      granularity
    });

    res.json({
      success: true,
      trends,
      timeframe,
      granularity,
      filters: { zone, incidentType }
    });
  } catch (error) {
    console.error('Trend analysis error:', error);
    res.status(500).json({ error: 'Failed to get trend analysis' });
  }
});

// Get ML-based predictions
router.get('/predictions', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '24h', zone, predictionType = 'incidents' } = req.query;
    
    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const predictions = await analyticsEngine.getPredictions({
      timeframe,
      zone,
      predictionType
    });

    res.json({
      success: true,
      predictions,
      confidence: predictions.confidence,
      timeframe,
      predictionType
    });
  } catch (error) {
    console.error('Predictions error:', error);
    res.status(500).json({ error: 'Failed to get predictions' });
  }
});

// Get assignment efficiency metrics
router.get('/efficiency', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '24h', zone, metric = 'all' } = req.query;
    
    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const efficiency = await analyticsEngine.getAssignmentEfficiency({
      timeframe,
      zone,
      metric
    });

    res.json({
      success: true,
      efficiency,
      timeframe,
      metric
    });
  } catch (error) {
    console.error('Efficiency metrics error:', error);
    res.status(500).json({ error: 'Failed to get efficiency metrics' });
  }
});

// Get geographic distribution analysis
router.get('/geographic', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '24h', zone, granularity = 'district' } = req.query;
    
    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const geographic = await analyticsEngine.getGeographicDistribution({
      timeframe,
      zone,
      granularity
    });

    res.json({
      success: true,
      geographic,
      timeframe,
      granularity
    });
  } catch (error) {
    console.error('Geographic analysis error:', error);
    res.status(500).json({ error: 'Failed to get geographic analysis' });
  }
});

// Get responder performance analysis
router.get('/responders', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '24h', zone, responderType, topN = 10 } = req.query;
    
    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const responderAnalytics = await analyticsEngine.getResponderAnalytics({
      timeframe,
      zone,
      responderType,
      topN: parseInt(topN)
    });

    res.json({
      success: true,
      responders: responderAnalytics,
      timeframe,
      topN: parseInt(topN)
    });
  } catch (error) {
    console.error('Responder analytics error:', error);
    res.status(500).json({ error: 'Failed to get responder analytics' });
  }
});

// Get routing optimization insights
router.get('/routing', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '24h', zone, optimizationType = 'all' } = req.query;
    
    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const routingAnalytics = await analyticsEngine.getRoutingAnalytics({
      timeframe,
      zone,
      optimizationType
    });

    res.json({
      success: true,
      routing: routingAnalytics,
      timeframe,
      optimizationType
    });
  } catch (error) {
    console.error('Routing analytics error:', error);
    res.status(500).json({ error: 'Failed to get routing analytics' });
  }
});

// Get custom report
router.post('/report', authenticateToken, async (req, res) => {
  try {
    const { reportType, parameters, format = 'json' } = req.body;
    
    if (!reportType) {
      return res.status(400).json({ error: 'Report type is required' });
    }

    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const report = await analyticsEngine.generateCustomReport({
      reportType,
      parameters,
      format
    });

    if (format === 'csv') {
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${reportType}_report_${Date.now()}.csv"`);
      res.send(report);
    } else {
      res.json({
        success: true,
        report,
        reportType,
        parameters
      });
    }
  } catch (error) {
    console.error('Custom report error:', error);
    res.status(500).json({ error: 'Failed to generate custom report' });
  }
});

// Get real-time dashboard data
router.get('/dashboard', authenticateToken, async (req, res) => {
  try {
    const { zone, refresh = false } = req.query;
    
    const analyticsEngine = new AnalyticsEngine(req.pool, req.redisClient);
    const dashboardData = await analyticsEngine.getDashboardData({
      zone,
      refresh: refresh === 'true'
    });

    res.json({
      success: true,
      dashboard: dashboardData,
      zone: zone || 'all',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Dashboard data error:', error);
    res.status(500).json({ error: 'Failed to get dashboard data' });
  }
});

module.exports = router;