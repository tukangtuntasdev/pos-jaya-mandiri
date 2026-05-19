import "./global.css"; 
import React from 'react';
import { Text, View } from 'react-native';
import { ThemeProvider } from './src/components/ThemeProvider';

export default function App() {
  return (
    <ThemeProvider>
      <View className="flex-1 justify-center items-center">
        <Text className="text-2xl font-bold text-pos-primary">
          POS JAYA MANDIRI
        </Text>
        <Text className="text-sm text-pos-danger mt-2 font-medium">
          Sistem Penataan Gaya Lokal-Pertama Siap
        </Text>
      </View>
    </ThemeProvider>
  );
}