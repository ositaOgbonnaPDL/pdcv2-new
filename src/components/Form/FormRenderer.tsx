/**
 * FormRenderer Component
 * Dynamically renders a form based on FormDefinition using XState machine
 */

import React from 'react';
import {View, ScrollView, StyleSheet} from 'react-native';
import {Text, Button, ActivityIndicator, Surface} from 'react-native-paper';
import {
  useFormMachine,
  UseFormMachineOptions,
} from '../../hooks/useFormMachine';
import {FormField as FormFieldType, FieldType} from '../../types/form';
import {sortSectionsByOrder, sortFieldsByOrder} from '../../utils/formUtils';

// Import field components
import TextField from './TextField';
import SelectField from './SelectField';
import DateField from './DateField';
import CheckboxField from './CheckboxField';
import ImageField from './ImageField';
import AudioField from './AudioField';
import MapField from './MapField';

export interface FormRendererProps extends UseFormMachineOptions {
  onSuccess?: (result: any) => void;
  onError?: (error: string) => void;
  submitButtonText?: string;
  showResetButton?: boolean;
  resetButtonText?: string;
}

/**
 * FormRenderer - Main component for rendering dynamic forms
 */
export const FormRenderer: React.FC<FormRendererProps> = ({
  definition,
  initialData,
  onSubmit,
  onSuccess,
  onError,
  autoSave = false,
  autoSaveInterval = 30000,
  submitButtonText = 'Submit',
  showResetButton = true,
  resetButtonText = 'Reset',
}) => {
  const form = useFormMachine({
    definition,
    initialData,
    onSubmit,
    autoSave,
    autoSaveInterval,
  });

  // Handle success state
  React.useEffect(() => {
    if (form.isSuccess && onSuccess) {
      onSuccess(form.submissionResult);
    }
  }, [form.isSuccess, form.submissionResult]);

  // Handle error state
  React.useEffect(() => {
    if (form.isError && onError && form.submissionError) {
      onError(form.submissionError);
    }
  }, [form.isError, form.submissionError]);

  // Render a single field based on its type
  const renderField = (field: FormFieldType) => {
    const fieldState = form.getFieldState(field.id);

    // Don't render hidden fields
    if (fieldState?.hidden) {
      return null;
    }

    const commonProps = {
      field,
      value: form.getFieldValue(field.id),
      error: form.getFieldError(field.id),
      touched: form.isFieldTouched(field.id),
      disabled: fieldState?.disabled || form.isSubmitting,
      onChangeValue: (value: any) => form.changeField(field.id, value),
      onBlur: () => form.blurField(field.id),
    };

    switch (field.type) {
      case 'TEXT':
      case 'EMAIL':
      case 'PHONE':
      case 'NUMBER':
      case 'TEXTAREA':
        return <TextField key={field.id} {...commonProps} />;

      case 'SELECT':
      case 'RADIO':
        return <SelectField key={field.id} {...commonProps} />;

      case 'DATE':
      case 'TIME':
      case 'DATETIME':
        return <DateField key={field.id} {...commonProps} />;

      case 'CHECKBOX':
      case 'MULTISELECT':
        return <CheckboxField key={field.id} {...commonProps} />;

      case 'IMAGE':
      case 'IMAGES':
        return <ImageField key={field.id} {...commonProps} />;

      case 'AUDIO':
        return <AudioField key={field.id} {...commonProps} />;

      case 'POINT':
      case 'POLYGON':
      case 'LINESTRING':
        return <MapField key={field.id} {...commonProps} />;

      // TODO: Implement signature, barcode, QR fields
      case 'SIGNATURE':
      case 'BARCODE':
      case 'QR':
        return (
          <View key={field.id} style={styles.fieldContainer}>
            <Text variant="bodyMedium" style={styles.placeholderText}>
              {field.label} ({field.type} - Coming soon)
            </Text>
          </View>
        );

      default:
        return null;
    }
  };

  // Render a form section
  const renderSection = (section: any) => {
    const sortedFields = sortFieldsByOrder(section.fields);

    return (
      <Surface key={section.id} style={styles.section} elevation={1}>
        {section.title && (
          <Text variant="titleMedium" style={styles.sectionTitle}>
            {section.title}
          </Text>
        )}
        {section.description && (
          <Text variant="bodySmall" style={styles.sectionDescription}>
            {section.description}
          </Text>
        )}
        <View style={styles.fieldsContainer}>
          {sortedFields.map(renderField)}
        </View>
      </Surface>
    );
  };

  const sortedSections = sortSectionsByOrder(definition.sections);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}>
      {/* Form Title */}
      {definition.name && (
        <Text variant="headlineMedium" style={styles.formTitle}>
          {definition.name}
        </Text>
      )}
      {definition.description && (
        <Text variant="bodyMedium" style={styles.formDescription}>
          {definition.description}
        </Text>
      )}

      {/* Render Sections */}
      {sortedSections.map(renderSection)}

      {/* Form-level Errors */}
      {form.errors.length > 0 && (
        <Surface style={styles.errorContainer} elevation={1}>
          <Text variant="titleSmall" style={styles.errorTitle}>
            Please fix the following errors:
          </Text>
          {form.errors.map((error, index) => (
            <Text key={index} variant="bodySmall" style={styles.errorText}>
              • {error.message}
            </Text>
          ))}
        </Surface>
      )}

      {/* Submission Error */}
      {form.submissionError && (
        <Surface style={styles.errorContainer} elevation={1}>
          <Text variant="bodyMedium" style={styles.errorText}>
            {form.submissionError}
          </Text>
        </Surface>
      )}

      {/* Success Message */}
      {form.isSuccess && (
        <Surface style={styles.successContainer} elevation={1}>
          <Text variant="bodyMedium" style={styles.successText}>
            Form submitted successfully!
          </Text>
        </Surface>
      )}

      {/* Action Buttons */}
      <View style={styles.buttonContainer}>
        <Button
          mode="contained"
          onPress={form.submit}
          disabled={form.isSubmitting || form.isSuccess}
          loading={form.isSubmitting}
          style={styles.submitButton}>
          {submitButtonText}
        </Button>

        {showResetButton && (
          <Button
            mode="outlined"
            onPress={form.reset}
            disabled={form.isSubmitting}
            style={styles.resetButton}>
            {resetButtonText}
          </Button>
        )}

        {form.isError && (
          <Button
            mode="outlined"
            onPress={form.retry}
            disabled={form.isSubmitting}
            style={styles.retryButton}>
            Retry
          </Button>
        )}
      </View>

      {/* Loading Indicator */}
      {form.isSubmitting && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" />
          <Text variant="bodyMedium" style={styles.loadingText}>
            Submitting...
          </Text>
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  formTitle: {
    marginBottom: 8,
    fontWeight: 'bold',
  },
  formDescription: {
    marginBottom: 16,
    opacity: 0.7,
  },
  section: {
    marginBottom: 16,
    padding: 16,
    borderRadius: 8,
  },
  sectionTitle: {
    marginBottom: 8,
    fontWeight: '600',
  },
  sectionDescription: {
    marginBottom: 12,
    opacity: 0.7,
  },
  fieldsContainer: {
    gap: 12,
  },
  fieldContainer: {
    marginBottom: 12,
  },
  placeholderText: {
    fontStyle: 'italic',
    opacity: 0.5,
  },
  errorContainer: {
    backgroundColor: '#ffebee',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  errorTitle: {
    color: '#c62828',
    fontWeight: '600',
    marginBottom: 8,
  },
  errorText: {
    color: '#c62828',
    marginBottom: 4,
  },
  successContainer: {
    backgroundColor: '#e8f5e9',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  successText: {
    color: '#2e7d32',
    fontWeight: '500',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  submitButton: {
    flex: 1,
  },
  resetButton: {
    flex: 1,
  },
  retryButton: {
    flex: 1,
  },
  loadingContainer: {
    alignItems: 'center',
    marginTop: 16,
  },
  loadingText: {
    marginTop: 8,
  },
});

export default FormRenderer;
