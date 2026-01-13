class AssignmentEngine {
  constructor(pool, redisClient) {
    this.pool = pool;
    this.redisClient = redisClient;
    this.priorityWeights = {
      severity: 0.4,
      urgency: 0.3,
      impact: 0.2,
      proximity: 0.1
    };
  }

  async createAssignment(assignmentData) {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');

      // Check if incident exists and is not already assigned
      const incidentCheck = await client.query(`
        SELECT id, status, severity, latitude, longitude, incident_type
        FROM incidents 
        WHERE id = $1 AND status IN ('active', 'verified')
        FOR UPDATE
      `, [assignmentData.incidentId]);

      if (incidentCheck.rows.length === 0) {
        throw new Error('Incident not found or not available for assignment');
      }

      const incident = incidentCheck.rows[0];

      // Check if responder is available
      const responderCheck = await client.query(`
        SELECT id, name, phone, role, status, latitude, longitude, skills, availability
        FROM responders 
        WHERE id = $1 AND status = 'active' AND availability = 'available'
        FOR UPDATE
      `, [assignmentData.responderId]);

      if (responderCheck.rows.length === 0) {
        throw new Error('Responder not found or not available');
      }

      const responder = responderCheck.rows[0];

      // Calculate distance and estimated time if not provided
      let distance = assignmentData.distance;
      let estimatedTime = assignmentData.estimatedTime;

      if (!distance) {
        distance = this.calculateDistance(
          incident.latitude, incident.longitude,
          responder.latitude, responder.longitude
        );
      }

      if (!estimatedTime) {
        estimatedTime = this.estimateTravelTime(distance, 'car');
      }

      // Calculate priority score
      const priorityScore = await this.calculatePriorityScore(incident, responder, distance);

      // Create assignment
      const assignmentResult = await client.query(`
        INSERT INTO assignments (
          incident_id, responder_id, priority, estimated_time, distance, 
          skills_match, assigned_by, status, priority_score, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
        RETURNING *
      `, [
        assignmentData.incidentId,
        assignmentData.responderId,
        assignmentData.priority || 'medium',
        estimatedTime,
        distance,
        assignmentData.skillsMatch || 0.5,
        assignmentData.assignedBy,
        'assigned',
        priorityScore
      ]);

      const assignment = assignmentResult.rows[0];

      // Update incident status
      await client.query(`
        UPDATE incidents 
        SET status = 'assigned', assigned_to = $1, updated_at = NOW()
        WHERE id = $2
      `, [assignmentData.responderId, assignmentData.incidentId]);

      // Update responder availability
      await client.query(`
        UPDATE responders 
        SET availability = 'busy', current_assignment = $1, updated_at = NOW()
        WHERE id = $2
      `, [assignment.id, assignmentData.responderId]);

      await client.query('COMMIT');

      // Cache assignment for fast retrieval
      await this.cacheAssignment(assignment);

      // Publish assignment event
      await this.publishAssignmentEvent('assignment_created', assignment);

      return assignment;

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getAssignmentById(assignmentId) {
    // Check cache first
    const cached = await this.redisClient.get(`assignment:${assignmentId}`);
    if (cached) {
      return JSON.parse(cached);
    }

    const result = await this.pool.query(`
      SELECT a.*, 
             i.incident_type, i.description as incident_description, i.severity as incident_severity,
             i.latitude as incident_latitude, i.longitude as incident_longitude,
             r.name as responder_name, r.phone as responder_phone, r.role as responder_role,
             r.latitude as responder_latitude, i.longitude as responder_longitude
      FROM assignments a
      JOIN incidents i ON a.incident_id = i.id
      JOIN responders r ON a.responder_id = r.id
      WHERE a.id = $1
    `, [assignmentId]);

    if (result.rows.length === 0) {
      return null;
    }

    const assignment = result.rows[0];
    
    // Cache for 5 minutes
    await this.redisClient.setex(`assignment:${assignmentId}`, 300, JSON.stringify(assignment));
    
    return assignment;
  }

  async updateAssignmentStatus(assignmentId, status, updatedBy, notes = null) {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');

      // Get current assignment
      const assignmentResult = await client.query(`
        SELECT * FROM assignments WHERE id = $1 FOR UPDATE
      `, [assignmentId]);

      if (assignmentResult.rows.length === 0) {
        throw new Error('Assignment not found');
      }

      const assignment = assignmentResult.rows[0];

      // Update assignment status
      const updateResult = await client.query(`
        UPDATE assignments 
        SET status = $1, updated_by = $2, notes = COALESCE($3, notes), updated_at = NOW()
        WHERE id = $4
        RETURNING *
      `, [status, updatedBy, notes, assignmentId]);

      const updatedAssignment = updateResult.rows[0];

      // Handle status-specific logic
      if (status === 'resolved') {
        // Update incident status
        await client.query(`
          UPDATE incidents 
          SET status = 'resolved', resolved_at = NOW(), updated_at = NOW()
          WHERE id = $1
        `, [assignment.incident_id]);

        // Update responder availability
        await client.query(`
          UPDATE responders 
          SET availability = 'available', current_assignment = NULL, updated_at = NOW()
          WHERE id = $1
        `, [assignment.responder_id]);

      } else if (status === 'en_route' || status === 'on_scene') {
        // Update incident status
        const incidentStatus = status === 'en_route' ? 'responder_en_route' : 'responder_on_scene';
        await client.query(`
          UPDATE incidents 
          SET status = $1, updated_at = NOW()
          WHERE id = $2
        `, [incidentStatus, assignment.incident_id]);
      }

      await client.query('COMMIT');

      // Update cache
      await this.cacheAssignment(updatedAssignment);

      // Publish status update event
      await this.publishAssignmentEvent('assignment_status_updated', {
        assignment: updatedAssignment,
        previousStatus: assignment.status,
        updatedBy,
        notes
      });

      return updatedAssignment;

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getActiveAssignments(filters = {}) {
    const { responderId, incidentId, status, limit = 50, offset = 0 } = filters;
    
    let query = `
      SELECT a.*, 
             i.incident_type, i.description as incident_description, i.severity as incident_severity,
             i.latitude as incident_latitude, i.longitude as incident_longitude,
             r.name as responder_name, r.phone as responder_phone, r.role as responder_role
      FROM assignments a
      JOIN incidents i ON a.incident_id = i.id
      JOIN responders r ON a.responder_id = r.id
      WHERE a.status IN ('assigned', 'acknowledged', 'en_route', 'on_scene')
    `;
    
    const params = [];
    let paramIndex = 1;

    if (responderId) {
      query += ` AND a.responder_id = $${paramIndex}`;
      params.push(responderId);
      paramIndex++;
    }

    if (incidentId) {
      query += ` AND a.incident_id = $${paramIndex}`;
      params.push(incidentId);
      paramIndex++;
    }

    if (status) {
      query += ` AND a.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    query += ` ORDER BY a.created_at DESC`;

    // Get total count
    const countQuery = query.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) FROM');
    const countResult = await this.pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get paginated results
    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await this.pool.query(query, params);

    return {
      data: result.rows,
      total,
      limit,
      offset
    };
  }

  async getAssignmentsByResponder(responderId, filters = {}) {
    const { status, limit = 20, offset = 0 } = filters;
    
    let query = `
      SELECT a.*, 
             i.incident_type, i.description as incident_description, i.severity as incident_severity,
             i.latitude as incident_latitude, i.longitude as incident_longitude
      FROM assignments a
      JOIN incidents i ON a.incident_id = i.id
      WHERE a.responder_id = $1
    `;
    
    const params = [responderId];
    let paramIndex = 2;

    if (status) {
      query += ` AND a.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    query += ` ORDER BY a.created_at DESC`;

    // Get total count
    const countQuery = query.replace(/SELECT[\s\S]*?FROM/, 'SELECT COUNT(*) FROM');
    const countResult = await this.pool.query(countQuery, params);
    const total = parseInt(countResult.rows[0].count);

    // Get paginated results
    query += ` LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    params.push(limit, offset);

    const result = await this.pool.query(query, params);

    return {
      data: result.rows,
      total,
      limit,
      offset
    };
  }

  async reassignToResponder(assignmentId, newResponderId, updatedBy, reason = null) {
    const client = await this.pool.connect();
    
    try {
      await client.query('BEGIN');

      // Get current assignment
      const assignmentResult = await client.query(`
        SELECT * FROM assignments WHERE id = $1 FOR UPDATE
      `, [assignmentId]);

      if (assignmentResult.rows.length === 0) {
        throw new Error('Assignment not found');
      }

      const assignment = assignmentResult.rows[0];

      // Check if new responder is available
      const responderCheck = await client.query(`
        SELECT id, availability FROM responders WHERE id = $1 AND status = 'active' AND availability = 'available'
        FOR UPDATE
      `, [newResponderId]);

      if (responderCheck.rows.length === 0) {
        throw new Error('New responder not available');
      }

      // Update old responder availability
      await client.query(`
        UPDATE responders SET availability = 'available', current_assignment = NULL, updated_at = NOW()
        WHERE id = $1
      `, [assignment.responder_id]);

      // Update assignment with new responder
      const updateResult = await client.query(`
        UPDATE assignments 
        SET responder_id = $1, status = 'reassigned', updated_by = $2, notes = COALESCE($3, notes), updated_at = NOW()
        WHERE id = $4
        RETURNING *
      `, [newResponderId, updatedBy, reason, assignmentId]);

      const updatedAssignment = updateResult.rows[0];

      // Update new responder availability
      await client.query(`
        UPDATE responders SET availability = 'busy', current_assignment = $1, updated_at = NOW()
        WHERE id = $2
      `, [assignmentId, newResponderId]);

      await client.query('COMMIT');

      // Update cache
      await this.cacheAssignment(updatedAssignment);

      // Publish reassignment event
      await this.publishAssignmentEvent('assignment_reassigned', {
        assignment: updatedAssignment,
        oldResponderId: assignment.responder_id,
        newResponderId,
        reason,
        updatedBy
      });

      return updatedAssignment;

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async bulkCreateAssignments(assignments, assignedBy) {
    const client = await this.pool.connect();
    const results = { successful: 0, failed: 0, errors: [] };
    
    try {
      await client.query('BEGIN');

      for (const assignment of assignments) {
        try {
          await this.createAssignment({
            ...assignment,
            assignedBy
          });
          results.successful++;
        } catch (error) {
          results.failed++;
          results.errors.push({
            incidentId: assignment.incidentId,
            responderId: assignment.responderId,
            error: error.message
          });
        }
      }

      await client.query('COMMIT');
      return results;

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getAssignmentAnalytics(filters = {}) {
    const { timeframe = '24h', zone, responderType } = filters;
    
    const timeWindow = this.getTimeWindow(timeframe);
    
    let query = `
      SELECT 
        COUNT(*) as total_assignments,
        COUNT(CASE WHEN status = 'resolved' THEN 1 END) as resolved_assignments,
        COUNT(CASE WHEN status IN ('assigned', 'acknowledged', 'en_route', 'on_scene') THEN 1 END) as active_assignments,
        AVG(CASE WHEN status = 'resolved' THEN EXTRACT(EPOCH FROM (resolved_at - created_at)) END) as avg_resolution_time,
        AVG(priority_score) as avg_priority_score,
        COUNT(CASE WHEN priority_score >= 0.8 THEN 1 END) as high_priority_assignments
      FROM assignments a
      JOIN incidents i ON a.incident_id = i.id
      WHERE a.created_at >= $1
    `;
    
    const params = [timeWindow];
    let paramIndex = 2;

    if (zone) {
      query += ` AND i.zone = $${paramIndex}`;
      params.push(zone);
      paramIndex++;
    }

    if (responderType) {
      query += ` AND a.responder_id IN (SELECT id FROM responders WHERE role = $${paramIndex})`;
      params.push(responderType);
    }

    const result = await this.pool.query(query, params);
    return result.rows[0];
  }

  async calculatePriorityScore(incident, responder, distance) {
    // Severity score (0-1)
    const severityScores = { low: 0.2, medium: 0.5, high: 0.8, critical: 1.0 };
    const severityScore = severityScores[incident.severity] || 0.5;

    // Urgency score based on incident type and time
    const urgencyScore = await this.calculateUrgencyScore(incident);

    // Impact score based on incident type and location
    const impactScore = await this.calculateImpactScore(incident);

    // Proximity score (inverse of distance, normalized)
    const proximityScore = Math.max(0, 1 - (distance / 50000)); // 50km max

    // Calculate weighted priority score
    const priorityScore = (
      this.priorityWeights.severity * severityScore +
      this.priorityWeights.urgency * urgencyScore +
      this.priorityWeights.impact * impactScore +
      this.priorityWeights.proximity * proximityScore
    );

    return Math.min(1.0, Math.max(0.0, priorityScore));
  }

  async calculateUrgencyScore(incident) {
    // Time-based urgency (higher for incidents that have been waiting longer)
    const timeWaiting = (Date.now() - new Date(incident.created_at).getTime()) / (1000 * 60); // minutes
    const timeUrgency = Math.min(1.0, timeWaiting / 60); // Max urgency after 1 hour

    // Type-based urgency
    const typeUrgency = {
      'medical': 1.0,
      'fire': 0.9,
      'flood': 0.8,
      'earthquake': 1.0,
      'cyclone': 0.9,
      'landslide': 0.8,
      'other': 0.5
    };

    return Math.max(timeUrgency, typeUrgency[incident.incident_type] || 0.5);
  }

  async calculateImpactScore(incident) {
    // Population density impact (would need population data)
    // For now, use a default based on incident type
    const typeImpact = {
      'flood': 0.8,
      'earthquake': 1.0,
      'fire': 0.7,
      'cyclone': 0.9,
      'landslide': 0.6,
      'medical': 0.5,
      'other': 0.3
    };

    return typeImpact[incident.incident_type] || 0.3;
  }

  calculateDistance(lat1, lon1, lat2, lon2) {
    // Haversine formula for distance calculation
    const R = 6371; // Earth's radius in km
    const dLat = this.toRadians(lat2 - lat1);
    const dLon = this.toRadians(lon2 - lon1);
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c * 1000; // Convert to meters
  }

  toRadians(degrees) {
    return degrees * (Math.PI / 180);
  }

  estimateTravelTime(distance, vehicleType = 'car') {
    // Simple estimation based on distance and vehicle type
    const speeds = {
      'car': 40, // km/h average in urban areas
      'motorcycle': 50,
      'ambulance': 60,
      'fire_truck': 35,
      'foot': 5
    };

    const speed = speeds[vehicleType] || 40;
    const timeHours = (distance / 1000) / speed;
    return timeHours * 3600; // Convert to seconds
  }

  async cacheAssignment(assignment) {
    const key = `assignment:${assignment.id}`;
    await this.redisClient.setex(key, 300, JSON.stringify(assignment)); // 5 minutes
  }

  async publishAssignmentEvent(eventType, data) {
    // This would publish to RabbitMQ or similar message broker
    // For now, just log the event
    console.log(`Assignment Event: ${eventType}`, JSON.stringify(data));
  }

  getTimeWindow(timeframe) {
    const now = new Date();
    const windows = {
      '1h': 1,
      '6h': 6,
      '12h': 12,
      '24h': 24,
      '7d': 24 * 7,
      '30d': 24 * 30
    };

    const hours = windows[timeframe] || 24;
    return new Date(now.getTime() - (hours * 60 * 60 * 1000));
  }
}

module.exports = { AssignmentEngine };