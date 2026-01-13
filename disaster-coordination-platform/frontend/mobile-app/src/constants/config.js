import Constants from 'expo-constants';

export const API_CONFIG = {
  BASE_URL: Constants.expoConfig?.extra?.apiUrl || process.env.EXPO_PUBLIC_API_URL || 'http://localhost:8000',
  TIMEOUT: 30000,
  RETRY_ATTEMPTS: 3,
};

export const MAP_CONFIG = {
  ACCESS_TOKEN: Constants.expoConfig?.extra?.mapboxToken || process.env.EXPO_PUBLIC_MAPBOX_ACCESS_TOKEN,
  GOOGLE_MAPS_KEY: Constants.expoConfig?.extra?.googleMapsKey || process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY,
  DEFAULT_ZOOM: 12,
  MAX_ZOOM: 18,
  MIN_ZOOM: 5,
};

export const NOTIFICATION_CONFIG = {
  CHANNEL_ID: 'disaster-alerts',
  CHANNEL_NAME: 'Disaster Coordination Alerts',
  SOUND: 'notification.wav',
  VIBRATION_PATTERN: [0, 250, 250, 250],
};

export const LOCATION_CONFIG = {
  ACCURACY: 'high',
  UPDATE_INTERVAL: 10000, // 10 seconds
  DISTANCE_INTERVAL: 50, // 50 meters
  MAX_AGE: 60000, // 1 minute
  TIMEOUT: 10000, // 10 seconds
};

export const INCIDENT_TYPES = [
  { value: 'flood', label: '🌊 Flood', severity: 'high' },
  { value: 'earthquake', label: '🏠 Earthquake', severity: 'critical' },
  { value: 'fire', label: '🔥 Fire', severity: 'high' },
  { value: 'landslide', label: '🏔️ Landslide', severity: 'high' },
  { value: 'cyclone', label: '🌪️ Cyclone', severity: 'critical' },
  { value: 'medical', label: '🏥 Medical Emergency', severity: 'high' },
  { value: 'other', label: '📋 Other', severity: 'medium' },
];

export const SEVERITY_LEVELS = {
  low: { color: '#388e3c', priority: 1 },
  medium: { color: '#1976d2', priority: 2 },
  high: { color: '#f57c00', priority: 3 },
  critical: { color: '#d32f2f', priority: 4 },
};

export const STATUS_TYPES = {
  active: { color: '#d32f2f', label: 'Active' },
  acknowledged: { color: '#f57c00', label: 'Acknowledged' },
  assigned: { color: '#1976d2', label: 'Assigned' },
  resolved: { color: '#388e3c', label: 'Resolved' },
};

export const EMERGENCY_CONTACTS = {
  POLICE: '100',
  FIRE: '101',
  MEDICAL: '108',
  DISASTER: '1070',
  WOMEN_HELPLINE: '1091',
  CHILD_HELPLINE: '1098',
};

export const LANGUAGE_CODES = {
  EN: 'en',
  HI: 'hi',
  TA: 'ta',
  TE: 'te',
  BN: 'bn',
  MR: 'mr',
  GU: 'gu',
  KN: 'kn',
  ML: 'ml',
  OR: 'or',
  PA: 'pa',
};

export const DEFAULT_LANGUAGE = LANGUAGE_CODES.EN;

export const NETWORK_CONFIG = {
  RETRY_DELAY: 1000,
  MAX_RETRY_DELAY: 30000,
  BACKOFF_MULTIPLIER: 2,
  OFFLINE_THRESHOLD: 5000,
};

export const CACHE_CONFIG = {
  INCIDENTS_EXPIRY: 300000, // 5 minutes
  USER_PROFILE_EXPIRY: 3600000, // 1 hour
  MAP_TILES_EXPIRY: 86400000, // 24 hours
  MAX_CACHE_SIZE: 50 * 1024 * 1024, // 50MB
};

export const VALIDATION_RULES = {
  PHONE_NUMBER: /^[6-9]\d{9}$/,
  OTP: /^\d{6}$/,
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  COORDINATES: {
    LATITUDE: /^-?([1-8]?\d(\.\d{1,6})?|90(\.0{1,6})?)$/,
    LONGITUDE: /^-?((1[0-7]\d|[1-9]?\d)(\.\d{1,6})?|180(\.0{1,6})?)$/,
  },
};