/**
 * MapField Component
 * Form field for collecting geometry data (Point, Polygon, LineString)
 */

import React, {useState, useRef, useEffect} from 'react';
import {View, StyleSheet, Alert} from 'react-native';
import {Text, Button, Surface, IconButton, Chip} from 'react-native-paper';
import MapView, {
  Marker,
  Polyline,
  Polygon as MapPolygon,
  LatLng,
  Region,
} from 'react-native-maps';
import Geolocation from 'react-native-geolocation-service';
import {FormField, Geometry, Point, Polygon, LineString} from '../../types/form';
import {getFieldLabel} from '../../utils/formUtils';

export interface MapFieldProps {
  field: FormField;
  value: Geometry | null | undefined;
  error?: string;
  touched?: boolean;
  disabled?: boolean;
  onChangeValue: (value: Geometry | null) => void;
  onBlur?: () => void;
}

/**
 * MapField Component
 */
const MapField: React.FC<MapFieldProps> = ({
  field,
  value,
  error,
  touched,
  disabled = false,
  onChangeValue,
  onBlur,
}) => {
  const mapRef = useRef<MapView>(null);
  const [currentLocation, setCurrentLocation] = useState<LatLng | null>(null);
  const [region, setRegion] = useState<Region>({
    latitude: 37.78825,
    longitude: -122.4324,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });
  const [isCollecting, setIsCollecting] = useState(false);
  const [coordinates, setCoordinates] = useState<LatLng[]>([]);

  const geometryType = field.config?.geometryType || 'Point';

  // Get current location on mount
  useEffect(() => {
    getCurrentLocation();
  }, []);

  // Load existing geometry
  useEffect(() => {
    if (value && value.coordinates) {
      loadGeometry(value);
    }
  }, [value]);

  // Get current location
  const getCurrentLocation = () => {
    Geolocation.getCurrentPosition(
      position => {
        const location: LatLng = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setCurrentLocation(location);
        setRegion({
          ...location,
          latitudeDelta: 0.01,
          longitudeDelta: 0.01,
        });

        // Auto-set point if it's a Point field and no value exists
        if (geometryType === 'Point' && !value) {
          handlePointCapture(location);
        }
      },
      error => {
        console.error('Error getting location:', error);
        Alert.alert('Location Error', 'Failed to get current location');
      },
      {enableHighAccuracy: true, timeout: 15000, maximumAge: 10000},
    );
  };

  // Load existing geometry onto map
  const loadGeometry = (geometry: Geometry) => {
    if (geometry.type === 'Point') {
      const coords = {
        latitude: geometry.coordinates[1],
        longitude: geometry.coordinates[0],
      };
      setCoordinates([coords]);
      setRegion({
        ...coords,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      });
    } else if (geometry.type === 'LineString') {
      const coords = geometry.coordinates.map(c => ({
        latitude: c[1],
        longitude: c[0],
      }));
      setCoordinates(coords);
      if (coords.length > 0) {
        setRegion({
          ...coords[0],
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        });
      }
    } else if (geometry.type === 'Polygon') {
      // Use first ring
      const coords = geometry.coordinates[0].map(c => ({
        latitude: c[1],
        longitude: c[0],
      }));
      setCoordinates(coords);
      if (coords.length > 0) {
        setRegion({
          ...coords[0],
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        });
      }
    }
  };

  // Handle point capture
  const handlePointCapture = (location: LatLng) => {
    const point: Point = {
      type: 'Point',
      coordinates: [location.longitude, location.latitude],
    };
    setCoordinates([location]);
    onChangeValue(point);
  };

  // Handle map press for collecting coordinates
  const handleMapPress = (e: any) => {
    if (disabled || !isCollecting) return;

    const coordinate: LatLng = e.nativeEvent.coordinate;

    if (geometryType === 'Point') {
      handlePointCapture(coordinate);
      setIsCollecting(false);
    } else {
      setCoordinates([...coordinates, coordinate]);
    }
  };

  // Start collecting geometry
  const startCollecting = () => {
    setIsCollecting(true);
    setCoordinates([]);
    onChangeValue(null);
  };

  // Finish collecting geometry
  const finishCollecting = () => {
    if (coordinates.length === 0) {
      Alert.alert('Error', 'Please add at least one point');
      return;
    }

    if (geometryType === 'LineString') {
      if (coordinates.length < 2) {
        Alert.alert('Error', 'LineString requires at least 2 points');
        return;
      }
      const lineString: LineString = {
        type: 'LineString',
        coordinates: coordinates.map(c => [c.longitude, c.latitude]),
      };
      onChangeValue(lineString);
    } else if (geometryType === 'Polygon') {
      if (coordinates.length < 3) {
        Alert.alert('Error', 'Polygon requires at least 3 points');
        return;
      }
      // Close the polygon by adding first point at the end
      const closedCoords = [
        ...coordinates,
        coordinates[0],
      ].map(c => [c.longitude, c.latitude]);
      const polygon: Polygon = {
        type: 'Polygon',
        coordinates: [closedCoords],
      };
      onChangeValue(polygon);
    }

    setIsCollecting(false);
  };

  // Cancel collecting
  const cancelCollecting = () => {
    setIsCollecting(false);
    setCoordinates([]);
    if (value) {
      loadGeometry(value);
    }
  };

  // Clear geometry
  const clearGeometry = () => {
    Alert.alert('Clear Geometry', 'Are you sure you want to clear this geometry?', [
      {text: 'Cancel', style: 'cancel'},
      {
        text: 'Clear',
        style: 'destructive',
        onPress: () => {
          setCoordinates([]);
          onChangeValue(null);
        },
      },
    ]);
  };

  // Undo last point
  const undoLastPoint = () => {
    if (coordinates.length > 0) {
      setCoordinates(coordinates.slice(0, -1));
    }
  };

  return (
    <View style={styles.container}>
      {/* Label */}
      <Text variant="bodyMedium" style={styles.label}>
        {getFieldLabel(field)} ({geometryType})
      </Text>

      {/* Help Text */}
      {field.helpText && (
        <Text variant="bodySmall" style={styles.helpText}>
          {field.helpText}
        </Text>
      )}

      {/* Map */}
      <Surface style={styles.mapContainer} elevation={2}>
        <MapView
          ref={mapRef}
          style={styles.map}
          region={region}
          onRegionChangeComplete={setRegion}
          onPress={handleMapPress}
          showsUserLocation
          showsMyLocationButton>
          {/* Render Point */}
          {geometryType === 'Point' && coordinates.length > 0 && (
            <Marker coordinate={coordinates[0]} />
          )}

          {/* Render LineString */}
          {geometryType === 'LineString' && (
            <>
              {coordinates.map((coord, index) => (
                <Marker
                  key={index}
                  coordinate={coord}
                  pinColor={index === 0 ? 'green' : 'blue'}
                />
              ))}
              {coordinates.length > 1 && (
                <Polyline
                  coordinates={coordinates}
                  strokeColor="#2196F3"
                  strokeWidth={3}
                />
              )}
            </>
          )}

          {/* Render Polygon */}
          {geometryType === 'Polygon' && (
            <>
              {coordinates.map((coord, index) => (
                <Marker key={index} coordinate={coord} pinColor="blue" />
              ))}
              {coordinates.length > 2 && (
                <MapPolygon
                  coordinates={coordinates}
                  fillColor="rgba(33, 150, 243, 0.3)"
                  strokeColor="#2196F3"
                  strokeWidth={3}
                />
              )}
            </>
          )}
        </MapView>

        {/* Collecting Mode Overlay */}
        {isCollecting && (
          <View style={styles.collectingOverlay}>
            <Chip icon="map-marker" style={styles.collectingChip}>
              {geometryType === 'Point'
                ? 'Tap on map to place point'
                : `${coordinates.length} point${coordinates.length !== 1 ? 's' : ''}`}
            </Chip>
          </View>
        )}
      </Surface>

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        {!isCollecting && !value && (
          <Button
            mode="contained"
            icon="map-marker-plus"
            onPress={startCollecting}
            disabled={disabled}
            style={styles.button}>
            Collect {geometryType}
          </Button>
        )}

        {!isCollecting && value && (
          <>
            <Button
              mode="outlined"
              icon="pencil"
              onPress={startCollecting}
              disabled={disabled}
              style={styles.button}>
              Edit
            </Button>
            <Button
              mode="outlined"
              icon="delete"
              onPress={clearGeometry}
              disabled={disabled}
              style={styles.button}>
              Clear
            </Button>
          </>
        )}

        {isCollecting && geometryType !== 'Point' && (
          <>
            <Button
              mode="contained"
              icon="check"
              onPress={finishCollecting}
              disabled={coordinates.length < (geometryType === 'Polygon' ? 3 : 2)}
              style={styles.button}>
              Finish
            </Button>
            <Button
              mode="outlined"
              icon="undo"
              onPress={undoLastPoint}
              disabled={coordinates.length === 0}
              style={styles.button}>
              Undo
            </Button>
            <Button
              mode="outlined"
              icon="close"
              onPress={cancelCollecting}
              style={styles.button}>
              Cancel
            </Button>
          </>
        )}

        {currentLocation && (
          <IconButton
            icon="crosshairs-gps"
            size={24}
            mode="contained-tonal"
            onPress={getCurrentLocation}
          />
        )}
      </View>

      {/* Error Message */}
      {touched && error && (
        <Text variant="bodySmall" style={styles.errorText}>
          {error}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    marginBottom: 8,
    fontWeight: '500',
  },
  helpText: {
    marginBottom: 8,
    opacity: 0.7,
  },
  mapContainer: {
    height: 300,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 12,
  },
  map: {
    flex: 1,
  },
  collectingOverlay: {
    position: 'absolute',
    top: 16,
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  collectingChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
  },
  buttonContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  button: {
    flex: 1,
    minWidth: 100,
  },
  errorText: {
    color: '#c62828',
    marginTop: 4,
  },
});

export default MapField;
