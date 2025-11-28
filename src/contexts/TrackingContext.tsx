/**
 * Tracking Manager Context
 * Manages background location tracking using react-native-background-geolocation
 */

import React, {createContext, useContext, useState, useEffect} from 'react';
import BackgroundGeolocation, {
  State,
  Location,
  MotionChangeEvent,
  ProviderChangeEvent,
  Subscription,
} from 'react-native-background-geolocation';
import {Alert} from 'react-native';
import {useSettingsStore} from '../stores/settingsStore';

interface TrackingContextValue {
  isTracking: boolean;
  isPaused: boolean;
  currentLocation: Location | null;
  odometer: number;
  startTracking: (projectId: number, projectName: string) => Promise<void>;
  stopTracking: () => Promise<void>;
  pauseTracking: () => Promise<void>;
  resumeTracking: () => Promise<void>;
  resetOdometer: () => Promise<void>;
}

const TrackingContext = createContext<TrackingContextValue>({
  isTracking: false,
  isPaused: false,
  currentLocation: null,
  odometer: 0,
  startTracking: async () => {},
  stopTracking: async () => {},
  pauseTracking: async () => {},
  resumeTracking: async () => {},
  resetOdometer: async () => {},
});

export const useTracking = () => useContext(TrackingContext);

export const TrackingProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [isTracking, setIsTracking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [currentLocation, setCurrentLocation] = useState<Location | null>(null);
  const [odometer, setOdometer] = useState(0);
  const [currentProjectId, setCurrentProjectId] = useState<number | null>(null);

  // Get GPS accuracy setting from settings store
  const gpsAccuracyEnabled = true; // This will be connected to Settings

  useEffect(() => {
    // Configure BackgroundGeolocation
    const configure = async () => {
      try {
        await BackgroundGeolocation.ready({
          // Geolocation Config
          desiredAccuracy: gpsAccuracyEnabled
            ? BackgroundGeolocation.DESIRED_ACCURACY_HIGH
            : BackgroundGeolocation.DESIRED_ACCURACY_MEDIUM,
          distanceFilter: 10, // Minimum distance (meters) before location update

          // Activity Recognition
          stopTimeout: 5, // Minutes to wait before stopping location updates when stationary

          // Application config
          debug: __DEV__, // Enable debug sounds and notifications in development
          logLevel: __DEV__
            ? BackgroundGeolocation.LOG_LEVEL_VERBOSE
            : BackgroundGeolocation.LOG_LEVEL_OFF,

          // HTTP / SQLite config
          url: '', // Will be set when starting tracking with project ID
          autoSync: true, // Auto-sync locations to server
          autoSyncThreshold: 5, // Batch size for syncing
          batchSync: true,
          maxBatchSize: 50,

          // Android specific
          locationUpdateInterval: 5000, // 5 seconds
          fastestLocationUpdateInterval: 1000, // 1 second
          foregroundService: true,
          notification: {
            title: 'PDCollector Tracking',
            text: 'Tracking your location',
            color: '#2196F3',
            smallIcon: 'drawable/ic_notification',
            largeIcon: 'drawable/ic_launcher',
          },

          // iOS specific
          preventSuspend: true,
          heartbeatInterval: 60,

          // Permissions
          locationAuthorizationRequest: 'Always',
          backgroundPermissionRationale: {
            title: 'Allow PDCollector to access location in background?',
            message:
              'PDCollector needs to track your location in the background to record your survey path.',
            positiveAction: 'Allow',
            negativeAction: 'Cancel',
          },
        });

        // Listen to location events
        BackgroundGeolocation.onLocation(
          location => {
            console.log('[BackgroundGeolocation] Location:', location);
            setCurrentLocation(location);
            setOdometer(location.odometer);
          },
          error => {
            console.error('[BackgroundGeolocation] Location error:', error);
          },
        );

        // Listen to motion change events
        BackgroundGeolocation.onMotionChange(event => {
          console.log('[BackgroundGeolocation] Motion change:', event.isMoving);
        });

        // Listen to provider change events
        BackgroundGeolocation.onProviderChange(event => {
          console.log('[BackgroundGeolocation] Provider change:', event);
          if (!event.enabled) {
            Alert.alert(
              'Location Services Disabled',
              'Please enable location services to continue tracking.',
            );
          }
        });
      } catch (error) {
        console.error('[BackgroundGeolocation] Configure error:', error);
      }
    };

    configure();

    // Cleanup
    return () => {
      BackgroundGeolocation.removeListeners();
    };
  }, [gpsAccuracyEnabled]);

  const startTracking = async (projectId: number, projectName: string) => {
    try {
      // Set HTTP endpoint with project ID
      await BackgroundGeolocation.setConfig({
        url: `/api/tracks/submit?projectId=${projectId}`,
        headers: {
          'X-Project-ID': projectId.toString(),
          'X-Project-Name': projectName,
        },
        params: {
          projectId: projectId.toString(),
        },
      });

      // Reset odometer for new tracking session
      await BackgroundGeolocation.setOdometer(0);
      setOdometer(0);

      // Start tracking
      const state = await BackgroundGeolocation.start();
      console.log('[BackgroundGeolocation] Started:', state);

      setIsTracking(true);
      setIsPaused(false);
      setCurrentProjectId(projectId);

      // Show notification
      Alert.alert(
        'Tracking Started',
        `Background location tracking is now active for ${projectName}`,
      );
    } catch (error) {
      console.error('[BackgroundGeolocation] Start error:', error);
      Alert.alert('Error', 'Failed to start location tracking');
    }
  };

  const stopTracking = async () => {
    try {
      await BackgroundGeolocation.stop();
      console.log('[BackgroundGeolocation] Stopped');

      setIsTracking(false);
      setIsPaused(false);
      setCurrentProjectId(null);
      setCurrentLocation(null);

      Alert.alert('Tracking Stopped', 'Location tracking has been stopped');
    } catch (error) {
      console.error('[BackgroundGeolocation] Stop error:', error);
    }
  };

  const pauseTracking = async () => {
    try {
      await BackgroundGeolocation.changePace(false); // Enter stationary mode
      setIsPaused(true);
      console.log('[BackgroundGeolocation] Paused');
    } catch (error) {
      console.error('[BackgroundGeolocation] Pause error:', error);
    }
  };

  const resumeTracking = async () => {
    try {
      await BackgroundGeolocation.changePace(true); // Enter moving mode
      setIsPaused(false);
      console.log('[BackgroundGeolocation] Resumed');
    } catch (error) {
      console.error('[BackgroundGeolocation] Resume error:', error);
    }
  };

  const resetOdometer = async () => {
    try {
      await BackgroundGeolocation.setOdometer(0);
      setOdometer(0);
      console.log('[BackgroundGeolocation] Odometer reset');
    } catch (error) {
      console.error('[BackgroundGeolocation] Reset odometer error:', error);
    }
  };

  const value: TrackingContextValue = {
    isTracking,
    isPaused,
    currentLocation,
    odometer,
    startTracking,
    stopTracking,
    pauseTracking,
    resumeTracking,
    resetOdometer,
  };

  return (
    <TrackingContext.Provider value={value}>
      {children}
    </TrackingContext.Provider>
  );
};
