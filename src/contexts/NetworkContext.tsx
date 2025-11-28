/**
 * Network State Context
 * Provides network connectivity status throughout the app
 */

import React, {createContext, useContext, useEffect, useState} from 'react';
import NetInfo, {NetInfoState} from '@react-native-community/netinfo';
import {View, Text, StyleSheet} from 'react-native';

interface NetworkContextValue {
  isConnected: boolean;
  isInternetReachable: boolean | null;
  type: string | null;
  networkState: NetInfoState | null;
}

const NetworkContext = createContext<NetworkContextValue>({
  isConnected: true,
  isInternetReachable: null,
  type: null,
  networkState: null,
});

export const useNetwork = () => useContext(NetworkContext);

export const NetworkProvider: React.FC<{children: React.ReactNode}> = ({
  children,
}) => {
  const [networkState, setNetworkState] = useState<NetInfoState | null>(null);

  useEffect(() => {
    // Subscribe to network state updates
    const unsubscribe = NetInfo.addEventListener(state => {
      setNetworkState(state);
    });

    // Fetch initial state
    NetInfo.fetch().then(state => {
      setNetworkState(state);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  const value: NetworkContextValue = {
    isConnected: networkState?.isConnected ?? true,
    isInternetReachable: networkState?.isInternetReachable ?? null,
    type: networkState?.type ?? null,
    networkState,
  };

  return (
    <NetworkContext.Provider value={value}>
      {children}
      {/* Offline Banner */}
      {networkState && !networkState.isConnected && (
        <View style={styles.offlineBanner}>
          <Text style={styles.offlineText}>You're offline</Text>
        </View>
      )}
    </NetworkContext.Provider>
  );
};

const styles = StyleSheet.create({
  offlineBanner: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FF5722',
    padding: 8,
    alignItems: 'center',
    zIndex: 9999,
  },
  offlineText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
});
