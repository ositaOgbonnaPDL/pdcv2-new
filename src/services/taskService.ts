/**
 * Task Service
 * Handles task submission, asset upload, and retry logic
 */

import {httpClient} from '../api/httpClient';
import {Task, Asset, TaskSubmissionPayload, UploadProgress} from '../types/task';
import {useTaskStore} from '../stores/taskStore';

/**
 * Upload a single asset file
 */
export const uploadAsset = async (
  asset: Asset,
  onProgress?: (progress: UploadProgress) => void,
): Promise<any> => {
  const formData = new FormData();

  // Append file
  formData.append('file', {
    uri: asset.uri,
    type: asset.type || 'image/jpeg',
    name: asset.fileName || `file_${asset.id}`,
  } as any);

  // Append metadata
  formData.append('projectId', asset.projectId.toString());
  formData.append('client', asset.client);

  try {
    const response = await httpClient.post('/mobile/file-upload', formData, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const percentage = Math.round(
            (progressEvent.loaded * 100) / progressEvent.total,
          );
          onProgress({
            loaded: progressEvent.loaded,
            total: progressEvent.total,
            percentage,
          });
        }
      },
    });

    return response.data;
  } catch (error: any) {
    console.error('Asset upload failed:', error);
    throw error;
  }
};

/**
 * Upload all assets for a task
 */
export const uploadTaskAssets = async (
  task: Task,
  onAssetProgress?: (assetId: string, progress: UploadProgress) => void,
): Promise<Record<string, any>> => {
  const assetResults: Record<string, any> = {};
  const assets = Object.values(task.assets);

  // Upload assets in parallel (or sequentially if you prefer)
  const uploadPromises = assets.map(async (asset) => {
    try {
      const result = await uploadAsset(asset, (progress) => {
        onAssetProgress?.(asset.id, progress);
      });
      assetResults[asset.id] = result;
      return result;
    } catch (error) {
      console.error(`Failed to upload asset ${asset.id}:`, error);
      throw error;
    }
  });

  await Promise.all(uploadPromises);

  return assetResults;
};

/**
 * Submit task data to server
 */
export const submitTaskData = async (task: Task): Promise<any> => {
  const payload: TaskSubmissionPayload = {
    projectId: task.projectId,
    isMocked: task.isMocked,
    collectedAt: task.collectedOn,
    geometry: task.geometry,
    fieldsAndValues: task.data,
  };

  try {
    const response = await httpClient.post(
      '/mobile/projects/submit',
      payload,
    );
    return response.data;
  } catch (error: any) {
    console.error('Task data submission failed:', error);
    throw error;
  }
};

/**
 * Process a task: upload assets, then submit data
 */
export const processTask = async (
  taskId: string,
  onProgress?: (status: string, progress?: number) => void,
): Promise<void> => {
  const taskStore = useTaskStore.getState();
  const task = taskStore.getTask(taskId);

  if (!task) {
    throw new Error(`Task ${taskId} not found`);
  }

  try {
    // Update state to UPLOADING
    await taskStore.updateTaskState(taskId, 'UPLOADING');
    onProgress?.('Uploading assets...', 0);

    // Step 1: Upload assets
    const assetCount = Object.keys(task.assets).length;
    if (assetCount > 0) {
      let uploadedCount = 0;

      const assetResults = await uploadTaskAssets(
        task,
        (assetId, progress) => {
          // Track individual asset progress
          const overallProgress = Math.round(
            ((uploadedCount + progress.percentage / 100) / assetCount) * 50, // 50% of total progress
          );
          onProgress?.(
            `Uploading asset ${uploadedCount + 1}/${assetCount}...`,
            overallProgress,
          );
        },
      );

      uploadedCount = assetCount;

      // Update task with asset results
      const updatedAssets = {...task.assets};
      Object.keys(assetResults).forEach((assetId) => {
        updatedAssets[assetId] = {
          ...updatedAssets[assetId],
          state: 'DONE',
          progress: 100,
          result: assetResults[assetId],
        };
      });

      await taskStore.updateTask(taskId, {assets: updatedAssets});
    }

    // Step 2: Submit task data
    onProgress?.('Submitting form data...', 60);
    const result = await submitTaskData(task);

    // Step 3: Mark as complete
    await taskStore.updateTask(taskId, {
      state: 'DONE',
      result,
      uploadedAt: new Date(),
    });

    onProgress?.('Upload complete!', 100);
  } catch (error: any) {
    // Mark as failed
    await taskStore.updateTask(taskId, {
      state: 'ERROR',
      error: error.message || 'Upload failed',
      retries: task.retries + 1,
    });

    onProgress?.('Upload failed', 0);
    throw error;
  }
};

/**
 * Retry a failed task
 */
export const retryTask = async (
  taskId: string,
  onProgress?: (status: string, progress?: number) => void,
): Promise<void> => {
  return processTask(taskId, onProgress);
};

/**
 * Process all pending tasks
 */
export const processAllPendingTasks = async (): Promise<void> => {
  const taskStore = useTaskStore.getState();
  const pendingTasks = taskStore.getPendingTasks();

  console.log(`Processing ${pendingTasks.length} pending tasks`);

  for (const task of pendingTasks) {
    try {
      await processTask(task.id);
    } catch (error) {
      console.error(`Failed to process task ${task.id}:`, error);
      // Continue with next task
    }
  }
};
