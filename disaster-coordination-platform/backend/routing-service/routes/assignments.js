const express = require('express');
const router = express.Router();
const { AssignmentEngine } = require('../services/AssignmentEngine');
const { authenticateToken } = require('../middleware/auth');

// Create new assignment
router.post('/create', authenticateToken, async (req, res) => {
  try {
    const { incidentId, responderId, priority, estimatedTime, distance, skillsMatch } = req.body;
    
    if (!incidentId || !responderId) {
      return res.status(400).json({ error: 'Incident ID and Responder ID are required' });
    }

    const assignmentEngine = new AssignmentEngine(req.pool, req.redisClient);
    const assignment = await assignmentEngine.createAssignment({
      incidentId,
      responderId,
      priority: priority || 'medium',
      estimatedTime: estimatedTime || null,
      distance: distance || null,
      skillsMatch: skillsMatch || null,
      assignedBy: req.user.id,
      status: 'assigned'
    });

    res.status(201).json({
      success: true,
      assignment,
      message: 'Assignment created successfully'
    });
  } catch (error) {
    console.error('Create assignment error:', error);
    res.status(500).json({ error: 'Failed to create assignment' });
  }
});

// Get assignment by ID
router.get('/:id', authenticateToken, async (req, res) => {
  try {
    const assignmentEngine = new AssignmentEngine(req.pool, req.redisClient);
    const assignment = await assignmentEngine.getAssignmentById(req.params.id);
    
    if (!assignment) {
      return res.status(404).json({ error: 'Assignment not found' });
    }

    res.json({
      success: true,
      assignment
    });
  } catch (error) {
    console.error('Get assignment error:', error);
    res.status(500).json({ error: 'Failed to get assignment' });
  }
});

// Update assignment status
router.put('/:id/status', authenticateToken, async (req, res) => {
  try {
    const { status, notes } = req.body;
    const validStatuses = ['assigned', 'acknowledged', 'en_route', 'on_scene', 'resolved', 'cancelled'];
    
    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const assignmentEngine = new AssignmentEngine(req.pool, req.redisClient);
    const assignment = await assignmentEngine.updateAssignmentStatus(
      req.params.id,
      status,
      req.user.id,
      notes
    );

    if (!assignment) {
      return res.status(404).json({ error: 'Assignment not found' });
    }

    res.json({
      success: true,
      assignment,
      message: 'Assignment status updated successfully'
    });
  } catch (error) {
    console.error('Update assignment status error:', error);
    res.status(500).json({ error: 'Failed to update assignment status' });
  }
});

// Get active assignments
router.get('/active', authenticateToken, async (req, res) => {
  try {
    const { responderId, incidentId, status, limit = 50, offset = 0 } = req.query;
    
    const assignmentEngine = new AssignmentEngine(req.pool, req.redisClient);
    const assignments = await assignmentEngine.getActiveAssignments({
      responderId,
      incidentId,
      status,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });

    res.json({
      success: true,
      assignments: assignments.data,
      total: assignments.total,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (error) {
    console.error('Get active assignments error:', error);
    res.status(500).json({ error: 'Failed to get active assignments' });
  }
});

// Get assignments by responder
router.get('/responder/:responderId', authenticateToken, async (req, res) => {
  try {
    const { status, limit = 20, offset = 0 } = req.query;
    
    const assignmentEngine = new AssignmentEngine(req.pool, req.redisClient);
    const assignments = await assignmentEngine.getAssignmentsByResponder(
      req.params.responderId,
      {
        status,
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    );

    res.json({
      success: true,
      assignments: assignments.data,
      total: assignments.total,
      limit: parseInt(limit),
      offset: parseInt(offset)
    });
  } catch (error) {
    console.error('Get responder assignments error:', error);
    res.status(500).json({ error: 'Failed to get responder assignments' });
  }
});

// Reassign to different responder
router.post('/:id/reassign', authenticateToken, async (req, res) => {
  try {
    const { newResponderId, reason } = req.body;
    
    if (!newResponderId) {
      return res.status(400).json({ error: 'New responder ID is required' });
    }

    const assignmentEngine = new AssignmentEngine(req.pool, req.redisClient);
    const assignment = await assignmentEngine.reassignToResponder(
      req.params.id,
      newResponderId,
      req.user.id,
      reason
    );

    if (!assignment) {
      return res.status(404).json({ error: 'Assignment not found' });
    }

    res.json({
      success: true,
      assignment,
      message: 'Assignment reassigned successfully'
    });
  } catch (error) {
    console.error('Reassign error:', error);
    res.status(500).json({ error: 'Failed to reassign' });
  }
});

// Bulk assignment operations
router.post('/bulk/assign', authenticateToken, async (req, res) => {
  try {
    const { assignments } = req.body;
    
    if (!Array.isArray(assignments) || assignments.length === 0) {
      return res.status(400).json({ error: 'Assignments array is required' });
    }

    const assignmentEngine = new AssignmentEngine(req.pool, req.redisClient);
    const results = await assignmentEngine.bulkCreateAssignments(assignments, req.user.id);

    res.json({
      success: true,
      results,
      message: `Created ${results.successful} assignments, ${results.failed} failed`
    });
  } catch (error) {
    console.error('Bulk assignment error:', error);
    res.status(500).json({ error: 'Failed to create bulk assignments' });
  }
});

// Get assignment analytics
router.get('/analytics/summary', authenticateToken, async (req, res) => {
  try {
    const { timeframe = '24h', zone, responderType } = req.query;
    
    const assignmentEngine = new AssignmentEngine(req.pool, req.redisClient);
    const analytics = await assignmentEngine.getAssignmentAnalytics({
      timeframe,
      zone,
      responderType
    });

    res.json({
      success: true,
      analytics
    });
  } catch (error) {
    console.error('Assignment analytics error:', error);
    res.status(500).json({ error: 'Failed to get assignment analytics' });
  }
});

module.exports = router;