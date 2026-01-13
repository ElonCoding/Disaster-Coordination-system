const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const Redis = require('redis');
const amqp = require('amqplib');
const jwt = require('jsonwebtoken');
const winston = require('winston');
const tf = require('@tensorflow/tfjs-node');

const mapRoutes = require('./routes/maps');
const geospatialRoutes = require('./routes/geospatial');
const analyticsRoutes = require('./routes/analytics');
const { MapService } = require('./services/MapService');
const { GeospatialProcessor } = require('./services/GeospatialProcessor');
const { RealTimeUpdater } = require('./services/RealTimeUpdater');
const { MLProcessor } = require('./services/MLProcessor');

const app = express();
const PORT = process.env.PORT || 3005;

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/disaster_db',
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Redis connection
const redisClient = Redis.createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379'
});

// Logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'mapping-service' },
  transports: [
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
    new winston.transports.Console({
      format: winston.format.simple()
    })
  ]
});

// Security middleware
app.use(helmet());
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 2000, // limit each IP to 2000 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Authentication middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Access token required' });
  }

  jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key', (err, user) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    req.user = user;
    next();
  });
};

// Add services to request context
app.use((req, res, next) => {
  req.pool = pool;
  req.redisClient = redisClient;
  req.logger = logger;
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'mapping-service',
    version: '1.0.0'
  });
});

// Database health check
app.get('/health/database', async (req, res) => {
  try {
    const client = await pool.connect();
    await client.query('SELECT NOW()');
    client.release();
    res.json({ status: 'healthy', database: 'connected' });
  } catch (error) {
    logger.error('Database health check failed:', error);
    res.status(500).json({ status: 'unhealthy', database: 'disconnected', error: error.message });
  }
});

// Redis health check
app.get('/health/redis', async (req, res) => {
  try {
    await redisClient.ping();
    res.json({ status: 'healthy', redis: 'connected' });
  } catch (error) {
    logger.error('Redis health check failed:', error);
    res.status(500).json({ status: 'unhealthy', redis: 'disconnected', error: error.message });
  }
});

// Map tile service health check
app.get('/health/tiles', async (req, res) => {
  try {
    const mapService = new MapService(pool, redisClient, logger);
    const tileHealth = await mapService.checkTileServiceHealth();
    res.json({ status: 'healthy', tiles: tileHealth });
  } catch (error) {
    logger.error('Tile service health check failed:', error);
    res.status(500).json({ status: 'unhealthy', tiles: 'error', error: error.message });
  }
});

// Routes
app.use('/api/maps', authenticateToken, mapRoutes);
app.use('/api/geospatial', authenticateToken, geospatialRoutes);
app.use('/api/analytics', authenticateToken, analyticsRoutes);

// Global error handler
app.use((err, req, res, next) => {
  logger.error('Global error handler:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Initialize services and start server
async function initializeServices() {
  try {
    // Connect to Redis
    await redisClient.connect();
    logger.info('Connected to Redis');

    // Connect to RabbitMQ
    const rabbitConnection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://localhost');
    const rabbitChannel = await rabbitConnection.createChannel();
    
    // Setup queues for real-time updates
    await rabbitChannel.assertQueue('map_updates', { durable: true });
    await rabbitChannel.assertQueue('incident_locations', { durable: true });
    await rabbitChannel.assertQueue('geospatial_processing', { durable: true });
    await rabbitChannel.assertQueue('ml_predictions', { durable: true });
    
    logger.info('Connected to RabbitMQ');

    // Initialize services
    const mapService = new MapService(pool, redisClient, logger);
    const geospatialProcessor = new GeospatialProcessor(pool, redisClient, logger);
    const realTimeUpdater = new RealTimeUpdater(rabbitChannel, redisClient, logger);
    const mlProcessor = new MLProcessor(pool, redisClient, logger);

    // Add services to app context
    app.use((req, res, next) => {
      req.mapService = mapService;
      req.geospatialProcessor = geospatialProcessor;
      req.realTimeUpdater = realTimeUpdater;
      req.mlProcessor = mlProcessor;
      next();
    });

    // Start real-time services
    await realTimeUpdater.start();
    await mlProcessor.initializeModels();

    // Start server
    app.listen(PORT, () => {
      logger.info(`Mapping service running on port ${PORT}`);
      logger.info(`Health check: http://localhost:${PORT}/health`);
    });

  } catch (error) {
    logger.error('Failed to initialize services:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  
  try {
    await redisClient.disconnect();
    logger.info('Disconnected from Redis');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  
  try {
    await redisClient.disconnect();
    logger.info('Disconnected from Redis');
    process.exit(0);
  } catch (error) {
    logger.error('Error during shutdown:', error);
    process.exit(1);
  }
});

// Initialize and start
initializeServices();