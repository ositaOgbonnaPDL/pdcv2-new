/**
 * Form Screen
 * Dynamic form data collection screen with task submission
 */

import React, {useState, useEffect} from 'react';
import {View, StyleSheet, Alert, ScrollView} from 'react-native';
import {Text, Button, Surface, ActivityIndicator, ProgressBar} from 'react-native-paper';
import {useNavigation, useRoute} from '@react-navigation/native';
import Geolocation from 'react-native-geolocation-service';

import {FormRenderer} from '../components/Form';
import {Screen} from '../components';
import {FormDefinition, FormData, Geometry, Point} from '../types/form';
import {Project, Asset} from '../types/task';
import {useTaskStore} from '../stores/taskStore';
import {processTask} from '../services/taskService';
import {nanoid} from 'nanoid/non-secure';

const FormScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const taskStore = useTaskStore();

  const project = route.params?.project as Project;

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitProgress, setSubmitProgress] = useState(0);
  const [submitStatus, setSubmitStatus] = useState('');
  const [currentLocation, setCurrentLocation] = useState<Point | null>(null);
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);

  // Get current location if project requires geometry
  useEffect(() => {
    if (project?.feature) {
      getCurrentLocation();
    }
  }, [project]);

  const getCurrentLocation = () => {
    setIsLoadingLocation(true);
    Geolocation.getCurrentPosition(
      (position) => {
        const point: Point = {
          type: 'Point',
          coordinates: [position.coords.longitude, position.coords.latitude],
        };
        setCurrentLocation(point);
        setIsLoadingLocation(false);
      },
      (error) => {
        console.error('Error getting location:', error);
        Alert.alert('Location Error', 'Failed to get current location');
        setIsLoadingLocation(false);
      },
      {enableHighAccuracy: true, timeout: 15000, maximumAge: 10000},
    );
  };

  // Handle form submission
  const handleFormSubmit = async (formData: FormData) => {
    try {
      setIsSubmitting(true);
      setSubmitProgress(0);
      setSubmitStatus('Preparing submission...');

      // Separate assets from regular data
      const data: Record<string, any> = {};
      const assets: Record<string, Asset> = {};

      Object.entries(formData).forEach(([key, value]) => {
        // Check if value is a MediaFile or array of MediaFiles
        if (value && typeof value === 'object') {
          if ('uri' in value && 'fileName' in value) {
            // Single media file
            const asset: Asset = {
              id: nanoid(10),
              uri: value.uri,
              fileName: value.fileName,
              fileSize: value.fileSize,
              type: value.type,
              width: value.width,
              height: value.height,
              duration: value.duration,
              timestamp: value.timestamp || new Date(),
              state: 'PENDING',
              progress: 0,
              projectId: project.id,
              client: project.client,
            };
            assets[key] = asset;
          } else if (Array.isArray(value) && value.length > 0 && 'uri' in value[0]) {
            // Multiple media files
            value.forEach((file, index) => {
              const asset: Asset = {
                id: nanoid(10),
                uri: file.uri,
                fileName: file.fileName,
                fileSize: file.fileSize,
                type: file.type,
                width: file.width,
                height: file.height,
                duration: file.duration,
                timestamp: file.timestamp || new Date(),
                state: 'PENDING',
                progress: 0,
                projectId: project.id,
                client: project.client,
              };
              assets[`${key}_${index}`] = asset;
            });
          } else {
            data[key] = value;
          }
        } else {
          data[key] = value;
        }
      });

      // Determine geometry (use captured location or form map field data)
      let geometry: Geometry | undefined;
      if (project.feature === 'POINT') {
        // Use current location for point projects
        geometry = currentLocation || undefined;
      } else if (project.feature === 'POLYGON' || project.feature === 'LINESTRING') {
        // Geometry should be in the form data from MapField
        // Look for geometry field in data
        const geometryField = Object.entries(data).find(
          ([key, value]) => value && typeof value === 'object' && 'type' in value && 'coordinates' in value,
        );
        if (geometryField) {
          geometry = geometryField[1] as Geometry;
          delete data[geometryField[0]]; // Remove from data as it's in geometry
        }
      }

      // Create task
      const taskId = await taskStore.addTask({
        projectId: project.id,
        client: project.client,
        formId: project.form?.id || 'default',
        formVersion: project.form?.version || '1.0',
        isMocked: false,
        collectedOn: new Date(),
        data,
        assets,
        geometry,
      });

      setSubmitStatus('Uploading data...');
      setSubmitProgress(20);

      // Process task (upload assets and submit data)
      await processTask(taskId, (status, progress) => {
        setSubmitStatus(status);
        if (progress !== undefined) {
          setSubmitProgress(progress);
        }
      });

      setSubmitProgress(100);
      setSubmitStatus('Complete!');

      // Show success message
      Alert.alert(
        'Success',
        'Data submitted successfully!',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ],
      );
    } catch (error: any) {
      console.error('Form submission error:', error);
      Alert.alert(
        'Submission Error',
        error.message || 'Failed to submit form data. Data has been saved locally and will be uploaded when connection is available.',
        [
          {
            text: 'OK',
            onPress: () => navigation.goBack(),
          },
        ],
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Mock form definition - in real app, this would come from project.form
  const formDefinition: FormDefinition = project?.form || {
    id: 'default-form',
    name: project?.name || 'Data Collection Form',
    version: '1.0',
    description: project?.description,
    sections: [
      {
        id: 'section1',
        title: 'Basic Information',
        fields: [
          {
            id: 'name',
            name: 'name',
            label: 'Name',
            type: 'TEXT',
            required: true,
            placeholder: 'Enter name',
          },
          {
            id: 'description',
            name: 'description',
            label: 'Description',
            type: 'TEXTAREA',
            placeholder: 'Enter description',
            config: {multiline: true, numberOfLines: 4},
          },
        ],
      },
      {
        id: 'section2',
        title: 'Media',
        fields: [
          {
            id: 'photos',
            name: 'photos',
            label: 'Photos',
            type: 'IMAGES',
            config: {maxFiles: 5},
          },
          {
            id: 'audio',
            name: 'audio',
            label: 'Audio Note',
            type: 'AUDIO',
          },
        ],
      },
    ],
  };

  // Add geometry field if project has feature requirement
  if (project?.feature && project.feature !== 'POINT') {
    formDefinition.sections.push({
      id: 'location',
      title: 'Location',
      fields: [
        {
          id: 'geometry',
          name: 'geometry',
          label: 'Capture Location',
          type: project.feature,
          required: true,
          config: {
            geometryType: project.feature,
          },
        },
      ],
    });
  }

  if (!project) {
    return (
      <Screen>
        <View style={styles.centerContainer}>
          <Text variant="headlineMedium">No Project Selected</Text>
        </View>
      </Screen>
    );
  }

  return (
    <Screen style={{padding: 0}}>
      {isLoadingLocation && (
        <Surface style={styles.locationBanner}>
          <ActivityIndicator size="small" />
          <Text variant="bodyMedium" style={{marginLeft: 8}}>
            Getting location...
          </Text>
        </Surface>
      )}

      {project.feature === 'POINT' && currentLocation && (
        <Surface style={styles.locationBanner}>
          <Text variant="bodySmall">
            Location: {currentLocation.coordinates[1].toFixed(6)}, {currentLocation.coordinates[0].toFixed(6)}
          </Text>
          <Button mode="text" onPress={getCurrentLocation}>
            Refresh
          </Button>
        </Surface>
      )}

      {isSubmitting ? (
        <View style={styles.uploadingContainer}>
          <Surface style={styles.uploadCard} elevation={3}>
            <Text variant="headlineSmall" style={styles.uploadTitle}>
              Submitting Data
            </Text>
            <ActivityIndicator size="large" style={styles.uploadSpinner} />
            <Text variant="bodyMedium" style={styles.uploadStatus}>
              {submitStatus}
            </Text>
            <ProgressBar progress={submitProgress / 100} style={styles.progressBar} />
            <Text variant="bodySmall" style={styles.uploadPercentage}>
              {submitProgress}%
            </Text>
          </Surface>
        </View>
      ) : (
        <FormRenderer
          definition={formDefinition}
          onSubmit={handleFormSubmit}
          submitButtonText="Submit Data"
          showResetButton={true}
        />
      )}
    </Screen>
  );
};

const styles = StyleSheet.create({
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  locationBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    backgroundColor: '#e3f2fd',
  },
  uploadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  uploadCard: {
    padding: 32,
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    alignItems: 'center',
  },
  uploadTitle: {
    marginBottom: 24,
    fontWeight: '600',
  },
  uploadSpinner: {
    marginVertical: 20,
  },
  uploadStatus: {
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  progressBar: {
    width: '100%',
    marginVertical: 16,
    height: 8,
    borderRadius: 4,
  },
  uploadPercentage: {
    marginTop: 8,
    opacity: 0.7,
  },
});

export default FormScreen;
