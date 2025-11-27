/**
 * Validation Utilities
 * Field validation logic for the form engine
 */

import {
  FormField,
  FormFieldValue,
  FormData,
  FormValidationError,
  ValidationRule,
  ValidationRuleType,
} from '../types/form';
import {evaluateCondition} from './formUtils';

/**
 * Validate a single field
 */
export const validateField = (
  field: FormField,
  value: FormFieldValue,
  formData: FormData,
): FormValidationError | null => {
  // Skip validation for disabled or readonly fields
  if (field.disabled || field.readonly) {
    return null;
  }

  // Apply validation rules
  if (field.validationRules) {
    for (const rule of field.validationRules) {
      // Check conditional validation
      if (rule.condition) {
        const condition = {
          fieldId: field.id,
          operator: 'EQUALS' as const,
          value: rule.condition,
        };
        if (!evaluateCondition(condition, formData)) {
          continue; // Skip this rule if condition not met
        }
      }

      const error = validateRule(field, value, rule);
      if (error) {
        return error;
      }
    }
  }

  // Apply required validation if field is required
  if (field.required) {
    const error = validateRequired(field, value);
    if (error) {
      return error;
    }
  }

  return null;
};

/**
 * Validate a specific validation rule
 */
const validateRule = (
  field: FormField,
  value: FormFieldValue,
  rule: ValidationRule,
): FormValidationError | null => {
  switch (rule.type) {
    case 'REQUIRED':
      return validateRequired(field, value, rule.message);

    case 'MIN':
      if (typeof value === 'number' && typeof rule.value === 'number') {
        if (value < rule.value) {
          return createError(field, rule.message);
        }
      }
      break;

    case 'MAX':
      if (typeof value === 'number' && typeof rule.value === 'number') {
        if (value > rule.value) {
          return createError(field, rule.message);
        }
      }
      break;

    case 'MINLENGTH':
      if (typeof value === 'string' && typeof rule.value === 'number') {
        if (value.length < rule.value) {
          return createError(field, rule.message);
        }
      }
      break;

    case 'MAXLENGTH':
      if (typeof value === 'string' && typeof rule.value === 'number') {
        if (value.length > rule.value) {
          return createError(field, rule.message);
        }
      }
      break;

    case 'PATTERN':
      if (typeof value === 'string' && typeof rule.value === 'string') {
        const regex = new RegExp(rule.value);
        if (!regex.test(value)) {
          return createError(field, rule.message);
        }
      }
      break;

    case 'EMAIL':
      if (typeof value === 'string') {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(value)) {
          return createError(field, rule.message || 'Invalid email address');
        }
      }
      break;

    case 'PHONE':
      if (typeof value === 'string') {
        // Basic phone validation - digits, spaces, dashes, parentheses, plus
        const phoneRegex = /^[\d\s\-\(\)\+]+$/;
        if (!phoneRegex.test(value) || value.replace(/\D/g, '').length < 10) {
          return createError(
            field,
            rule.message || 'Invalid phone number',
          );
        }
      }
      break;

    case 'URL':
      if (typeof value === 'string') {
        try {
          new URL(value);
        } catch {
          return createError(field, rule.message || 'Invalid URL');
        }
      }
      break;

    case 'DATE':
      if (!(value instanceof Date) && value !== null && value !== undefined) {
        const date = new Date(value as any);
        if (isNaN(date.getTime())) {
          return createError(field, rule.message || 'Invalid date');
        }
      }
      break;

    case 'NUMBER':
      if (typeof value !== 'number' && value !== null && value !== undefined) {
        const num = Number(value);
        if (isNaN(num)) {
          return createError(field, rule.message || 'Must be a number');
        }
      }
      break;

    case 'INTEGER':
      if (typeof value === 'number') {
        if (!Number.isInteger(value)) {
          return createError(field, rule.message || 'Must be an integer');
        }
      }
      break;

    case 'POSITIVE':
      if (typeof value === 'number') {
        if (value <= 0) {
          return createError(
            field,
            rule.message || 'Must be a positive number',
          );
        }
      }
      break;

    case 'NEGATIVE':
      if (typeof value === 'number') {
        if (value >= 0) {
          return createError(
            field,
            rule.message || 'Must be a negative number',
          );
        }
      }
      break;

    case 'CUSTOM':
      // Custom validation would be handled by passing a validator function
      // For now, we'll skip this as it requires more complex implementation
      break;

    default:
      break;
  }

  return null;
};

/**
 * Validate required field
 */
const validateRequired = (
  field: FormField,
  value: FormFieldValue,
  message?: string,
): FormValidationError | null => {
  const isEmpty =
    value === null ||
    value === undefined ||
    value === '' ||
    (Array.isArray(value) && value.length === 0);

  if (isEmpty) {
    return createError(field, message || `${field.label} is required`);
  }

  return null;
};

/**
 * Create validation error object
 */
const createError = (
  field: FormField,
  message: string,
  rule?: ValidationRuleType,
): FormValidationError => {
  return {
    fieldId: field.id,
    fieldName: field.name,
    message,
    rule,
  };
};

/**
 * Validate all fields in form data
 */
export const validateFormData = (
  fields: FormField[],
  formData: FormData,
): FormValidationError[] => {
  const errors: FormValidationError[] = [];

  fields.forEach(field => {
    const error = validateField(field, formData[field.id], formData);
    if (error) {
      errors.push(error);
    }
  });

  return errors;
};

/**
 * Check if form data is valid
 */
export const isFormDataValid = (
  fields: FormField[],
  formData: FormData,
): boolean => {
  return validateFormData(fields, formData).length === 0;
};

/**
 * Get validation error for a specific field
 */
export const getFieldError = (
  errors: FormValidationError[],
  fieldId: string,
): string | undefined => {
  const error = errors.find(err => err.fieldId === fieldId);
  return error?.message;
};

/**
 * Check if a field has an error
 */
export const hasFieldError = (
  errors: FormValidationError[],
  fieldId: string,
): boolean => {
  return errors.some(err => err.fieldId === fieldId);
};
