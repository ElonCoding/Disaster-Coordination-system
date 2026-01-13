const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const Redis = require('redis');
const amqp = require('amqplib');
const jwt = require('jsonwebtoken');
const twilio = require('twilio');
const winston = require('winston');

const smsRoutes = require('./routes/sms');
const ussdRoutes = require('./routes/ussd');
const whatsappRoutes = require('./routes/whatsapp');
const voiceRoutes = require('./routes/voice');
const broadcastRoutes = require('./routes/broadcast');
const { MessageQueue } = require('./services/MessageQueue');
const { ResilienceManager } = require('./services/ResilienceManager');
const { LanguageProcessor } = require('./services/LanguageProcessor');

const app = express();
const PORT = process.env.PORT || 3004;

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/disaster_db',
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Redis connection
const redisClient = Redis.createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379'
});

// Twilio client
const twilioClient = twilio(
  process.env.TWILIO_ACCOUNT_SID,
  process.env.TWILIO_AUTH_TOKEN
);

// Logger
const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { service: 'communication-service' },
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
  max: 1000, // limit each IP to 1000 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parsing
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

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
});

// Add services to request context
app.use((req, res, next) => {
  req.pool = pool;
  req.redisClient = redisClient;
  req.twilioClient = twilioClient;
  req.logger = logger;
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'communication-service',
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

// Twilio health check
app.get('/health/twilio', async (req, res) => {
  try {
    const account = await twilioClient.api.accounts(process.env.TWILIO_ACCOUNT_SID).fetch();
    res.json({ 
      status: 'healthy', 
      twilio: 'connected',
      accountStatus: account.status,
      accountType: account.type
    });
  } catch (error) {
    logger.error('Twilio health check failed:', error);
    res.status(500).json({ status: 'unhealthy', twilio: 'disconnected', error: error.message });
  }
});

// Routes
app.use('/api/sms', smsRoutes);
app.use('/api/ussd', ussdRoutes);
app.use('/api/whatsapp', whatsappRoutes);
app.use('/api/voice', voiceRoutes);
app.use('/api/broadcast', authenticateToken, broadcastRoutes);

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
    
    // Setup queues for communication resilience
    await rabbitChannel.assertQueue('sms_outbound', { durable: true });
    await rabbitChannel.assertQueue('ussd_sessions', { durable: true });
    await rabbitChannel.assertQueue('whatsapp_messages', { durable: true });
    await rabbitChannel.assertQueue('voice_calls', { durable: true });
    await rabbitChannel.assertQueue('broadcast_messages', { durable: true });
    await rabbitChannel.assertQueue('failed_messages', { durable: true });
    
    logger.info('Connected to RabbitMQ');

    // Initialize services
    const messageQueue = new MessageQueue(rabbitChannel, redisClient, logger);
    const resilienceManager = new ResilienceManager(redisClient, twilioClient, logger);
    const languageProcessor = new LanguageProcessor(pool, logger);

    // Add services to app context
    app.use((req, res, next) => {
      req.messageQueue = messageQueue;
      req.resilienceManager = resilienceManager;
      req.languageProcessor = languageProcessor;
      next();
    });

    // Start message processing workers
    await messageQueue.startWorkers();

    // Start server
    app.listen(PORT, () => {
      logger.info(`Communication service running on port ${PORT}`);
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