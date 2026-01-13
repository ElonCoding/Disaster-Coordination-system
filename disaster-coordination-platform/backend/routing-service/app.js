const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Pool } = require('pg');
const Redis = require('redis');
const amqp = require('amqplib');
const jwt = require('jsonwebtoken');
const tf = require('@tensorflow/tfjs-node');

const assignmentRoutes = require('./routes/assignments');
const routingRoutes = require('./routes/routing');
const analyticsRoutes = require('./routes/analytics');
const { AssignmentEngine } = require('./services/AssignmentEngine');
const { PriorityCalculator } = require('./services/PriorityCalculator');
const { DistanceMatrix } = require('./services/DistanceMatrix');
const { SkillsMatcher } = require('./services/SkillsMatcher');
const { LoadBalancer } = require('./services/LoadBalancer');
const { AnalyticsEngine } = require('./services/AnalyticsEngine');

const app = express();
const PORT = process.env.PORT || 3003;

// Database connection
const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:password@localhost:5432/disaster_db',
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Redis connection
const redisClient = Redis.createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379'
});

// RabbitMQ connection
let rabbitChannel;

// Initialize services
const assignmentEngine = new AssignmentEngine(pool, redisClient);
const priorityCalculator = new PriorityCalculator();
const distanceMatrix = new DistanceMatrix(pool, redisClient);
const skillsMatcher = new SkillsMatcher(pool);
const loadBalancer = new LoadBalancer(pool, redisClient);
const analyticsEngine = new AnalyticsEngine(pool, redisClient);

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
};

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'healthy', 
    timestamp: new Date().toISOString(),
    service: 'routing-service',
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
    res.status(500).json({ status: 'unhealthy', database: 'disconnected', error: error.message });
  }
});

// Redis health check
app.get('/health/redis', async (req, res) => {
  try {
    await redisClient.ping();
    res.json({ status: 'healthy', redis: 'connected' });
  } catch (error) {
    res.status(500).json({ status: 'unhealthy', redis: 'disconnected', error: error.message });
  }
});

// RabbitMQ health check
app.get('/health/queue', async (req, res) => {
  try {
    if (rabbitChannel && rabbitChannel.connection) {
      res.json({ status: 'healthy', rabbitmq: 'connected' });
    } else {
      res.status(503).json({ status: 'unhealthy', rabbitmq: 'disconnected' });
    }
  } catch (error) {
    res.status(500).json({ status: 'unhealthy', rabbitmq: 'error', error: error.message });
  }
});

// Routes
app.use('/api/assignments', authenticateToken, assignmentRoutes);
app.use('/api/routing', authenticateToken, routingRoutes);
app.use('/api/analytics', authenticateToken, analyticsRoutes);

// Global error handler
app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

// Initialize connections and start server
async function initializeServices() {
  try {
    // Connect to Redis
    await redisClient.connect();
    console.log('Connected to Redis');

    // Connect to RabbitMQ
    const rabbitConnection = await amqp.connect(process.env.RABBITMQ_URL || 'amqp://localhost');
    rabbitChannel = await rabbitConnection.createChannel();
    
    // Setup queues
    await rabbitChannel.assertQueue('assignment_requests', { durable: true });
    await rabbitChannel.assertQueue('assignment_updates', { durable: true });
    await rabbitChannel.assertQueue('routing_calculations', { durable: true });
    
    console.log('Connected to RabbitMQ');

    // Initialize ML models
    await initializeMLModels();

    // Start server
    app.listen(PORT, () => {
      console.log(`Routing service running on port ${PORT}`);
      console.log(`Health check: http://localhost:${PORT}/health`);
    });

  } catch (error) {
    console.error('Failed to initialize services:', error);
    process.exit(1);
  }
}

async function initializeMLModels() {
  try {
    // Load pre-trained models for incident prediction and routing optimization
    // This would typically load from cloud storage or model registry
    console.log('ML models initialized');
  } catch (error) {
    console.error('Failed to initialize ML models:', error);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully');
  
  try {
    await redisClient.disconnect();
    if (rabbitChannel) {
      await rabbitChannel.close();
    }
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully');
  
  try {
    await redisClient.disconnect();
    if (rabbitChannel) {
      await rabbitChannel.close();
    }
    process.exit(0);
  } catch (error) {
    console.error('Error during shutdown:', error);
    process.exit(1);
  }
});

// Initialize and start
initializeServices();