/**
 * PDCollector V2 - Main App Entry Point
 * React Native 0.81.5 with React Navigation 6
 *
 * @format
 */

import React, {useEffect} from 'react';
import {StatusBar, useColorScheme} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {QueryClientProvider} from '@tanstack/react-query';
import {PaperProvider} from 'react-native-paper';
import BackgroundFetch from 'react-native-background-fetch';
import 'react-native-gesture-handler';
import AppNavigator from './src/navigation';
import {queryClient} from './src/api/queryClient';
import {lightTheme, darkTheme} from './src/theme';
import useSettingsStore, {colorSchemeSelector} from './src/stores/settingsStore';
import {useTaskStore} from './src/stores/taskStore';
import {NetworkProvider} from './src/contexts/NetworkContext';
import {TrackingProvider} from './src/contexts/TrackingContext';
import {loadSavedLanguage} from './src/utils/language';
import {processAllPendingTasks} from './src/services/taskService';

function App() {
  const systemColorScheme = useColorScheme();
  const userColorScheme = useSettingsStore(colorSchemeSelector);
  const systemEnabled = useSettingsStore((state) => state.theme.system);
  const setTheme = useSettingsStore((state) => state.setTheme);

  // Initialize i18n with saved language preference
  useEffect(() => {
    loadSavedLanguage();
  }, []);

  // Initialize task store and process pending uploads
  useEffect(() => {
    const initializeTasks = async () => {
      await useTaskStore.getState().loadTasks();
      // Process pending tasks in background
      processAllPendingTasks().catch(error => {
        console.error('Failed to process pending tasks:', error);
      });
    };
    initializeTasks();
  }, []);

  // Initialize background fetch for periodic uploads
  useEffect(() => {
    const initBackgroundFetch = async () => {
      try {
        await BackgroundFetch.configure(
          {
            minimumFetchInterval: 15, // Minimum 15 minutes
            stopOnTerminate: false,
            startOnBoot: true,
            enableHeadless: true,
          },
          async (taskId) => {
            console.log('[BackgroundFetch] Task:', taskId);
            // Process pending uploads in background
            try {
              await processAllPendingTasks();
            } catch (error) {
              console.error('[BackgroundFetch] Failed to process tasks:', error);
            }
            // Required: Signal completion
            BackgroundFetch.finish(taskId);
          },
          (error) => {
            console.error('[BackgroundFetch] Failed to start:', error);
          },
        );
      } catch (error) {
        console.error('[BackgroundFetch] Configuration failed:', error);
      }
    };

    initBackgroundFetch();
  }, []);

  // Update settings store when system color scheme changes
  useEffect(() => {
    if (systemEnabled) {
      setTheme({colorScheme: systemColorScheme});
    }
  }, [systemEnabled, systemColorScheme, setTheme]);

  // Determine which theme to use
  const isDarkMode = userColorScheme === 'dark';
  const theme = isDarkMode ? darkTheme : lightTheme;

  return (
    <QueryClientProvider client={queryClient}>
      <PaperProvider theme={theme}>
        <NetworkProvider>
          <TrackingProvider>
            <SafeAreaProvider>
              <StatusBar
                barStyle={isDarkMode ? 'light-content' : 'dark-content'}
                backgroundColor={isDarkMode ? theme.colors.primaryDark : theme.colors.primaryContainer}
              />
              <AppNavigator />
            </SafeAreaProvider>
          </TrackingProvider>
        </NetworkProvider>
      </PaperProvider>
    </QueryClientProvider>
  );
}

export default App;
