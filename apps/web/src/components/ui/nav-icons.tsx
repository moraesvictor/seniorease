import type { ReactNode } from "react";

function NavIcon({ children }: { children: ReactNode }) {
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
      {children}
    </svg>
  );
}

export function HeartIcon() {
  return (
    <NavIcon>
      <path d="M12 20S4 15.200 4 9.500A4.300 4.300 0 0112 7.300 4.300 4.300 0 0120 9.500C20 15.200 12 20 12 20z" />
    </NavIcon>
  );
}
