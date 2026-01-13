import React, { createContext, useState, useContext, useEffect } from 'react';
import * as Location from 'expo-location';
import * as Network from 'expo-network';
import * as Device from 'expo-device';

const LocationContext = createContext();

export const useLocation = () => {
  const context = useContext(LocationContext);
  if (!context) {
    throw new Error('useLocation must be used within a LocationProvider');
  }
  return context;
};

export const LocationProvider = ({ children }) => {
  const [location, setLocation] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [watching, setWatching] = useState(false);
  const [networkStatus, setNetworkStatus] = useState(null);
  const [deviceInfo, setDeviceInfo] = useState(null);

  useEffect(() => {
    // Get device info
    const getDeviceInfo = async () => {
      const info = {
        brand: Device.brand,
        model: Device.modelName,
        os: Device.osName,
        osVersion: Device.osVersion,
        deviceId: Device.deviceId
      };
      setDeviceInfo(info);
    };

    getDeviceInfo();
    checkNetworkStatus();
  }, []);

  const checkNetworkStatus = async () => {
    try {
      const networkState = await Network.getNetworkStateAsync();
      setNetworkStatus(networkState);
    } catch (error) {
      console.error('Network status check failed:', error);
    }
  };

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setErrorMsg('Permission to access location was denied');
        return false;
      }
      return true;
    } catch (error) {
      setErrorMsg('Error requesting location permission');
      return false;
    }
  };

  const getCurrentLocation = async () => {
    try {
      const hasPermission = await requestLocationPermission();
      if (!hasPermission) {
        return null;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
        timeInterval: 5000,
        distanceInterval: 10
      });

      const locationData = {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
        accuracy: currentLocation.coords.accuracy,
        altitude: currentLocation.coords.altitude,
        altitudeAccuracy: currentLocation.coords.altitudeAccuracy,
        heading: currentLocation.coords.heading,
        speed: currentLocation.coords.speed,
        timestamp: currentLocation.timestamp
      };

      setLocation(locationData);
      setErrorMsg(null);
      return locationData;
    } catch (error) {
      setErrorMsg('Error getting current location');
      console.error('Location error:', error);
      return null;
    }
  };

  const startLocationWatch = async (callback) => {
    try {
      const hasPermission = await requestLocationPermission();
      if (!hasPermission) {
        return null;
      }

      const subscription = await Location.watchPositionAsync(
        {
          accuracy: Location.Accuracy.High,
          timeInterval: 10000,
          distanceInterval: 50
        },
        (newLocation) => {
          const locationData = {
            latitude: newLocation.coords.latitude,
            longitude: newLocation.coords.longitude,
            accuracy: newLocation.coords.accuracy,
            altitude: newLocation.coords.altitude,
            altitudeAccuracy: newLocation.coords.altitudeAccuracy,
            heading: newLocation.coords.heading,
            speed: newLocation.coords.speed,
            timestamp: newLocation.timestamp
          };

          setLocation(locationData);
          setErrorMsg(null);
          
          if (callback) {
            callback(locationData);
          }
        }
      );

      setWatching(true);
      return subscription;
    } catch (error) {
      setErrorMsg('Error starting location watch');
      console.error('Watch location error:', error);
      return null;
    }
  };

  const stopLocationWatch = (subscription) => {
    if (subscription) {
      subscription.remove();
      setWatching(false);
    }
  };

  const getLocation = () => location;
  const getNetworkInfo = () => networkStatus;
  const getDeviceInformation = () => deviceInfo;

  const value = {
    location,
    errorMsg,
    watching,
    networkStatus,
    deviceInfo,
    getCurrentLocation,
    startLocationWatch,
    stopLocationWatch,
    getLocation,
    getNetworkInfo,
    getDeviceInformation,
    checkNetworkStatus
  };

  return <LocationContext.Provider value={value}>{children}</LocationContext.Provider>;
};