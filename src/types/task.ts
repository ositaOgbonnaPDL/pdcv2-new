/**
 * Task Types and Interfaces
 * Defines the structure for task management and upload queue
 */

import {FormData, Geometry} from './form';

/**
 * Task state
 */
export type TaskState = 'PENDING' | 'UPLOADING' | 'DONE' | 'ERROR';

/**
 * Asset (file) type
 */
export interface Asset {
  id: string;
  uri: string;
  fileName?: string;
  fileSize?: number;
  type?: string;
  width?: number;
  height?: number;
  duration?: number;
  timestamp?: Date;
  // Upload tracking
  state: TaskState;
  progress: number;
  result?: any; // Server response after upload
  error?: string;
  projectId: number;
  client: string;
}

/**
 * Task (data submission) type
 */
export interface Task {
  id: string;
  state: TaskState;
  isMocked: boolean;
  collectedOn: Date;
  projectId: number;
  client: string;
  formId: string;
  formVersion: string;
  data: FormData;
  assets: Record<string, Asset>;
  geometry?: Geometry;
  // Upload tracking
  retries: number;
  error?: string;
  result?: any; // Server response after submission
  uploadedAt?: Date;
}

/**
 * Project type (simplified)
 */
export interface Project {
  id: number;
  name: string;
  client: string;
  description?: string;
  form?: any; // FormDefinition
  feature?: 'POINT' | 'POLYGON' | 'LINESTRING' | null;
  tracking: boolean;
}

/**
 * Location track type
 */
export interface Track {
  session: string;
  startedAt: string;
  endedAt: string;
  projectId: number;
  geometries: Array<{
    type: 'LineString';
    coordinates: [number, number][]; // [lng, lat]
  }>;
}

/**
 * Task submission payload
 */
export interface TaskSubmissionPayload {
  projectId: number;
  isMocked: boolean;
  collectedAt: Date;
  geometry?: Geometry;
  fieldsAndValues: FormData;
}

/**
 * Upload progress event
 */
export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}
