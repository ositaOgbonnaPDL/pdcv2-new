/**
 * Map Screen
 * Displays collected data on a map with markers and geometry
 */

import React, {useState, useEffect, useRef} from 'react';
import {View, StyleSheet, Alert} from 'react-native';
import {Text, FAB, Surface, Chip} from 'react-native-paper';
import {useRoute, useNavigation} from '@react-navigation/native';
import MapView, {
  Marker,
  Polyline,
  Polygon as MapPolygon,
  Region,
  PROVIDER_GOOGLE,
} from 'react-native-maps';
import Geolocation from 'react-native-geolocation-service';

import {Screen} from '../components';
import {useTaskStore} from '../stores/taskStore';
import {Task} from '../types/task';
import {Point, Polygon, LineString} from '../types/form';

const MapScreen = () => {
  const route = useRoute<any>();
  const navigation = useNavigation<any>();
  const mapRef = useRef<MapView>(null);
  const taskStore = useTaskStore();

  const projectId = route.params?.projectId;

  const [region, setRegion] = useState<Region>({
    latitude: 37.78825,
    longitude: -122.4324,
    latitudeDelta: 0.0922,
    longitudeDelta: 0.0421,
  });
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  useEffect(() => {
    // Load tasks for this project
    const allTasks = Object.values(taskStore.tasks);
    const projectTasks = projectId
      ? allTasks.filter(task => task.projectId === projectId && task.geometry)
      : allTasks.filter(task => task.geometry);

    setTasks(projectTasks);

    // Center map on tasks
    if (projectTasks.length > 0) {
      centerMapOnTasks(projectTasks);
    } else {
      // Get current location
      getCurrentLocation();
    }
  }, [projectId, taskStore.tasks]);

  const getCurrentLocation = () => {
    Geolocation.getCurrentPosition(
      position => {
        setRegion({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          latitudeDelta: 0.05,
          longitudeDelta: 0.05,
        });
      },
      error => {
        console.error('Error getting location:', error);
      },
      {enableHighAccuracy: true, timeout: 15000, maximumAge: 10000},
    );
  };

  const centerMapOnTasks = (taskList: Task[]) => {
    if (taskList.length === 0) return;

    // Calculate bounds of all geometries
    let minLat = 90;
    let maxLat = -90;
    let minLng = 180;
    let maxLng = -180;

    taskList.forEach(task => {
      if (!task.geometry) return;

      if (task.geometry.type === 'Point') {
        const point = task.geometry as Point;
        const [lng, lat] = point.coordinates;
        minLat = Math.min(minLat, lat);
        maxLat = Math.max(maxLat, lat);
        minLng = Math.min(minLng, lng);
        maxLng = Math.max(maxLng, lng);
      } else if (task.geometry.type === 'LineString') {
        const line = task.geometry as LineString;
        line.coordinates.forEach(([lng, lat]) => {
          minLat = Math.min(minLat, lat);
          maxLat = Math.max(maxLat, lat);
          minLng = Math.min(minLng, lng);
          maxLng = Math.max(maxLng, lng);
        });
      } else if (task.geometry.type === 'Polygon') {
        const polygon = task.geometry as Polygon;
        polygon.coordinates[0].forEach(([lng, lat]) => {
          minLat = Math.min(minLat, lat);
          maxLat = Math.max(maxLat, lat);
          minLng = Math.min(minLng, lng);
          maxLng = Math.max(maxLng, lng);
        });
      }
    });

    // Add padding
    const latDelta = (maxLat - minLat) * 1.5 || 0.05;
    const lngDelta = (maxLng - minLng) * 1.5 || 0.05;

    const centerRegion: Region = {
      latitude: (minLat + maxLat) / 2,
      longitude: (minLng + maxLng) / 2,
      latitudeDelta: Math.max(latDelta, 0.01),
      longitudeDelta: Math.max(lngDelta, 0.01),
    };

    setRegion(centerRegion);

    // Animate map to fit all markers
    setTimeout(() => {
      mapRef.current?.animateToRegion(centerRegion, 1000);
    }, 100);
  };

  const renderGeometry = (task: Task, index: number) => {
    if (!task.geometry) return null;

    const color = task.state === 'DONE' ? '#4CAF50' : task.state === 'ERROR' ? '#F44336' : '#2196F3';

    if (task.geometry.type === 'Point') {
      const point = task.geometry as Point;
      const [lng, lat] = point.coordinates;

      return (
        <Marker
          key={`point-${task.id}`}
          coordinate={{latitude: lat, longitude: lng}}
          pinColor={color}
          onPress={() => setSelectedTask(task)}>
          <View style={[styles.marker, {backgroundColor: color}]}>
            <Text style={styles.markerText}>{index + 1}</Text>
          </View>
        </Marker>
      );
    } else if (task.geometry.type === 'LineString') {
      const line = task.geometry as LineString;
      const coordinates = line.coordinates.map(([lng, lat]) => ({
        latitude: lat,
        longitude: lng,
      }));

      return (
        <React.Fragment key={`line-${task.id}`}>
          <Polyline
            coordinates={coordinates}
            strokeColor={color}
            strokeWidth={3}
            onPress={() => setSelectedTask(task)}
          />
          {coordinates.map((coord, i) => (
            <Marker
              key={`line-marker-${task.id}-${i}`}
              coordinate={coord}
              pinColor={i === 0 ? 'green' : color}
            />
          ))}
        </React.Fragment>
      );
    } else if (task.geometry.type === 'Polygon') {
      const polygon = task.geometry as Polygon;
      const coordinates = polygon.coordinates[0].map(([lng, lat]) => ({
        latitude: lat,
        longitude: lng,
      }));

      return (
        <React.Fragment key={`polygon-${task.id}`}>
          <MapPolygon
            coordinates={coordinates}
            fillColor={`${color}40`}
            strokeColor={color}
            strokeWidth={3}
            onPress={() => setSelectedTask(task)}
          />
          {coordinates.slice(0, -1).map((coord, i) => (
            <Marker
              key={`polygon-marker-${task.id}-${i}`}
              coordinate={coord}
              pinColor={color}
            />
          ))}
        </React.Fragment>
      );
    }

    return null;
  };

  const getStatusColor = (state: string) => {
    switch (state) {
      case 'DONE':
        return '#4CAF50';
      case 'ERROR':
        return '#F44336';
      case 'UPLOADING':
        return '#FF9800';
      default:
        return '#2196F3';
    }
  };

  const getStatusLabel = (state: string) => {
    switch (state) {
      case 'DONE':
        return 'Uploaded';
      case 'ERROR':
        return 'Failed';
      case 'UPLOADING':
        return 'Uploading';
      default:
        return 'Pending';
    }
  };

  return (
    <Screen style={{padding: 0}}>
      <View style={styles.container}>
        <MapView
          ref={mapRef}
          provider={PROVIDER_GOOGLE}
          style={styles.map}
          region={region}
          showsUserLocation
          showsMyLocationButton
          onRegionChangeComplete={setRegion}>
          {tasks.map((task, index) => renderGeometry(task, index))}
        </MapView>

        {/* Selected task info */}
        {selectedTask && (
          <Surface style={styles.infoCard} elevation={4}>
            <View style={styles.infoHeader}>
              <Text variant="titleMedium">Data Point #{tasks.indexOf(selectedTask) + 1}</Text>
              <FAB
                icon="close"
                size="small"
                style={styles.closeButton}
                onPress={() => setSelectedTask(null)}
              />
            </View>

            <Chip
              icon="circle"
              style={[styles.statusChip, {backgroundColor: getStatusColor(selectedTask.state)}]}
              textStyle={{color: 'white'}}>
              {getStatusLabel(selectedTask.state)}
            </Chip>

            <Text variant="bodyMedium" style={styles.infoText}>
              Collected: {new Date(selectedTask.collectedOn).toLocaleString()}
            </Text>

            {selectedTask.geometry && (
              <Text variant="bodySmall" style={styles.infoText}>
                Type: {selectedTask.geometry.type}
              </Text>
            )}

            {Object.keys(selectedTask.data).length > 0 && (
              <View style={styles.dataPreview}>
                <Text variant="bodySmall" style={styles.dataLabel}>
                  Data Fields:
                </Text>
                {Object.entries(selectedTask.data).slice(0, 3).map(([key, value]) => (
                  <Text key={key} variant="bodySmall" style={styles.dataItem}>
                    • {key}: {String(value).substring(0, 30)}
                    {String(value).length > 30 ? '...' : ''}
                  </Text>
                ))}
                {Object.keys(selectedTask.data).length > 3 && (
                  <Text variant="bodySmall" style={styles.dataItem}>
                    + {Object.keys(selectedTask.data).length - 3} more fields
                  </Text>
                )}
              </View>
            )}
          </Surface>
        )}

        {/* Summary chip */}
        {tasks.length > 0 && !selectedTask && (
          <Surface style={styles.summaryChip} elevation={2}>
            <Text variant="bodyMedium">
              {tasks.length} data point{tasks.length !== 1 ? 's' : ''} collected
            </Text>
          </Surface>
        )}

        {/* No data message */}
        {tasks.length === 0 && (
          <Surface style={styles.noDataCard} elevation={2}>
            <Text variant="titleMedium" style={styles.noDataTitle}>
              No Data on Map
            </Text>
            <Text variant="bodyMedium" style={styles.noDataText}>
              Collect data with location to see it on the map
            </Text>
          </Surface>
        )}

        {/* Recenter button */}
        {tasks.length > 0 && (
          <FAB
            icon="crosshairs-gps"
            style={styles.recenterButton}
            onPress={() => centerMapOnTasks(tasks)}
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
  marker: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'white',
  },
  markerText: {
    color: 'white',
    fontWeight: 'bold',
    fontSize: 12,
  },
  infoCard: {
    position: 'absolute',
    bottom: 20,
    left: 20,
    right: 20,
    padding: 16,
    borderRadius: 12,
    backgroundColor: 'white',
  },
  infoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  closeButton: {
    backgroundColor: 'transparent',
  },
  statusChip: {
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  infoText: {
    marginBottom: 4,
  },
  dataPreview: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  dataLabel: {
    fontWeight: '600',
    marginBottom: 4,
  },
  dataItem: {
    marginLeft: 8,
    opacity: 0.7,
  },
  summaryChip: {
    position: 'absolute',
    top: 20,
    alignSelf: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: 'white',
  },
  noDataCard: {
    position: 'absolute',
    top: '40%',
    alignSelf: 'center',
    padding: 24,
    borderRadius: 12,
    backgroundColor: 'white',
    alignItems: 'center',
  },
  noDataTitle: {
    marginBottom: 8,
    fontWeight: '600',
  },
  noDataText: {
    opacity: 0.7,
    textAlign: 'center',
  },
  recenterButton: {
    position: 'absolute',
    bottom: 20,
    right: 20,
  },
});

export default MapScreen;
