# Disaster Coordination Platform - Mobile App

React Native mobile application for the Disaster Coordination Platform, designed for Indian citizens to report incidents and receive emergency alerts.

## Features

### Core Functionality
- **Incident Reporting**: GPS-enabled incident reporting with photo attachments
- **Real-time Alerts**: Push notifications for nearby incidents and emergencies
- **Interactive Map**: View incidents on map with severity-based markers
- **Multi-language Support**: Support for major Indian languages
- **Offline Capabilities**: Store reports locally when offline

### Authentication
- **Phone-based Login**: OTP-based authentication using Indian phone numbers
- **Secure Token Management**: JWT tokens with automatic refresh
- **Biometric Authentication**: Optional fingerprint/face recognition

### Location Services
- **GPS Integration**: Automatic location detection with accuracy reporting
- **Background Location**: Continuous location tracking for responders
- **Geofencing**: Alert users when entering high-risk areas

### Communication
- **Push Notifications**: Real-time alerts using Expo Notifications
- **SMS Fallback**: SMS alerts when push notifications fail
- **Emergency Hotline**: Direct dial to emergency services

## Architecture

### Technology Stack
- **Framework**: React Native with Expo
- **Navigation**: React Navigation (Bottom Tabs + Stack)
- **UI Components**: React Native Paper (Material Design)
- **Maps**: React Native Maps with Mapbox
- **State Management**: React Context API
- **Storage**: AsyncStorage for local data
- **Real-time**: Socket.io client for live updates

### Key Components
- **Authentication**: Phone-based OTP login with JWT token management
- **Location Context**: GPS tracking and geolocation services
- **Notification Context**: Push notifications and real-time alerts
- **Incident Reporting**: Multi-step form with image capture
- **Interactive Map**: Real-time incident visualization

## Installation

```bash
# Install dependencies
npm install

# Start the development server
npm start

# Run on Android
npm run android

# Run on iOS
npm run ios
```

## Configuration

### Environment Variables
Create a `.env` file in the root directory:

```env
EXPO_PUBLIC_API_URL=https://your-api-domain.com
EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN=your_mapbox_token
EXPO_PUBLIC_GOOGLE_MAPS_API_KEY=your_google_maps_key
```

### Push Notifications
Configure Expo Notifications:
1. Create an Expo account
2. Set up push notification credentials
3. Configure Firebase Cloud Messaging (Android)
4. Configure Apple Push Notification Service (iOS)

## Usage

### For Citizens
1. **Download**: Install from Google Play Store or Apple App Store
2. **Register**: Sign up with phone number and OTP
3. **Report**: Use incident reporting feature with photos
4. **Stay Informed**: Receive real-time alerts for nearby incidents
5. **Navigate**: Use interactive map to view incident locations

### For Responders
1. **Login**: Use responder credentials for enhanced access
2. **View Assignments**: See assigned incidents and tasks
3. **Update Status**: Mark incidents as acknowledged/resolved
4. **Coordinate**: Communicate with other responders

## Security Features

### Data Protection
- **End-to-End Encryption**: All sensitive data encrypted
- **Secure API Communication**: HTTPS with certificate pinning
- **Local Data Encryption**: Encrypted local storage
- **Privacy Controls**: User consent for location and notifications

### Authentication
- **Multi-factor Authentication**: OTP + device verification
- **Session Management**: Secure token handling and refresh
- **Biometric Security**: Optional fingerprint/face unlock
- **Automatic Logout**: Session timeout for security

## India-Specific Features

### Localization
- **Multi-language Support**: Hindi, English, Tamil, Telugu, Bengali, Marathi
- **Regional Adaptation**: State-specific emergency numbers
- **Cultural Sensitivity**: UI adapted for Indian users
- **Accessibility**: Support for screen readers and large text

### Network Resilience
- **Offline Mode**: Store reports when network unavailable
- **SMS Fallback**: Critical alerts via SMS
- **Low-bandwidth Optimization**: Compressed images and data
- **Network Detection**: Automatic switching between networks

## Development

### Project Structure
```
src/
├── components/          # Reusable UI components
├── contexts/           # React Context providers
├── screens/            # Screen components
├── navigation/         # Navigation configuration
├── services/           # API and utility services
├── utils/              # Helper functions
└── constants/          # App constants and config
```

### Testing
```bash
# Run tests
npm test

# Run linting
npm run lint

# Build for production
npm run build
```

## Deployment

### Android
1. Generate signed APK/AAB
2. Upload to Google Play Console
3. Configure app signing
4. Set up Firebase integration

### iOS
1. Configure Apple Developer account
2. Create app in App Store Connect
3. Build and archive in Xcode
4. Submit for review

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes with tests
4. Submit pull request

## License

This project is licensed under the MIT License - see the LICENSE file for details.

## Support

For technical support:
- Email: support@disaster-coordination.gov.in
- Phone: 1800-XXX-XXXX
- Website: https://disaster-coordination.gov.in/support