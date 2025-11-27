/**
 * ImageField Component
 * Form field for capturing/selecting single or multiple images
 */

import React, {useState} from 'react';
import {View, Image, StyleSheet, ScrollView, Alert} from 'react-native';
import {Text, Button, Surface, IconButton} from 'react-native-paper';
import {
  launchCamera,
  launchImageLibrary,
  ImagePickerResponse,
  Asset,
} from 'react-native-image-picker';
import {FormField, MediaFile} from '../../types/form';
import {getFieldLabel} from '../../utils/formUtils';

export interface ImageFieldProps {
  field: FormField;
  value: MediaFile | MediaFile[] | null | undefined;
  error?: string;
  touched?: boolean;
  disabled?: boolean;
  onChangeValue: (value: MediaFile | MediaFile[] | null) => void;
  onBlur?: () => void;
}

/**
 * ImageField Component
 */
const ImageField: React.FC<ImageFieldProps> = ({
  field,
  value,
  error,
  touched,
  disabled = false,
  onChangeValue,
  onBlur,
}) => {
  const [isPickerVisible, setPickerVisible] = useState(false);

  const isMultiple = field.type === 'IMAGES' || field.config?.multiple;
  const maxFiles = field.config?.maxFiles || (isMultiple ? 10 : 1);
  const quality = field.config?.quality || 0.8;
  const allowCamera = field.config?.allowCamera !== false;
  const allowGallery = field.config?.allowGallery !== false;

  // Get current images as array
  const currentImages: MediaFile[] = Array.isArray(value)
    ? value
    : value
    ? [value]
    : [];

  // Handle image picker response
  const handleImageResponse = (response: ImagePickerResponse) => {
    if (response.didCancel) {
      return;
    }

    if (response.errorCode) {
      Alert.alert('Error', response.errorMessage || 'Failed to pick image');
      return;
    }

    if (response.assets && response.assets.length > 0) {
      const newImages: MediaFile[] = response.assets.map((asset: Asset) => ({
        uri: asset.uri || '',
        fileName: asset.fileName,
        fileSize: asset.fileSize,
        type: asset.type,
        width: asset.width,
        height: asset.height,
        timestamp: new Date(),
      }));

      if (isMultiple) {
        const updatedImages = [...currentImages, ...newImages].slice(
          0,
          maxFiles,
        );
        onChangeValue(updatedImages);
      } else {
        onChangeValue(newImages[0]);
      }
    }
  };

  // Launch camera
  const handleCamera = async () => {
    const options = {
      mediaType: 'photo' as const,
      quality: quality,
      saveToPhotos: true,
    };

    try {
      const response = await launchCamera(options);
      handleImageResponse(response);
    } catch (error) {
      Alert.alert('Error', 'Failed to launch camera');
    }
  };

  // Launch gallery
  const handleGallery = async () => {
    const options = {
      mediaType: 'photo' as const,
      quality: quality,
      selectionLimit: isMultiple ? maxFiles - currentImages.length : 1,
    };

    try {
      const response = await launchImageLibrary(options);
      handleImageResponse(response);
    } catch (error) {
      Alert.alert('Error', 'Failed to open gallery');
    }
  };

  // Show picker options
  const showPicker = () => {
    const buttons: any[] = [];

    if (allowCamera) {
      buttons.push({
        text: 'Take Photo',
        onPress: handleCamera,
      });
    }

    if (allowGallery) {
      buttons.push({
        text: 'Choose from Gallery',
        onPress: handleGallery,
      });
    }

    buttons.push({
      text: 'Cancel',
      style: 'cancel',
    });

    Alert.alert('Select Image', 'Choose an option', buttons);
  };

  // Remove image
  const removeImage = (index: number) => {
    if (isMultiple) {
      const updatedImages = currentImages.filter((_, i) => i !== index);
      onChangeValue(updatedImages.length > 0 ? updatedImages : null);
    } else {
      onChangeValue(null);
    }
  };

  // Check if can add more images
  const canAddMore = isMultiple && currentImages.length < maxFiles;

  return (
    <View style={styles.container}>
      {/* Label */}
      <Text variant="bodyMedium" style={styles.label}>
        {getFieldLabel(field)}
      </Text>

      {/* Help Text */}
      {field.helpText && (
        <Text variant="bodySmall" style={styles.helpText}>
          {field.helpText}
        </Text>
      )}

      {/* Images Display */}
      {currentImages.length > 0 && (
        <ScrollView
          horizontal
          style={styles.imagesContainer}
          contentContainerStyle={styles.imagesContent}>
          {currentImages.map((image, index) => (
            <Surface key={index} style={styles.imageWrapper} elevation={2}>
              <Image
                source={{uri: image.uri}}
                style={styles.image}
                resizeMode="cover"
              />
              {!disabled && (
                <IconButton
                  icon="close-circle"
                  size={24}
                  iconColor="#fff"
                  style={styles.removeButton}
                  onPress={() => removeImage(index)}
                />
              )}
            </Surface>
          ))}
        </ScrollView>
      )}

      {/* Add Image Button */}
      {(!isMultiple && currentImages.length === 0) || canAddMore ? (
        <Button
          mode="outlined"
          icon="camera"
          onPress={showPicker}
          disabled={disabled}
          style={styles.addButton}>
          {currentImages.length === 0
            ? isMultiple
              ? 'Add Images'
              : 'Add Image'
            : 'Add More'}
        </Button>
      ) : null}

      {/* Image count for multiple */}
      {isMultiple && currentImages.length > 0 && (
        <Text variant="bodySmall" style={styles.countText}>
          {currentImages.length} / {maxFiles} images
        </Text>
      )}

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
  imagesContainer: {
    marginBottom: 12,
  },
  imagesContent: {
    gap: 12,
  },
  imageWrapper: {
    width: 120,
    height: 120,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  removeButton: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  addButton: {
    marginBottom: 8,
  },
  countText: {
    opacity: 0.7,
  },
  errorText: {
    color: '#c62828',
    marginTop: 4,
  },
});

export default ImageField;
