import { registerRootComponent } from "expo";

const root =
  process.env.EXPO_PUBLIC_ALARM_LAB === "1"
    ? require("./src/alarm-lab/AlarmLab").AlarmLab
    : require("./App").default;

registerRootComponent(root);
