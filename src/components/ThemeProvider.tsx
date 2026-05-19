import React from 'react';
import { StatusBar, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

interface ThemeProviderProps {
  children: React.ReactNode;
}

export const ThemeProvider: React.FC<ThemeProviderProps> = ({ children }) => {
  return (
    <SafeAreaProvider>
      <SafeAreaView className="flex-1 bg-pos-surface" edges={['top', 'right', 'left']}>
        <StatusBar 
          barStyle="dark-content" 
          backgroundColor="#f8fafc" 
        />
        <View className="flex-1 px-4 py-2">
          {children}
        </View>
      </SafeAreaView>
    </SafeAreaProvider>
  );
};