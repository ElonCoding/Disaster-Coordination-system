import React, { useState, useEffect } from 'react';
import { View, StyleSheet, ScrollView, Alert } from 'react-native';
import { Card, Title, TextInput, Button, Text, ActivityIndicator, Chip } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import { useLocation } from '../contexts/LocationContext';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';

const ReportScreen = ({ navigation, route }) => {
  const [incidentType, setIncidentType] = useState('');
  const [description, setDescription] = useState('');
  const [severity, setSeverity] = useState('medium');
  const [images, setImages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [location, setLocation] = useState(null);
  const [isEmergency, setIsEmergency] = useState(false);

  const { user } = useAuth();
  const { getCurrentLocation } = useLocation();

  const incidentTypes = [
    { value: 'flood', label: '🌊 Flood' },
    { value: 'earthquake', label: '🏠 Earthquake' },
    { value: 'fire', label: '🔥 Fire' },
    { value: 'landslide', label: '🏔️ Landslide' },
    { value: 'cyclone', label: '🌪️ Cyclone' },
    { value: 'medical', label: '🏥 Medical Emergency' },
    { value: 'other', label: '📋 Other' },
  ];

  const severityLevels = [
    { value: 'low', label: 'Low', color: '#388e3c' },
    { value: 'medium', label: 'Medium', color: '#1976d2' },
    { value: 'high', label: 'High', color: '#f57c00' },
    { value: 'critical', label: 'Critical', color: '#d32f2f' },
  ];

  useEffect(() => {
    // Check if this is an emergency report
    if (route.params?.emergency) {
      setIsEmergency(true);
      setSeverity('critical');
    }

    // Get current location
    getCurrentLocation().then(loc => {
      setLocation(loc);
    });
  }, [route.params]);

  const pickImage = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Sorry, we need camera roll permissions to make this work!');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled) {
        setImages(prev => [...prev, result.assets[0]]);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to pick image');
    }
  };

  const takePhoto = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Sorry, we need camera permissions to make this work!');
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.7,
        base64: true,
      });

      if (!result.canceled) {
        setImages(prev => [...prev, result.assets[0]]);
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to take photo');
    }
  };

  const removeImage = (index) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const submitReport = async () => {
    if (!incidentType) {
      Alert.alert('Error', 'Please select incident type');
      return;
    }

    if (!description) {
      Alert.alert('Error', 'Please provide description');
      return;
    }

    if (!location) {
      Alert.alert('Error', 'Location is required. Please enable location services.');
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('incidentType', incidentType);
      formData.append('description', description);
      formData.append('severity', severity);
      formData.append('latitude', location.latitude.toString());
      formData.append('longitude', location.longitude.toString());
      formData.append('accuracy', location.accuracy.toString());
      formData.append('reporterId', user.id);
      formData.append('isEmergency', isEmergency.toString());

      // Add images
      images.forEach((image, index) => {
        formData.append('images', {
          uri: image.uri,
          type: 'image/jpeg',
          name: `incident_${Date.now()}_${index}.jpg`,
        });
      });

      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'multipart/form-data',
        },
        body: formData,
      });

      if (response.ok) {
        const result = await response.json();
        Alert.alert(
          'Success',
          'Incident reported successfully. Your report ID: ' + result.reportId,
          [
            {
              text: 'OK',
              onPress: () => navigation.goBack(),
            },
          ]
        );
      } else {
        const error = await response.json();
        Alert.alert('Error', error.message || 'Failed to submit report');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Card style={styles.card}>
        <Card.Content>
          <Title>Report Incident</Title>
          
          {isEmergency && (
            <Chip style={styles.emergencyChip} textStyle={{ color: 'white' }}>
              🚨 EMERGENCY REPORT
            </Chip>
          )}

          {/* Incident Type */}
          <Text style={styles.label}>Incident Type *</Text>
          <View style={styles.chipContainer}>
            {incidentTypes.map((type) => (
              <Chip
                key={type.value}
                selected={incidentType === type.value}
                onPress={() => setIncidentType(type.value)}
                style={styles.chip}
              >
                {type.label}
              </Chip>
            ))}
          </View>

          {/* Severity */}
          <Text style={styles.label}>Severity Level</Text>
          <View style={styles.chipContainer}>
            {severityLevels.map((level) => (
              <Chip
                key={level.value}
                selected={severity === level.value}
                onPress={() => setSeverity(level.value)}
                style={[styles.severityChip, { backgroundColor: level.color }]}
                textStyle={{ color: 'white' }}
              >
                {level.label}
              </Chip>
            ))}
          </View>

          {/* Description */}
          <TextInput
            label="Description *"
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            placeholder="Describe the incident in detail..."
            style={styles.input}
          />

          {/* Location */}
          <Card style={styles.locationCard}>
            <Card.Content>
              <Text style={styles.locationLabel}>📍 Location</Text>
              {location ? (
                <Text style={styles.locationText}>
                  Latitude: {location.latitude.toFixed(6)}{'\n'}
                  Longitude: {location.longitude.toFixed(6)}{'\n'}
                  Accuracy: ±{location.accuracy.toFixed(0)}m
                </Text>
              ) : (
                <Text style={styles.locationText}>Getting location...</Text>
              )}
            </Card.Content>
          </Card>

          {/* Images */}
          <Text style={styles.label}>Images (Optional)</Text>
          <View style={styles.imageButtons}>
            <Button
              mode="outlined"
              onPress={takePhoto}
              style={styles.imageButton}
              icon="camera"
            >
              Take Photo
            </Button>
            <Button
              mode="outlined"
              onPress={pickImage}
              style={styles.imageButton}
              icon="image"
            >
              Choose Photo
            </Button>
          </View>

          {images.length > 0 && (
            <View style={styles.imagePreview}>
              {images.map((image, index) => (
                <View key={index} style={styles.imageContainer}>
                  <Button
                    mode="text"
                    onPress={() => removeImage(index)}
                    style={styles.removeImageButton}
                    icon="close"
                  >
                    Remove
                  </Button>
                </View>
              ))}
            </View>
          )}

          {/* Submit Button */}
          <Button
            mode="contained"
            onPress={submitReport}
            style={styles.submitButton}
            disabled={loading || !incidentType || !description || !location}
          >
            {loading ? (
              <ActivityIndicator color="white" />
            ) : (
              isEmergency ? '🚨 Submit Emergency Report' : 'Submit Report'
            )}
          </Button>
        </Card.Content>
      </Card>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  card: {
    margin: 16,
    elevation: 4,
  },
  emergencyChip: {
    backgroundColor: '#d32f2f',
    marginBottom: 16,
  },
  label: {
    marginTop: 16,
    marginBottom: 8,
    fontWeight: 'bold',
  },
  chipContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 16,
  },
  chip: {
    margin: 4,
  },
  severityChip: {
    margin: 4,
  },
  input: {
    marginBottom: 16,
  },
  locationCard: {
    marginBottom: 16,
    backgroundColor: '#e3f2fd',
  },
  locationLabel: {
    fontWeight: 'bold',
    marginBottom: 8,
  },
  locationText: {
    fontSize: 14,
    color: '#666',
  },
  imageButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  imageButton: {
    flex: 1,
    marginHorizontal: 4,
  },
  imagePreview: {
    marginBottom: 16,
  },
  imageContainer: {
    marginVertical: 4,
  },
  removeImageButton: {
    alignSelf: 'flex-start',
  },
  submitButton: {
    marginTop: 16,
    paddingVertical: 8,
  },
});

export default ReportScreen;