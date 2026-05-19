const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname);

// Bungkus konfigurasi Expo Metro dengan compiler NativeWind v4
module.exports = withNativeWind(config, { 
  input: "./global.css" 
});