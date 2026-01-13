const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const morgan = require('morgan');
const multer = require('multer');
const { Pool } = require('pg');
const redis = require('redis');
const amqp = require('amqplib');
const { body, validationResult } = require('express-validator');
const sharp = require('sharp');
const exifr = require('exifr');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs').promises;

const app = express();
const PORT = process.env.PORT || 3000;

// Database connection
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'disaster_coordination',
  user: process.env.DB_USER || 'dcp_user',
  password: process.env.DB_PASSWORD || 'secure_password_123',
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// Redis connection
const redisClient = redis.createClient({
  host: process.env.REDIS_HOST || 'localhost',
  port: process.env.REDIS_PORT || 6379,
  password: process.env.REDIS_PASSWORD,
});

redisClient.on('error', (err) => console.log('Redis Client Error', err));
redisClient.connect();

// RabbitMQ connection
let rabbitChannel;
const connectRabbitMQ = async () => {
  try {
    const connection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://localhost');
    rabbitChannel = await connection.createChannel();
    await rabbitChannel.assertQueue('report_processing', { durable: true });
    await rabbitChannel.assertQueue('verification_queue', { durable: true });
    console.log('Connected to RabbitMQ');
  } catch (error) {
    console.error('RabbitMQ connection error:', error);
  }
};

connectRabbitMQ();

// Middleware
app.use(helmet());
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan('combined'));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use('/api/', limiter);

// File upload configuration
const storage = multer.memoryStorage();
const upload = multer({ 
  storage: storage,
  limits: { 
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 5 // Maximum 5 files per upload
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'), false);
    }
  }
});

// Incident types and severity levels
const INCIDENT_TYPES = [
  'flood', 'earthquake', 'fire', 'cyclone', 'landslide', 'drought', 'tsunami',
  'building_collapse', 'industrial_accident', 'chemical_spill', 'gas_leak',
  'terrorist_attack', 'civil_unrest', 'epidemic', 'heatwave', 'cold_wave',
  'lightning', 'avalanche', 'forest_fire', 'road_accident', 'train_accident',
  'aircraft_accident', 'maritime_accident', 'power_outage', 'water_shortage'
];

const SEVERITY_LEVELS = ['low', 'medium', 'high', 'critical'];

// Authentication middleware (simplified - in production, verify JWT)
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  // For demo purposes, decode basic user info from token
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString());
    req.user = { userId: payload.userId, role: payload.role };
    next();
  } catch (error) {
    return res.status(403).json({ error: 'Invalid token' });
  }
};

// Image processing utilities
const processImage = async (imageBuffer) => {
  try {
    // Extract EXIF data
    const exifData = await exifr.parse(imageBuffer);
    
    // Compress and resize image
    const processedBuffer = await sharp(imageBuffer)
      .resize(1920, 1080, { fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 85, progressive: true })
      .toBuffer();

    // Generate thumbnail
    const thumbnailBuffer = await sharp(imageBuffer)
      .resize(400, 300, { fit: 'cover' })
      .jpeg({ quality: 80 })
      .toBuffer();

    return {
      processedImage: processedBuffer,
      thumbnail: thumbnailBuffer,
      exifData: exifData,
      originalSize: imageBuffer.length,
      processedSize: processedBuffer.length,
      compressionRatio: ((imageBuffer.length - processedBuffer.length) / imageBuffer.length * 100).toFixed(2)
    };
  } catch (error) {
    console.error('Image processing error:', error);
    throw error;
  }
};

// GPS coordinate validation
const validateCoordinates = (latitude, longitude) => {
  const lat = parseFloat(latitude);
  const lng = parseFloat(longitude);
  
  if (isNaN(lat) || isNaN(lng)) {
    return false;
  }
  
  return lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
};

// Calculate distance between two points (Haversine formula)
const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLon = (lon2 - lon1) * Math.PI / 180;
  const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
    Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
    Math.sin(dLon/2) * Math.sin(dLon/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
  return R * c;
};

// Check for duplicate reports
const checkDuplicateReport = async (latitude, longitude, incidentType, timeWindow = 3600000) => {
  try {
    const timeThreshold = new Date(Date.now() - timeWindow);
    
    const result = await pool.query(`
      SELECT id, title, description, location, created_at,
             ST_Distance(location, ST_GeogFromText('POINT($1 $2)')) / 1000 as distance_km
      FROM reports 
      WHERE incident_type = $3 
        AND created_at > $4 
        AND verification_status != 'rejected'
        AND ST_DWithin(location, ST_GeogFromText('POINT($1 $2)'), 1000) -- Within 1km
      ORDER BY distance_km, created_at DESC
      LIMIT 5
    `, [longitude, latitude, incidentType, timeThreshold]);

    return result.rows;
  } catch (error) {
    console.error('Duplicate check error:', error);
    return [];
  }
};

// AI-based severity assessment (simplified)
const assessSeverity = (description, incidentType, images = []) => {
  // This is a simplified version - in production, use actual ML models
  let severityScore = 0;
  
  // Keyword-based scoring
  const criticalKeywords = ['dead', 'death', 'trapped', 'collapsed', 'fire', 'explosion', 'severe'];
  const highKeywords = ['injured', 'flooded', 'destroyed', 'emergency', 'urgent'];
  const mediumKeywords = ['damaged', 'affected', 'evacuation', 'warning'];
  
  const descriptionLower = description.toLowerCase();
  
  criticalKeywords.forEach(keyword => {
    if (descriptionLower.includes(keyword)) severityScore += 3;
  });
  
  highKeywords.forEach(keyword => {
    if (descriptionLower.includes(keyword)) severityScore += 2;
  });
  
  mediumKeywords.forEach(keyword => {
    if (descriptionLower.includes(keyword)) severityScore += 1;
  });
  
  // Incident type scoring
  const incidentTypeScores = {
    'earthquake': 3, 'terrorist_attack': 3, 'chemical_spill': 3, 'gas_leak': 3,
    'fire': 2, 'building_collapse': 2, 'landslide': 2, 'cyclone': 2, 'tsunami': 2,
    'flood': 1, 'industrial_accident': 1, 'civil_unrest': 1
  };
  
  severityScore += incidentTypeScores[incidentType] || 0;
  
  // Image count bonus
  severityScore += Math.min(images.length, 2);
  
  // Determine severity level
  if (severityScore >= 6) return 'critical';
  if (severityScore >= 4) return 'high';
  if (severityScore >= 2) return 'medium';
  return 'low';
};

// Routes

// Health check
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'report-service'
  });
});

// Submit a new report
app.post('/api/reports', authenticateToken, upload.array('images', 5), [
  body('title').isLength({ min: 5, max: 200 }).withMessage('Title must be 5-200 characters'),
  body('description').isLength({ min: 10, max: 2000 }).withMessage('Description must be 10-2000 characters'),
  body('incidentType').isIn(INCIDENT_TYPES).withMessage('Invalid incident type'),
  body('severity').optional().isIn(SEVERITY_LEVELS).withMessage('Invalid severity level'),
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  body('locationDescription').optional().isLength({ max: 500 }).withMessage('Location description too long')
], async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const {
      title,
      description,
      incidentType,
      severity,
      latitude,
      longitude,
      locationDescription,
      metadata
    } = req.body;

    const reportId = `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const reporterId = req.user.userId;

    // Process images
    let processedImages = [];
    let exifData = null;
    
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        try {
          const processed = await processImage(file.buffer);
          const imageUrl = `/uploads/reports/${reportId}/${Date.now()}_${file.originalname}`;
          const thumbnailUrl = `/uploads/reports/${reportId}/thumb_${Date.now()}_${file.originalname}`;
          
          processedImages.push({
            url: imageUrl,
            thumbnail: thumbnailUrl,
            originalSize: processed.originalSize,
            processedSize: processed.processedSize,
            compressionRatio: processed.compressionRatio
          });

          // Store EXIF data from first image with GPS info
          if (!exifData && processed.exifData && processed.exifData.latitude && processed.exifData.longitude) {
            exifData = processed.exifData;
          }
        } catch (error) {
          console.error('Image processing error:', error);
        }
      }
    }

    // Use GPS from EXIF if available and more accurate
    let finalLatitude = parseFloat(latitude);
    let finalLongitude = parseFloat(longitude);
    
    if (exifData && exifData.latitude && exifData.longitude) {
      const exifAccuracy = 50; // Assume 50m accuracy for EXIF GPS
      const providedAccuracy = 100; // Assume 100m accuracy for manual input
      
      if (exifAccuracy < providedAccuracy) {
        finalLatitude = exifData.latitude;
        finalLongitude = exifData.longitude;
      }
    }

    // Check for duplicate reports
    const duplicates = await checkDuplicateReport(finalLatitude, finalLongitude, incidentType);
    let isDuplicate = false;
    let duplicateOf = null;
    
    if (duplicates.length > 0) {
      const nearestDuplicate = duplicates[0];
      if (nearestDuplicate.distance_km < 0.5) { // Within 500m
        isDuplicate = true;
        duplicateOf = nearestDuplicate.id;
      }
    }

    // AI severity assessment
    const aiSeverity = assessSeverity(description, incidentType, processedImages);
    const finalSeverity = severity || aiSeverity;

    // Calculate reliability score based on user reputation and report quality
    const userResult = await pool.query('SELECT reputation_score FROM users WHERE id = $1', [reporterId]);
    const userReputation = userResult.rows[0]?.reputation_score || 50;
    
    let reliabilityScore = userReputation;
    
    // Bonus for images
    reliabilityScore += Math.min(processedImages.length * 5, 20);
    
    // Bonus for detailed description
    if (description.length > 100) reliabilityScore += 10;
    if (description.length > 200) reliabilityScore += 10;
    
    // Penalty for duplicates
    if (isDuplicate) reliabilityScore -= 30;
    
    reliabilityScore = Math.min(100, Math.max(0, reliabilityScore));

    // Insert report
    const result = await pool.query(`
      INSERT INTO reports (
        id, reporter_id, title, description, incident_type, severity, 
        location, location_description, images, verification_status, 
        verification_score, reliability_score, is_duplicate, duplicate_of, metadata
      ) VALUES ($1, $2, $3, $4, $5, $6, ST_GeogFromText('POINT($7 $8)'), $9, $10, $11, $12, $13, $14, $15, $16)
      RETURNING *
    `, [
      reportId,
      reporterId,
      title,
      description,
      incidentType,
      finalSeverity,
      finalLongitude,
      finalLatitude,
      locationDescription,
      JSON.stringify(processedImages),
      'pending',
      null, // verification_score
      reliabilityScore,
      isDuplicate,
      duplicateOf,
      metadata ? JSON.stringify(metadata) : null
    ]);

    const report = result.rows[0];

    // Queue for processing
    if (rabbitChannel) {
      const processingMessage = {
        reportId: reportId,
        type: 'new_report',
        data: {
          latitude: finalLatitude,
          longitude: finalLongitude,
          incidentType: incidentType,
          severity: finalSeverity,
          reliabilityScore: reliabilityScore,
          hasImages: processedImages.length > 0
        },
        timestamp: new Date().toISOString()
      };
      
      rabbitChannel.sendToQueue('report_processing', Buffer.from(JSON.stringify(processingMessage)), {
        persistent: true
      });

      // Queue for verification if not duplicate
      if (!isDuplicate && reliabilityScore > 30) {
        const verificationMessage = {
          reportId: reportId,
          type: 'verification_request',
          priority: finalSeverity === 'critical' ? 'high' : 'normal',
          timestamp: new Date().toISOString()
        };
        
        rabbitChannel.sendToQueue('verification_queue', Buffer.from(JSON.stringify(verificationMessage)), {
          persistent: true
        });
      }
    }

    // Update user report count and reputation
    await pool.query(`
      UPDATE users 
      SET reputation_score = LEAST(1000, reputation_score + 5),
          updated_at = NOW()
      WHERE id = $1
    `, [reporterId]);

    res.status(201).json({
      message: 'Report submitted successfully',
      report: {
        id: report.id,
        title: report.title,
        incidentType: report.incident_type,
        severity: report.severity,
        location: {
          latitude: finalLatitude,
          longitude: finalLongitude
        },
        reliabilityScore: report.reliability_score,
        verificationStatus: report.verification_status,
        isDuplicate: report.is_duplicate,
        duplicateOf: report.duplicate_of,
        images: processedImages.length,
        exifData: exifData ? {
          latitude: exifData.latitude,
          longitude: exifData.longitude,
          timestamp: exifData.DateTimeOriginal,
          device: exifData.Make && exifData.Model ? `${exifData.Make} ${exifData.Model}` : null
        } : null
      }
    });

  } catch (error) {
    console.error('Report submission error:', error);
    res.status(500).json({ error: 'Failed to submit report' });
  }
});

// Get reports with filtering
app.get('/api/reports', authenticateToken, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      incidentType,
      severity,
      verificationStatus,
      latitude,
      longitude,
      radius = 10, // km
      startDate,
      endDate,
      sortBy = 'created_at',
      sortOrder = 'desc'
    } = req.query;

    const offset = (page - 1) * limit;
    let whereConditions = ['1=1'];
    let params = [];
    let paramIndex = 1;

    // Add filters
    if (incidentType) {
      whereConditions.push(`incident_type = $${paramIndex++}`);
      params.push(incidentType);
    }

    if (severity) {
      whereConditions.push(`severity = $${paramIndex++}`);
      params.push(severity);
    }

    if (verificationStatus) {
      whereConditions.push(`verification_status = $${paramIndex++}`);
      params.push(verificationStatus);
    }

    if (latitude && longitude) {
      whereConditions.push(`ST_DWithin(location, ST_GeogFromText('POINT($${paramIndex} $${paramIndex + 1})'), $${paramIndex + 2})`);
      params.push(longitude, latitude, radius * 1000); // Convert km to meters
      paramIndex += 3;
    }

    if (startDate) {
      whereConditions.push(`created_at >= $${paramIndex++}`);
      params.push(new Date(startDate));
    }

    if (endDate) {
      whereConditions.push(`created_at <= $${paramIndex++}`);
      params.push(new Date(endDate));
    }

    // Validate sort column
    const allowedSortColumns = ['created_at', 'updated_at', 'severity', 'reliability_score', 'verification_status'];
    const sortColumn = allowedSortColumns.includes(sortBy) ? sortBy : 'created_at';
    const sortDirection = sortOrder.toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const query = `
      SELECT r.*, u.name as reporter_name, u.phone as reporter_phone, u.reputation_score as reporter_reputation,
             ST_Y(r.location::geometry) as latitude, ST_X(r.location::geometry) as longitude
      FROM reports r
      JOIN users u ON r.reporter_id = u.id
      WHERE ${whereConditions.join(' AND ')}
      ORDER BY ${sortColumn} ${sortDirection}
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await pool.query(query, params);
    
    // Get total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM reports r
      WHERE ${whereConditions.join(' AND ')}
    `;
    const countResult = await pool.query(countQuery, params.slice(0, paramIndex - 2));
    const total = parseInt(countResult.rows[0].total);

    res.json({
      reports: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Reports fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch reports' });
  }
});

// Get single report
app.get('/api/reports/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT r.*, u.name as reporter_name, u.phone as reporter_phone, u.reputation_score as reporter_reputation,
             ST_Y(r.location::geometry) as latitude, ST_X(r.location::geometry) as longitude
      FROM reports r
      JOIN users u ON r.reporter_id = u.id
      WHERE r.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Report not found' });
    }

    res.json({ report: result.rows[0] });
  } catch (error) {
    console.error('Report fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch report' });
  }
});

// Update report
app.put('/api/reports/:id', authenticateToken, async (req, res) => {
  try {
    const { id } = req.params;
    const { title, description, severity, locationDescription } = req.body;

    // Check if user owns the report or is admin
    const reportResult = await pool.query('SELECT reporter_id FROM reports WHERE id = $1', [id]);
    if (reportResult.rows.length === 0) {
      return res.status(404).json({ error: 'Report not found' });
    }

    if (reportResult.rows[0].reporter_id !== req.user.userId && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Not authorized to update this report' });
    }

    const result = await pool.query(`
      UPDATE reports 
      SET title = $1, description = $2, severity = $3, location_description = $4, updated_at = NOW()
      WHERE id = $5
      RETURNING *
    `, [title, description, severity, locationDescription, id]);

    res.json({
      message: 'Report updated successfully',
      report: result.rows[0]
    });
  } catch (error) {
    console.error('Report update error:', error);
    res.status(500).json({ error: 'Failed to update report' });
  }
});

// Get incidents (grouped reports)
app.get('/api/incidents', authenticateToken, async (req, res) => {
  try {
    const {
      page = 1,
      limit = 20,
      incidentType,
      severity,
      status,
      latitude,
      longitude,
      radius = 50 // km
    } = req.query;

    const offset = (page - 1) * limit;
    let whereConditions = ['1=1'];
    let params = [];
    let paramIndex = 1;

    if (incidentType) {
      whereConditions.push(`incident_type = $${paramIndex++}`);
      params.push(incidentType);
    }

    if (severity) {
      whereConditions.push(`severity = $${paramIndex++}`);
      params.push(severity);
    }

    if (status) {
      whereConditions.push(`status = $${paramIndex++}`);
      params.push(status);
    }

    if (latitude && longitude) {
      whereConditions.push(`ST_DWithin(location, ST_GeogFromText('POINT($${paramIndex} $${paramIndex + 1})'), $${paramIndex + 2})`);
      params.push(longitude, latitude, radius * 1000);
      paramIndex += 3;
    }

    const query = `
      SELECT i.*, 
             ST_Y(i.location::geometry) as latitude, 
             ST_X(i.location::geometry) as longitude,
             COUNT(r.id) as report_count,
             AVG(r.reliability_score) as avg_reliability_score
      FROM incidents i
      LEFT JOIN reports r ON i.id = r.incident_id
      WHERE ${whereConditions.join(' AND ')}
      GROUP BY i.id
      ORDER BY i.created_at DESC
      LIMIT $${paramIndex++} OFFSET $${paramIndex++}
    `;

    params.push(limit, offset);

    const result = await pool.query(query, params);
    
    res.json({
      incidents: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: result.rows.length // Simplified - should get total count
      }
    });

  } catch (error) {
    console.error('Incidents fetch error:', error);
    res.status(500).json({ error: 'Failed to fetch incidents' });
  }
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  await pool.end();
  await redisClient.quit();
  if (rabbitChannel) {
    await rabbitChannel.close();
  }
  process.exit(0);
});

app.listen(PORT, () => {
  console.log(`Report service running on port ${PORT}`);
});

module.exports = app;