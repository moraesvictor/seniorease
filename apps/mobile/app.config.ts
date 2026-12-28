import type { ExpoConfig } from "expo/config";
import { withAndroidManifest, withGradleProperties, type ConfigPlugin } from "expo/config-plugins";
import { version } from "./package.json";

const isLab = process.env.SENIOREASE_LAB === "1";

const withOldestAndroid: ConfigPlugin = (config) =>
  withGradleProperties(config, (gradle) => {
    gradle.modResults = [
      ...gradle.modResults.filter((item) => item.type !== "property" || item.key !== "android.minSdkVersion"),
      { type: "property", key: "android.minSdkVersion", value: "26" },
    ];
    return gradle;
  });

const withLocalServers: ConfigPlugin = (config) =>
  withAndroidManifest(config, (android) => {
    const application = android.modResults.manifest.application?.[0];
    if (application) application.$["android:usesCleartextTraffic"] = "true";
    return android;
  });

const config: ExpoConfig = {
  name: "SeniorEase",
  slug: "seniorease",
  owner: "moraesvictor",
  scheme: "seniorease",
  version,
  platforms: ["android"],
  orientation: "portrait",
  icon: "./assets/icon.png",
  splash: {
    image: "./assets/splash.png",
    resizeMode: "contain",
    backgroundColor: "#faf6ef",
  },
  extra: {
    eas: {
      projectId: "71b754cc-d1d3-4cfe-8896-13c290d2e88e",
    },
  },
  android: {
    package: "br.com.seniorease.app",
    versionCode: 2,
    allowBackup: false,
    blockedPermissions: [
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
    ],
    adaptiveIcon: {
      foregroundImage: "./assets/adaptive-icon.png",
      backgroundColor: "#135a5b",
    },
  },
};

export default isLab ? withLocalServers(withOldestAndroid(config)) : withOldestAndroid(config);
