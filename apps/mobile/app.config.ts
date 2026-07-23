import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "SeniorEase",
  slug: "seniorease",
  scheme: "seniorease",
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  icon: "./assets/icon.png",
  splash: {
    image: "./assets/splash.png",
    resizeMode: "contain",
    backgroundColor: "#ffffff",
  },
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3333",
    eas: {
      projectId: "REPLACE_WITH_EAS_PROJECT_ID",
    },
  },
  android: {
    package: "br.com.seniorease.app",
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#ffffff",
    },
  },
  ios: {
    bundleIdentifier: "br.com.seniorease.app",
    supportsTablet: true,
  },
};

export default config;
