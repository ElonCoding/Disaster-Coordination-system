# Disaster Coordination Platform - Communication Service

Multi-modal communication service providing SMS, USSD, WhatsApp, and voice capabilities for disaster coordination in India.

## Features

### Multi-Modal Communication
- **SMS**: Text messaging with delivery confirmation
- **USSD**: Interactive menu-based communication for feature phones
- **WhatsApp**: Rich media messaging with location sharing
- **Voice**: Automated voice calls with IVR capabilities
- **Broadcast**: Mass notification system for emergency alerts

### Resilience Features
- **Store-and-Forward**: Queue messages when network is unavailable
- **Multi-Network Support**: Automatic failover between telecom providers
- **Offline Mode**: Local message storage with sync capability
- **Retry Logic**: Exponential backoff for failed messages
- **Priority Queuing**: Emergency messages get priority delivery

### India-Specific Features
- **Multi-Language Support**: 12+ Indian languages
- **Regional Numbers**: Local phone numbers for each state
- **TRAI Compliance**: Follows Indian telecom regulations
- **Low-Bandwidth Optimization**: Optimized for 2G/3G networks
- **Feature Phone Support**: USSD for basic mobile phones

## Architecture

### Technology Stack
- **Runtime**: Node.js 18+ with Express.js
- **Database**: PostgreSQL for message storage
- **Caching**: Redis for session management
- **Message Queue**: RabbitMQ for asynchronous processing
- **SMS Provider**: Twilio API with Indian telecom integration
- **WhatsApp**: Twilio WhatsApp Business API
- **Voice**: Twilio Programmable Voice

### Key Components
- **Message Queue**: Asynchronous message processing
- **Resilience Manager**: Network failover and retry logic
- **Language Processor**: Multi-language translation and detection
- **Session Manager**: USSD session state management
- **Broadcast Engine**: Mass notification system
- **Analytics Engine**: Communication metrics and insights

## API Endpoints

### SMS Operations
```
POST /api/sms/send         - Send SMS message
POST /api/sms/bulk         - Send bulk SMS
GET  /api/sms/status/:id   - Get message status
GET  /api/sms/history      - Get message history
```

### USSD Operations
```
POST /api/ussd/webhook     - USSD webhook endpoint
GET  /api/ussd/menu/:id    - Get USSD menu structure
POST /api/ussd/session     - Create USSD session
```

### WhatsApp Operations
```
POST /api/whatsapp/send    - Send WhatsApp message
POST /api/whatsapp/webhook - WhatsApp webhook endpoint
GET  /api/whatsapp/templates - Get message templates
```

### Voice Operations
```
POST /api/voice/call       - Initiate voice call
POST /api/voice/webhook    - Voice webhook endpoint
POST /api/voice/ivr        - IVR menu configuration
```

### Broadcast Operations
```
POST /api/broadcast/create - Create broadcast campaign
POST /api/broadcast/send   - Send broadcast message
GET  /api/broadcast/stats  - Get broadcast statistics
```

## Configuration

### Environment Variables
```bash
NODE_ENV=production
PORT=3004
DATABASE_URL=postgresql://user:pass@localhost:5432/disaster_db
REDIS_URL=redis://localhost:6379
RABBITMQ_URL=amqp://localhost:5672
TWILIO_ACCOUNT_SID=your_twilio_account_sid
TWILIO_AUTH_TOKEN=your_twilio_auth_token
JWT_SECRET=your_jwt_secret
```

### Twilio Configuration
```javascript
{
  "sms": {
    "messagingServiceSid": "your_messaging_service_sid",
    "statusCallback": "https://your-domain.com/api/sms/status",
    "validityPeriod": 14400
  },
  "whatsapp": {
    "phoneNumberId": "your_whatsapp_phone_number_id",
    "webhookUrl": "https://your-domain.com/api/whatsapp/webhook"
  },
  "voice": {
    "twimlAppSid": "your_twiml_app_sid",
    "webhookUrl": "https://your-domain.com/api/voice/webhook"
  }
}
```

### Language Configuration
```javascript
{
  "supportedLanguages": ["en", "hi", "ta", "te", "bn", "mr", "gu", "kn", "ml", "or", "pa"],
  "defaultLanguage": "en",
  "translationService": "google-translate",
  "detectionThreshold": 0.8
}
```

## Installation

```bash
# Clone repository
git clone https://github.com/disaster-coordination/communication-service.git

# Install dependencies
npm install

# Set up database
npm run db:migrate
npm run db:seed

# Configure Twilio
# Set environment variables in .env file

# Start service
npm start
```

## Usage Examples

### Send SMS
```javascript
POST /api/sms/send
{
  "to": "+919876543210",
  "message": "Emergency alert: Flood warning in your area. Move to higher ground immediately.",
  "priority": "high",
  "language": "en",
  "callbackUrl": "https://your-app.com/sms-status"
}
```

### Send WhatsApp Message
```javascript
POST /api/whatsapp/send
{
  "to": "whatsapp:+919876543210",
  "template": "emergency_alert",
  "parameters": {
    "incident_type": "Flood",
    "location": "Chennai",
    "severity": "High"
  },
  "priority": "critical"
}
```

### Create Broadcast Campaign
```javascript
POST /api/broadcast/create
{
  "name": "Cyclone Alert - Chennai",
  "message": "Cyclone warning: Stay indoors. Emergency shelters available at local schools.",
  "recipients": ["+919876543210", "+919876543211"],
  "channels": ["sms", "whatsapp"],
  "language": "ta",
  "schedule": "2024-01-15T14:00:00Z"
}
```

### USSD Menu
```javascript
POST /api/ussd/webhook
{
  "sessionId": "12345",
  "phoneNumber": "+919876543210",
  "text": "1",
  "network": "Airtel"
}
```

## Message Templates

### Emergency Alerts
- **Flood Warning**: "🌊 Flood alert: {location}. Move to higher ground. Call {emergency_number}"
- **Earthquake Alert**: "🏠 Earthquake detected. Drop, cover, hold on. Check for injuries."
- **Fire Alert**: "🔥 Fire in {location}. Evacuate immediately. Assembly point: {assembly_point}"
- **Medical Emergency**: "🏥 Medical emergency: {description}. Ambulance dispatched. ETA: {eta}"

### Status Updates
- **Assignment**: "📋 You are assigned to incident #{id} at {location}. Priority: {priority}"
- **Resolution**: "✅ Incident #{id} resolved. Thank you for your service."
- **Update**: "📢 Update on incident #{id}: {message}"

### Information
- **Shelter Info**: "🏠 Emergency shelter: {name}, {address}. Capacity: {capacity}"
- **Supply Drop**: "📦 Supply drop at {location}. Items: {items}. Time: {time}"
- **Contact Info**: "📞 Emergency contacts: Police: 100, Fire: 101, Medical: 108"

## Performance Metrics

### Key Performance Indicators
- **Message Delivery Rate**: Target > 98%
- **Average Delivery Time**: Target < 30 seconds
- **Network Uptime**: Target > 99.9%
- **Language Detection Accuracy**: Target > 95%
- **Failed Message Retry Success**: Target > 90%

### Benchmarking
- **SMS Throughput**: 1000+ messages per minute
- **WhatsApp Throughput**: 500+ messages per minute
- **USSD Response Time**: < 2 seconds
- **Voice Call Setup**: < 5 seconds
- **Broadcast Campaign**: 10k+ recipients per minute

## Testing

```bash
# Unit tests
npm test

# Integration tests
npm run test:integration

# Load testing
npm run test:load

# End-to-end testing
npm run test:e2e
```

## Monitoring

### Health Checks
```bash
GET /health          # Service health
GET /health/database # Database connectivity
GET /health/redis    # Redis connectivity
GET /health/twilio   # Twilio API status
```

### Metrics Collection
- **Message Success Rate**: Delivery confirmation tracking
- **Response Times**: API endpoint performance
- **Network Failures**: Telecom provider issues
- **Language Distribution**: Usage by language
- **Geographic Coverage**: Message distribution by region

## Security

### Authentication
- JWT-based authentication for API access
- API key management for external integrations
- Rate limiting and DDoS protection
- Webhook signature verification

### Data Protection
- End-to-end encryption for sensitive messages
- PII anonymization for analytics
- Secure storage of phone numbers and message content
- Audit logging for compliance

## Deployment

### Docker
```bash
# Build image
docker build -t communication-service .

# Run container
docker run -p 3004:3004 --env-file .env communication-service
```

### Kubernetes
```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: communication-service
spec:
  replicas: 3
  selector:
    matchLabels:
      app: communication-service
  template:
    spec:
      containers:
      - name: communication-service
        image: disaster-coordination/communication-service:latest
        ports:
        - containerPort: 3004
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
- Issues: https://github.com/disaster-coordination/communication-service/issues