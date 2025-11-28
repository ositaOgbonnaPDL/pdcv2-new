/**
 * Task Store
 * Zustand store for managing upload queue and task state
 */

import {create} from 'zustand';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Task, TaskState} from '../types/task';
import {nanoid} from 'nanoid/non-secure';

const TASKS_STORAGE_KEY = 'tasks';

interface TaskStore {
  tasks: Record<string, Task>;
  isLoading: boolean;

  // Actions
  loadTasks: () => Promise<void>;
  addTask: (task: Omit<Task, 'id' | 'state' | 'retries'>) => Promise<string>;
  updateTask: (taskId: string, updates: Partial<Task>) => Promise<void>;
  updateTaskState: (taskId: string, state: TaskState) => Promise<void>;
  removeTask: (taskId: string) => Promise<void>;
  clearCompletedTasks: () => Promise<void>;

  // Selectors
  getPendingTasks: () => Task[];
  getUploadingTasks: () => Task[];
  getCompletedTasks: () => Task[];
  getFailedTasks: () => Task[];
  getTask: (taskId: string) => Task | undefined;
}

export const useTaskStore = create<TaskStore>((set, get) => ({
  tasks: {},
  isLoading: false,

  // Load tasks from AsyncStorage
  loadTasks: async () => {
    try {
      set({isLoading: true});
      const tasksJson = await AsyncStorage.getItem(TASKS_STORAGE_KEY);

      if (tasksJson) {
        const tasks = JSON.parse(tasksJson);

        // Restore Date objects
        Object.values(tasks).forEach((task: any) => {
          task.collectedOn = new Date(task.collectedOn);
          if (task.uploadedAt) {
            task.uploadedAt = new Date(task.uploadedAt);
          }
          // Restore asset timestamps
          if (task.assets) {
            Object.values(task.assets).forEach((asset: any) => {
              if (asset.timestamp) {
                asset.timestamp = new Date(asset.timestamp);
              }
            });
          }
        });

        set({tasks, isLoading: false});
      } else {
        set({isLoading: false});
      }
    } catch (error) {
      console.error('Failed to load tasks:', error);
      set({isLoading: false});
    }
  },

  // Add new task
  addTask: async (taskData) => {
    const taskId = nanoid(10);
    const task: Task = {
      ...taskData,
      id: taskId,
      state: 'PENDING',
      retries: 0,
    };

    const tasks = {...get().tasks, [taskId]: task};
    set({tasks});

    // Persist to AsyncStorage
    try {
      await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.error('Failed to save task:', error);
    }

    return taskId;
  },

  // Update task
  updateTask: async (taskId, updates) => {
    const task = get().tasks[taskId];
    if (!task) return;

    const updatedTask = {...task, ...updates};
    const tasks = {...get().tasks, [taskId]: updatedTask};
    set({tasks});

    // Persist to AsyncStorage
    try {
      await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.error('Failed to update task:', error);
    }
  },

  // Update task state
  updateTaskState: async (taskId, state) => {
    await get().updateTask(taskId, {state});
  },

  // Remove task
  removeTask: async (taskId) => {
    const {[taskId]: removed, ...tasks} = get().tasks;
    set({tasks});

    // Persist to AsyncStorage
    try {
      await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.error('Failed to remove task:', error);
    }
  },

  // Clear completed tasks
  clearCompletedTasks: async () => {
    const tasks = Object.fromEntries(
      Object.entries(get().tasks).filter(([_, task]) => task.state !== 'DONE'),
    );
    set({tasks});

    // Persist to AsyncStorage
    try {
      await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
      console.error('Failed to clear completed tasks:', error);
    }
  },

  // Selectors
  getPendingTasks: () => {
    return Object.values(get().tasks).filter(task => task.state === 'PENDING');
  },

  getUploadingTasks: () => {
    return Object.values(get().tasks).filter(
      task => task.state === 'UPLOADING',
    );
  },

  getCompletedTasks: () => {
    return Object.values(get().tasks).filter(task => task.state === 'DONE');
  },

  getFailedTasks: () => {
    return Object.values(get().tasks).filter(task => task.state === 'ERROR');
  },

  getTask: (taskId: string) => {
    return get().tasks[taskId];
  },
}));
