/**
 * useFormMachine Hook
 * React hook for using the XState form machine
 */

import {useMemo} from 'react';
import {useMachine} from '@xstate/react';
import {FormDefinition, FormData} from '../types/form';
import {createFormMachine} from '../machines/formMachine';

export interface UseFormMachineOptions {
  definition: FormDefinition;
  initialData?: Partial<FormData>;
  onSubmit?: (data: FormData) => Promise<any>;
  autoSave?: boolean;
  autoSaveInterval?: number;
}

/**
 * Hook to use the form machine
 */
export const useFormMachine = ({
  definition,
  initialData,
  onSubmit,
  autoSave = false,
  autoSaveInterval = 30000,
}: UseFormMachineOptions) => {
  // Create the form machine (memoized to prevent recreation on re-renders)
  const formMachine = useMemo(
    () => createFormMachine(definition, initialData, onSubmit),
    [definition.id, definition.version], // Only recreate if form definition changes
  );

  // Use the machine with XState React
  const [state, send] = useMachine(formMachine);

  // Enable auto-save if requested
  useMemo(() => {
    if (autoSave) {
      send({type: 'ENABLE_AUTO_SAVE', interval: autoSaveInterval});
    }
  }, [autoSave, autoSaveInterval]);

  // Helper functions
  const changeField = (fieldId: string, value: any) => {
    send({type: 'CHANGE_FIELD', fieldId, value});
  };

  const blurField = (fieldId: string) => {
    send({type: 'BLUR_FIELD', fieldId});
  };

  const touchField = (fieldId: string) => {
    send({type: 'TOUCH_FIELD', fieldId});
  };

  const validate = () => {
    send({type: 'VALIDATE'});
  };

  const validateField = (fieldId: string) => {
    send({type: 'VALIDATE_FIELD', fieldId});
  };

  const submit = () => {
    send({type: 'SUBMIT'});
  };

  const retry = () => {
    send({type: 'RETRY'});
  };

  const reset = () => {
    send({type: 'RESET'});
  };

  const setData = (data: Partial<FormData>) => {
    send({type: 'SET_DATA', data});
  };

  const enableAutoSave = (interval?: number) => {
    send({type: 'ENABLE_AUTO_SAVE', interval});
  };

  const disableAutoSave = () => {
    send({type: 'DISABLE_AUTO_SAVE'});
  };

  // Get field state
  const getFieldState = (fieldId: string) => {
    return state.context.fieldStates[fieldId];
  };

  // Get field value
  const getFieldValue = (fieldId: string) => {
    return state.context.data[fieldId];
  };

  // Get field error
  const getFieldError = (fieldId: string) => {
    return state.context.fieldStates[fieldId]?.error;
  };

  // Check if field is touched
  const isFieldTouched = (fieldId: string) => {
    return state.context.touched[fieldId] || false;
  };

  // Check if field is hidden
  const isFieldHidden = (fieldId: string) => {
    return state.context.fieldStates[fieldId]?.hidden || false;
  };

  // Check if field is disabled
  const isFieldDisabled = (fieldId: string) => {
    return state.context.fieldStates[fieldId]?.disabled || false;
  };

  return {
    // State
    state: state.value,
    context: state.context,
    isIdle: state.matches('idle'),
    isEditing: state.matches('editing'),
    isValidating: state.matches('validating'),
    isSubmitting: state.matches('submitting'),
    isSuccess: state.matches('success'),
    isError: state.matches('error'),

    // Data
    data: state.context.data,
    errors: state.context.errors,
    touched: state.context.touched,
    isDirty: state.context.isDirty,
    isValid: state.context.isValid,
    fieldStates: state.context.fieldStates,
    submissionError: state.context.submissionError,
    submissionResult: state.context.submissionResult,

    // Actions
    changeField,
    blurField,
    touchField,
    validate,
    validateField,
    submit,
    retry,
    reset,
    setData,
    enableAutoSave,
    disableAutoSave,

    // Field helpers
    getFieldState,
    getFieldValue,
    getFieldError,
    isFieldTouched,
    isFieldHidden,
    isFieldDisabled,

    // Raw send for advanced usage
    send,
  };
};

export type FormMachineHook = ReturnType<typeof useFormMachine>;
