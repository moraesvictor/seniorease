import type { PeriodId } from "./time";

const PATHS: Record<PeriodId | "up" | "down", string> = {
  dawn: "M14 4a8 8 0 1 0 6 12.500A7 7 0 0 1 14 4zM18.500 4v4M16.500 6h4",
  morning: "M3 18h18M7 18a5 5 0 0 1 10 0M12 5v4M9.500 7L12 4.500 14.500 7M4.500 11l1.800 1.300M19.500 11l-1.800 1.300",
  afternoon: "M8 12a4 4 0 1 0 8 0 4 4 0 1 0-8 0M12 3v2M12 19v2M3 12h2M19 12h2M5.600 5.600L7 7M17 17l1.400 1.400M5.600 18.400L7 17M17 7l1.400-1.400",
  night: "M20 14.500A8.500 8.500 0 1 1 9.500 4a7 7 0 0 0 10.500 10.500z",
  up: "M5 15l7-7 7 7",
  down: "M5 9l7 7 7-7",
};

export function ScheduleIcon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg
      className="se-icon"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
