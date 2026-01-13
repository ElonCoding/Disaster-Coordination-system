import React, { useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { Button, TextInput, Card, Title, Text, ActivityIndicator } from 'react-native-paper';
import { useAuth } from '../contexts/AuthContext';
import { useLocation } from '../contexts/LocationContext';

const LoginScreen = ({ navigation }) => {
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otp, setOtp] = useState('');
  const [isOtpSent, setIsOtpSent] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const { login } = useAuth();
  const { getCurrentLocation } = useLocation();

  const handleSendOTP = async () => {
    if (!phoneNumber || phoneNumber.length !== 10) {
      Alert.alert('Error', 'Please enter a valid 10-digit phone number');
      return;
    }

    setLoading(true);
    try {
      // Get current location for verification
      const location = await getCurrentLocation();
      
      // Send OTP request
      const response = await fetch('/api/auth/send-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phoneNumber: `+91${phoneNumber}`,
          location: location,
          deviceInfo: {
            platform: 'mobile',
            appVersion: '1.0.0'
          }
        }),
      });

      if (response.ok) {
        setIsOtpSent(true);
        Alert.alert('Success', 'OTP sent successfully');
      } else {
        const error = await response.json();
        Alert.alert('Error', error.message || 'Failed to send OTP');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length !== 6) {
      Alert.alert('Error', 'Please enter a valid 6-digit OTP');
      return;
    }

    setLoading(true);
    try {
      await login({
        phoneNumber: `+91${phoneNumber}`,
        otp: otp,
        deviceInfo: {
          platform: 'mobile',
          appVersion: '1.0.0'
        }
      });
      
      navigation.replace('Main');
    } catch (error) {
      Alert.alert('Error', error.message || 'Invalid OTP');
    } finally {
      setLoading(false);
    }
  };

  const handleResendOTP = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/auth/resend-otp', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          phoneNumber: `+91${phoneNumber}`,
        }),
      });

      if (response.ok) {
        Alert.alert('Success', 'OTP resent successfully');
      } else {
        Alert.alert('Error', 'Failed to resend OTP');
      }
    } catch (error) {
      Alert.alert('Error', 'Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Card style={styles.card}>
        <Card.Content>
          <Title style={styles.title}>Disaster Coordination Platform</Title>
          <Text style={styles.subtitle}>National Disaster Management Authority</Text>
          
          {!isOtpSent ? (
            <>
              <TextInput
                label="Phone Number"
                value={phoneNumber}
                onChangeText={setPhoneNumber}
                keyboardType="phone-pad"
                maxLength={10}
                placeholder="Enter 10-digit number"
                style={styles.input}
                left={<TextInput.Affix text="+91" />}
                disabled={loading}
              />
              
              <Button
                mode="contained"
                onPress={handleSendOTP}
                style={styles.button}
                disabled={loading || !phoneNumber}
              >
                {loading ? <ActivityIndicator color="white" /> : 'Send OTP'}
              </Button>
            </>
          ) : (
            <>
              <TextInput
                label="OTP"
                value={otp}
                onChangeText={setOtp}
                keyboardType="number-pad"
                maxLength={6}
                placeholder="Enter 6-digit OTP"
                style={styles.input}
                disabled={loading}
              />
              
              <Button
                mode="contained"
                onPress={handleVerifyOTP}
                style={styles.button}
                disabled={loading || !otp}
              >
                {loading ? <ActivityIndicator color="white" /> : 'Verify OTP'}
              </Button>
              
              <Button
                mode="text"
                onPress={handleResendOTP}
                style={styles.resendButton}
                disabled={loading}
              >
                Resend OTP
              </Button>
            </>
          )}
        </Card.Content>
      </Card>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: 20,
    backgroundColor: '#f5f5f5',
  },
  card: {
    elevation: 4,
  },
  title: {
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: 24,
    color: '#666',
  },
  input: {
    marginBottom: 16,
  },
  button: {
    marginTop: 8,
  },
  resendButton: {
    marginTop: 8,
  },
});

export default LoginScreen;