/**
 * Tracker Screen
 * Live background location tracking visualization and controls
 */

import React, {useEffect, useRef, useState} from 'react';
import {View, StyleSheet} from 'react-native';
import {Text, FAB, Surface, Button, Chip} from 'react-native-paper';
import {useRoute, useNavigation} from '@react-navigation/native';
import MapView, {
  Polyline,
  Marker,
  Region,
  PROVIDER_GOOGLE,
} from 'react-native-maps';
import {Screen} from '../components';
import {useTracking} from '../contexts/TrackingContext';

const TrackerScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation();
  const tracking = useTracking();
  const mapRef = useRef<MapView>(null);

  const projectId = route.params?.projectId;
  const projectName = route.params?.projectName || 'Project';

  const [region, setRegion] = useState<Region | undefined>(undefined);
  const [pathCoordinates, setPathCoordinates] = useState<
    {latitude: number; longitude: number}[]
  >([]);

  // Update map when location changes
  useEffect(() => {
    if (tracking.currentLocation) {
      const newCoord = {
        latitude: tracking.currentLocation.coords.latitude,
        longitude: tracking.currentLocation.coords.longitude,
      };

      // Add to path
      setPathCoordinates(prev => [...prev, newCoord]);

      // Update region to follow user
      const newRegion: Region = {
        ...newCoord,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      };
      setRegion(newRegion);

      // Animate to new location
      mapRef.current?.animateToRegion(newRegion, 1000);
    }
  }, [tracking.currentLocation]);

  const handleStopTracking = async () => {
    await tracking.stopTracking();
    navigation.goBack();
  };

  const handlePauseResume = async () => {
    if (tracking.isPaused) {
      await tracking.resumeTracking();
    } else {
      await tracking.pauseTracking();
    }
  };

  return (
    <Screen style={{padding: 0}}>
      <View style={styles.container}>
        {/* Map */}
        <MapView
          ref={mapRef}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          region={region}
          showsUserLocation
          showsMyLocationButton
          followsUserLocation={tracking.isTracking && !tracking.isPaused}>
          {/* Path polyline */}
          {pathCoordinates.length > 1 && (
            <Polyline
              coordinates={pathCoordinates}
              strokeColor="#2196F3"
              strokeWidth={4}
            />
          )}

          {/* Start marker */}
          {pathCoordinates.length > 0 && (
            <Marker
              coordinate={pathCoordinates[0]}
              pinColor="green"
              title="Start"
            />
          )}

          {/* Current location marker */}
          {tracking.currentLocation && (
            <Marker
              coordinate={{
                latitude: tracking.currentLocation.coords.latitude,
                longitude: tracking.currentLocation.coords.longitude,
              }}
              pinColor="blue"
              title="Current Location"
            />
          )}
        </MapView>

        {/* Status Card */}
        <Surface style={styles.statusCard} elevation={4}>
          <View style={styles.statusHeader}>
            <Text variant="titleMedium">{projectName}</Text>
            <Chip
              icon="circle"
              style={[
                styles.statusChip,
                {
                  backgroundColor: tracking.isPaused ? '#FF9800' : '#4CAF50',
                },
              ]}
              textStyle={{color: 'white'}}>
              {tracking.isPaused ? 'Paused' : 'Active'}
            </Chip>
          </View>

          {/* Stats */}
          <View style={styles.statsContainer}>
            <View style={styles.statItem}>
              <Text variant="headlineMedium" style={styles.statValue}>
                {(tracking.odometer / 1000).toFixed(2)}
              </Text>
              <Text variant="bodySmall" style={styles.statLabel}>
                km traveled
              </Text>
            </View>

            <View style={styles.statItem}>
              <Text variant="headlineMedium" style={styles.statValue}>
                {pathCoordinates.length}
              </Text>
              <Text variant="bodySmall" style={styles.statLabel}>
                points recorded
              </Text>
            </View>

            {tracking.currentLocation && (
              <View style={styles.statItem}>
                <Text variant="headlineMedium" style={styles.statValue}>
                  {tracking.currentLocation.coords.accuracy?.toFixed(0) || 'N/A'}
                </Text>
                <Text variant="bodySmall" style={styles.statLabel}>
                  accuracy (m)
                </Text>
              </View>
            )}
          </View>

          {/* Controls */}
          <View style={styles.controls}>
            <Button
              mode={tracking.isPaused ? 'contained' : 'outlined'}
              onPress={handlePauseResume}
              icon={tracking.isPaused ? 'play' : 'pause'}
              style={styles.controlButton}>
              {tracking.isPaused ? 'Resume' : 'Pause'}
            </Button>

            <Button
              mode="outlined"
              onPress={handleStopTracking}
              icon="stop"
              style={styles.controlButton}
              buttonColor="#F44336"
              textColor="white">
              Stop
            </Button>
          </View>

          {/* Location Info */}
          {tracking.currentLocation && (
            <View style={styles.locationInfo}>
              <Text variant="bodySmall" style={styles.locationText}>
                Lat: {tracking.currentLocation.coords.latitude.toFixed(6)}
              </Text>
              <Text variant="bodySmall" style={styles.locationText}>
                Lng: {tracking.currentLocation.coords.longitude.toFixed(6)}
              </Text>
              <Text variant="bodySmall" style={styles.locationText}>
                Speed:{' '}
                {tracking.currentLocation.coords.speed
                  ? (tracking.currentLocation.coords.speed * 3.6).toFixed(1)
                  : '0'}{' '}
                km/h
              </Text>
            </View>
          )}
        </Surface>

        {/* Center on current location FAB */}
        {tracking.currentLocation && (
          <FAB
            icon="crosshairs-gps"
            style={styles.centerFab}
            onPress={() => {
              if (tracking.currentLocation) {
                const newRegion: Region = {
                  latitude: tracking.currentLocation.coords.latitude,
                  longitude: tracking.currentLocation.coords.longitude,
                  latitudeDelta: 0.01,
                  longitudeDelta: 0.01,
                };
                mapRef.current?.animateToRegion(newRegion, 500);
              }
            }}
          />
        )}
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  map: {
    flex: 1,
  },
  statusCard: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'white',
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  statusChip: {
    alignSelf: 'flex-start',
  },
  statsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#e0e0e0',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontWeight: 'bold',
    color: '#2196F3',
  },
  statLabel: {
    opacity: 0.7,
    marginTop: 4,
  },
  controls: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  controlButton: {
    flex: 1,
  },
  locationInfo: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 12,
    borderTopWidth: 1,
    borderColor: '#e0e0e0',
  },
  locationText: {
    opacity: 0.7,
  },
  centerFab: {
    position: 'absolute',
    top: 20,
    right: 20,
  },
});

export default TrackerScreen;
