import { Icon } from "@/components/ui/icons";

export function ShareIcon() {
  return (
    <Icon>
      <path d="M12 15V3M8 6.500L12 3l4 3.500M8.500 10H6v11h12V10h-2.500" />
    </Icon>
  );
}

export function AddSquareIcon() {
  return (
    <Icon>
      <rect x="4" y="4" width="16" height="16" rx="4" />
      <path d="M12 8.500v7M8.500 12h7" />
    </Icon>
  );
}

export function SwitchOnIcon() {
  return (
    <Icon>
      <rect x="2" y="6.500" width="20" height="11" rx="5.500" />
      <circle cx="16.500" cy="12" r="2.500" fill="currentColor" />
    </Icon>
  );
}

export function DotsIcon() {
  return (
    <Icon strokeWidth={4}>
      <path d="M12 5v.01M12 12v.01M12 19v.01" />
    </Icon>
  );
}

export function InstallIcon() {
  return (
    <Icon>
      <path d="M13 3H8.500A2 2 0 006.500 5v14a2 2 0 002 2h7a2 2 0 002-2v-4M11 17.500h2M17 3v8M13.800 8L17 11.200 20.200 8" />
    </Icon>
  );
}

export function BrowserIcon() {
  return (
    <Icon>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18M12 3c3 2.500 4 5.500 4 9s-1 6.500-4 9c-3-2.500-4-5.500-4-9s1-6.500 4-9z" />
    </Icon>
  );
}
