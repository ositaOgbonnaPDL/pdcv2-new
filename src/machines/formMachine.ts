/**
 * Form State Machine
 * XState machine for managing dynamic form state, validation, and dependencies
 */

import {createMachine, assign, spawn, ActorRefFrom} from 'xstate';
import {
  FormDefinition,
  FormData,
  FormValidationError,
  FormField,
  FieldState,
  FormSubmission,
} from '../types/form';
import {
  getAllFields,
  initializeFormData,
  isFieldHidden,
  isFieldDisabled,
  evaluateDependency,
  calculateFieldValue,
} from '../utils/formUtils';
import {validateField} from '../utils/validationUtils';

/**
 * Form machine context
 */
export interface FormContext {
  definition: FormDefinition;
  data: FormData;
  errors: FormValidationError[];
  touched: Record<string, boolean>;
  isDirty: boolean;
  isValid: boolean;
  fieldStates: Record<string, FieldState>;
  submissionError?: string;
  submissionResult?: any;
  autoSaveEnabled: boolean;
  autoSaveInterval?: number;
}

/**
 * Form machine events
 */
export type FormEvent =
  | {type: 'CHANGE_FIELD'; fieldId: string; value: any}
  | {type: 'BLUR_FIELD'; fieldId: string}
  | {type: 'TOUCH_FIELD'; fieldId: string}
  | {type: 'VALIDATE'}
  | {type: 'VALIDATE_FIELD'; fieldId: string}
  | {type: 'SUBMIT'}
  | {type: 'RETRY'}
  | {type: 'RESET'}
  | {type: 'SET_DATA'; data: FormData}
  | {type: 'AUTO_SAVE'}
  | {type: 'ENABLE_AUTO_SAVE'; interval?: number}
  | {type: 'DISABLE_AUTO_SAVE'};

/**
 * Form machine states
 */
export type FormState =
  | {value: 'idle'; context: FormContext}
  | {value: 'editing'; context: FormContext}
  | {value: 'validating'; context: FormContext}
  | {value: 'submitting'; context: FormContext}
  | {value: 'success'; context: FormContext}
  | {value: 'error'; context: FormContext};

/**
 * Create form machine
 */
export const createFormMachine = (
  definition: FormDefinition,
  initialData?: Partial<FormData>,
  onSubmit?: (data: FormData) => Promise<any>,
) => {
  return createMachine<FormContext, FormEvent, FormState>(
    {
      id: `form-${definition.id}`,
      initial: 'idle',
      context: {
        definition,
        data: {
          ...initializeFormData(definition),
          ...initialData,
        },
        errors: [],
        touched: {},
        isDirty: false,
        isValid: true,
        fieldStates: {},
        autoSaveEnabled: false,
      },
      on: {
        CHANGE_FIELD: {
          actions: ['updateFieldValue', 'updateDependencies', 'validateIfTouched'],
          target: 'editing',
        },
        BLUR_FIELD: {
          actions: ['touchField', 'validateField'],
        },
        TOUCH_FIELD: {
          actions: 'touchField',
        },
        SET_DATA: {
          actions: 'setData',
        },
        RESET: {
          actions: 'resetForm',
          target: 'idle',
        },
        ENABLE_AUTO_SAVE: {
          actions: 'enableAutoSave',
        },
        DISABLE_AUTO_SAVE: {
          actions: 'disableAutoSave',
        },
      },
      states: {
        idle: {
          entry: 'initializeFieldStates',
          on: {
            VALIDATE: 'validating',
            SUBMIT: 'validating',
          },
        },
        editing: {
          entry: 'setDirty',
          on: {
            VALIDATE: 'validating',
            SUBMIT: 'validating',
            AUTO_SAVE: {
              target: 'validating',
              cond: 'autoSaveEnabled',
            },
          },
          after: {
            AUTO_SAVE_DELAY: {
              target: 'editing',
              actions: 'autoSave',
              cond: 'autoSaveEnabled',
            },
          },
        },
        validating: {
          entry: 'validateForm',
          always: [
            {
              target: 'submitting',
              cond: 'isValid',
            },
            {
              target: 'editing',
            },
          ],
        },
        submitting: {
          invoke: {
            id: 'submitForm',
            src: 'submitForm',
            onDone: {
              target: 'success',
              actions: 'handleSubmitSuccess',
            },
            onError: {
              target: 'error',
              actions: 'handleSubmitError',
            },
          },
        },
        success: {
          entry: 'resetDirty',
          on: {
            RESET: {
              target: 'idle',
              actions: 'resetForm',
            },
          },
        },
        error: {
          on: {
            RETRY: 'validating',
            RESET: {
              target: 'idle',
              actions: 'resetForm',
            },
          },
        },
      },
    },
    {
      actions: {
        initializeFieldStates: assign((context) => {
          const fieldStates: Record<string, FieldState> = {};
          const fields = getAllFields(context.definition);

          fields.forEach(field => {
            fieldStates[field.id] = {
              value: context.data[field.id],
              touched: false,
              hidden: isFieldHidden(field, context.data),
              disabled: isFieldDisabled(field, context.data),
              readonly: field.readonly || false,
            };
          });

          return {
            ...context,
            fieldStates,
          };
        }),

        updateFieldValue: assign((context, event) => {
          if (event.type !== 'CHANGE_FIELD') return context;

          const newData = {
            ...context.data,
            [event.fieldId]: event.value,
          };

          return {
            ...context,
            data: newData,
            fieldStates: {
              ...context.fieldStates,
              [event.fieldId]: {
                ...context.fieldStates[event.fieldId],
                value: event.value,
              },
            },
          };
        }),

        updateDependencies: assign((context) => {
          const fields = getAllFields(context.definition);
          const updatedFieldStates = {...context.fieldStates};
          let updatedData = {...context.data};

          // Process dependencies for all fields
          fields.forEach(field => {
            const currentState = updatedFieldStates[field.id] || {
              value: context.data[field.id],
              touched: false,
              hidden: false,
              disabled: false,
              readonly: false,
            };

            // Update visibility and disabled state based on dependencies
            const hidden = isFieldHidden(field, updatedData);
            const disabled = isFieldDisabled(field, updatedData);

            // Handle calculations
            if (field.dependencies) {
              field.dependencies.forEach(dep => {
                if (dep.action === 'CALCULATE' && dep.calculation) {
                  if (evaluateDependency(dep, updatedData)) {
                    const calculatedValue = calculateFieldValue(
                      dep.calculation,
                      updatedData,
                    );
                    if (calculatedValue !== null) {
                      updatedData[field.id] = calculatedValue;
                      currentState.value = calculatedValue;
                    }
                  }
                }
              });
            }

            updatedFieldStates[field.id] = {
              ...currentState,
              hidden,
              disabled,
            };
          });

          return {
            ...context,
            data: updatedData,
            fieldStates: updatedFieldStates,
          };
        }),

        touchField: assign((context, event) => {
          if (event.type !== 'BLUR_FIELD' && event.type !== 'TOUCH_FIELD') {
            return context;
          }

          return {
            ...context,
            touched: {
              ...context.touched,
              [event.fieldId]: true,
            },
            fieldStates: {
              ...context.fieldStates,
              [event.fieldId]: {
                ...context.fieldStates[event.fieldId],
                touched: true,
              },
            },
          };
        }),

        validateField: assign((context, event) => {
          if (event.type !== 'BLUR_FIELD' && event.type !== 'VALIDATE_FIELD') {
            return context;
          }

          const field = getAllFields(context.definition).find(
            f => f.id === event.fieldId,
          );

          if (!field) return context;

          const fieldError = validateField(
            field,
            context.data[field.id],
            context.data,
          );

          const newErrors = context.errors.filter(
            err => err.fieldId !== field.id,
          );

          if (fieldError) {
            newErrors.push(fieldError);
          }

          const updatedFieldStates = {
            ...context.fieldStates,
            [field.id]: {
              ...context.fieldStates[field.id],
              error: fieldError?.message,
            },
          };

          return {
            ...context,
            errors: newErrors,
            fieldStates: updatedFieldStates,
            isValid: newErrors.length === 0,
          };
        }),

        validateIfTouched: assign((context, event) => {
          if (event.type !== 'CHANGE_FIELD') return context;

          // Only validate if field has been touched
          if (!context.touched[event.fieldId]) {
            return context;
          }

          const field = getAllFields(context.definition).find(
            f => f.id === event.fieldId,
          );

          if (!field) return context;

          const fieldError = validateField(
            field,
            context.data[field.id],
            context.data,
          );

          const newErrors = context.errors.filter(
            err => err.fieldId !== field.id,
          );

          if (fieldError) {
            newErrors.push(fieldError);
          }

          const updatedFieldStates = {
            ...context.fieldStates,
            [field.id]: {
              ...context.fieldStates[field.id],
              error: fieldError?.message,
            },
          };

          return {
            ...context,
            errors: newErrors,
            fieldStates: updatedFieldStates,
            isValid: newErrors.length === 0,
          };
        }),

        validateForm: assign((context) => {
          const errors: FormValidationError[] = [];
          const fields = getAllFields(context.definition);
          const updatedFieldStates = {...context.fieldStates};

          fields.forEach(field => {
            // Skip validation for hidden fields
            if (isFieldHidden(field, context.data)) {
              return;
            }

            const fieldError = validateField(
              field,
              context.data[field.id],
              context.data,
            );

            if (fieldError) {
              errors.push(fieldError);
            }

            updatedFieldStates[field.id] = {
              ...updatedFieldStates[field.id],
              error: fieldError?.message,
            };
          });

          return {
            ...context,
            errors,
            isValid: errors.length === 0,
            fieldStates: updatedFieldStates,
          };
        }),

        setDirty: assign({
          isDirty: true,
        }),

        resetDirty: assign({
          isDirty: false,
        }),

        setData: assign((context, event) => {
          if (event.type !== 'SET_DATA') return context;

          return {
            ...context,
            data: {
              ...context.data,
              ...event.data,
            },
          };
        }),

        resetForm: assign((context) => {
          return {
            ...context,
            data: initializeFormData(context.definition),
            errors: [],
            touched: {},
            isDirty: false,
            isValid: true,
            submissionError: undefined,
            submissionResult: undefined,
          };
        }),

        handleSubmitSuccess: assign((context, event: any) => {
          return {
            ...context,
            submissionResult: event.data,
            submissionError: undefined,
          };
        }),

        handleSubmitError: assign((context, event: any) => {
          return {
            ...context,
            submissionError:
              event.data?.message || 'An error occurred during submission',
          };
        }),

        enableAutoSave: assign((context, event) => {
          if (event.type !== 'ENABLE_AUTO_SAVE') return context;

          return {
            ...context,
            autoSaveEnabled: true,
            autoSaveInterval: event.interval || 30000, // Default 30 seconds
          };
        }),

        disableAutoSave: assign({
          autoSaveEnabled: false,
        }),

        autoSave: (context) => {
          // This would trigger auto-save logic (e.g., save to AsyncStorage)
          console.log('Auto-saving form data', context.data);
        },
      },

      guards: {
        isValid: context => context.isValid,
        autoSaveEnabled: context => context.autoSaveEnabled,
      },

      services: {
        submitForm: async (context) => {
          if (onSubmit) {
            return await onSubmit(context.data);
          }
          // Default submission - return the data as submission object
          const submission: FormSubmission = {
            formId: context.definition.id,
            formVersion: context.definition.version,
            data: context.data,
            submittedAt: new Date(),
          };
          return submission;
        },
      },

      delays: {
        AUTO_SAVE_DELAY: context => context.autoSaveInterval || 30000,
      },
    },
  );
};

export type FormMachine = ReturnType<typeof createFormMachine>;
export type FormActor = ActorRefFrom<FormMachine>;
