# Disaster Coordination Platform - Routing Algorithm Service

Node.js microservice implementing the intelligent routing algorithm for incident assignment and resource optimization.

## Features

### Core Routing Algorithm
- **Priority-based Assignment**: Incidents ranked by severity, time sensitivity, and impact
- **Proximity Optimization**: Distance-based routing with traffic considerations
- **Skills-based Matching**: Assign responders based on expertise and equipment
- **Load Balancing**: Distribute workload evenly across available responders
- **Real-time Updates**: Dynamic reassignment based on changing conditions

### Optimization Strategies
- **Multi-criteria Decision Making**: Weighted scoring system
- **Predictive Analytics**: ML-based incident trend analysis
- **Resource Utilization**: Maximize efficiency of available resources
- **Response Time Minimization**: Optimize for fastest response times
- **Geographic Clustering**: Group nearby incidents for efficient routing

## Architecture

### Technology Stack
- **Runtime**: Node.js 18+ with Express.js
- **Database**: PostgreSQL with PostGIS for spatial queries
- **Caching**: Redis for performance optimization
- **Message Queue**: RabbitMQ for asynchronous processing
- **Real-time**: Socket.io for live updates
- **ML/AI**: TensorFlow.js for predictive analytics

### Key Components
- **Assignment Engine**: Core routing algorithm implementation
- **Priority Calculator**: Incident severity and urgency scoring
- **Distance Matrix**: Optimized spatial calculations
- **Skills Matcher**: Expertise-based assignment logic
- **Load Balancer**: Workload distribution algorithm
- **Analytics Engine**: Performance metrics and insights

## API Endpoints

### Assignment Operations
```
POST /api/assignments/create      - Create new assignment
PUT  /api/assignments/{id}/update - Update assignment status
GET  /api/assignments/{id}        - Get assignment details
GET  /api/assignments/active      - Get active assignments
POST /api/assignments/reassign    - Reassign to different responder
```

### Routing Operations
```
POST /api/routing/calculate       - Calculate optimal routes
GET  /api/routing/matrix/{zone}   - Get routing matrix for zone
POST /api/routing/optimize        - Optimize existing routes
GET  /api/routing/analytics       - Get routing analytics
```

### Analytics Operations
```
GET  /api/analytics/performance   - Response time metrics
GET  /api/analytics/utilization    - Resource utilization stats
GET  /api/analytics/trends         - Incident trend analysis
GET  /api/analytics/predictions    - ML-based predictions
```

## Configuration

### Environment Variables
```bash
NODE_ENV=production
PORT=3003
DATABASE_URL=postgresql://user:pass@localhost:5432/disaster_db
REDIS_URL=redis://localhost:6379
RABBITMQ_URL=amqp://localhost:5672
JWT_SECRET=your_jwt_secret
```

### Algorithm Parameters
```javascript
{
  "priorityWeights": {
    "severity": 0.4,
    "urgency": 0.3,
    "impact": 0.2,
    "proximity": 0.1
  },
  "distanceThresholds": {
    "critical": 5000,  // 5km
    "high": 10000,     // 10km
    "medium": 20000,   // 20km
    "low": 50000       // 50km
  },
  "responseTimeTargets": {
    "critical": 300,   // 5 minutes
    "high": 900,       // 15 minutes
    "medium": 1800,    // 30 minutes
    "low": 3600        // 60 minutes
  }
}
```

## Installation

```bash
# Clone repository
git clone https://github.com/disaster-coordination/routing-service.git

# Install dependencies
npm install

# Set up database
npm run db:migrate
npm run db:seed

# Start service
npm start
```

## Usage Examples

### Create Assignment
```javascript
POST /api/assignments/create
{
  "incidentId": "inc_123",
  "responderId": "resp_456",
  "priority": "high",
  "estimatedTime": 900,
  "distance": 8500,
  "skillsMatch": 0.85
}
```

### Calculate Route
```javascript
POST /api/routing/calculate
{
  "incidents": ["inc_123", "inc_124", "inc_125"],
  "responders": ["resp_456", "resp_789"],
  "optimization": "time", // time, distance, balanced
  "constraints": {
    "maxDistance": 20000,
    "maxIncidents": 3,
    "skillsRequired": true
  }
}
```

### Get Analytics
```javascript
GET /api/analytics/performance?timeframe=24h&zone=north
{
  "averageResponseTime": 847,
  "assignmentsCompleted": 156,
  "resourceUtilization": 0.78,
  "predictionAccuracy": 0.92
}
```

## Performance Metrics

### Key Performance Indicators
- **Average Response Time**: Target < 15 minutes for high priority
- **Assignment Success Rate**: Target > 95%
- **Resource Utilization**: Target 70-85%
- **Route Optimization**: Target 20% improvement over baseline
- **Prediction Accuracy**: Target > 90% for incident trends

### Benchmarking
- **Throughput**: 1000+ assignments per minute
- **Latency**: < 200ms for route calculations
- **Scalability**: Horizontal scaling to 10k concurrent users
- **Availability**: 99.9% uptime SLA

## Testing

```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# Performance tests
npm run test:performance

# Load testing
npm run test:load
```

## Monitoring

### Health Checks
```bash
GET /health          # Service health
GET /health/database # Database connectivity
GET /health/redis    # Redis connectivity
GET /health/queue    # Message queue status
```

### Metrics Collection
- **Response Times**: API endpoint performance
- **Error Rates**: Failed assignments and routing errors
- **Queue Depth**: Pending assignments and processing backlog
- **Resource Usage**: CPU, memory, and database utilization

## Security

### Authentication
- JWT-based authentication with role-based access
- API key management for external integrations
- Rate limiting and DDoS protection

### Data Protection
- Encryption at rest and in transit
- PII anonymization for analytics
- Audit logging for all assignment operations

## Deployment

### Docker
```bash
# Build image
docker build -t routing-service .

# Run container
docker run -p 3003:3003 --env-file .env routing-service
```

### Kubernetes
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: routing-service
spec:
  replicas: 3
  selector:
    matchLabels:
      app: routing-service
  template:
    spec:
      containers:
      - name: routing-service
        image: disaster-coordination/routing-service:latest
        ports:
        - containerPort: 3003
        env:
        - name: NODE_ENV
          value: "production"
```

## Contributing

1. Fork the repository
2. Create feature branch (`git checkout -b feature/amazing-feature`)
3. Commit changes (`git commit -m 'Add amazing feature'`)
4. Push to branch (`git push origin feature/amazing-feature`)
5. Open Pull Request

## License

This project is part of the National Disaster Management Authority (NDMA) initiative and is licensed under the MIT License.

## Support

For technical support:
- Email: tech-support@disaster-coordination.gov.in
- Documentation: https://docs.disaster-coordination.gov.in
- Issues: https://github.com/disaster-coordination/routing-service/issues