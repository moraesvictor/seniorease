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
  // "extra.eas.projectId" fica de fora até o time rodar `eas init`/`eas build`
  // pela primeira vez — a própria EAS CLI grava o ID real aqui. Um valor
  // placeholder aqui faz o Expo CLI tentar validar contra uma conta EAS de
  // verdade e travar em ambientes não-interativos (CI, ou aqui sem TTY).
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:3333",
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
