import type { ExpoConfig } from "expo/config";

const alarmLab = process.env.EXPO_PUBLIC_ALARM_LAB === "1";

const config: ExpoConfig = {
  name: alarmLab ? "Teste do alarme" : "SeniorEase",
  slug: "seniorease",
  owner: "moraesvictor",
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
      projectId: "71b754cc-d1d3-4cfe-8896-13c290d2e88e",
    },
  },
  android: {
    package: alarmLab ? "br.com.seniorease.alarmlab" : "br.com.seniorease.app",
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
