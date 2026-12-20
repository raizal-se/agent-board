const PATHS = {
  story: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
  workshop: 'M3 3h8v7H3zM15 3h6v12h-6zM3 14h8v7H3zM15 19h6',
  brief: 'M5 2h10l4 4v16H5zM14 2v6h5M8 12h8M8 16h6',
  plan: 'M3 9h6v6H3zM15 3h6v6h-6zM15 15h6v6h-6zM9 12h3V6h3M12 12v6h3',
  inbox: 'M2 13l4-9h12l4 9v7H2zM2 13h6l1 3h6l1-3h6',
  agent: 'M12 2Q13 11 22 12Q13 13 12 22Q11 13 2 12Q11 11 12 2ZM19 2v5M16.5 4.5h5',
  menu: 'M3 6h18M3 12h18M3 18h18',
  panel: 'M3 4h18v16H3zM9 4v16',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 4v16M4 12h16',
  check: 'M4 12l5 5L20 6',
  back: 'M21 12H4M10 5l-7 7 7 7',
  right: 'M9 6l6 6-6 6',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
} as const;

export type V5IconName = keyof typeof PATHS;

export function V5Icon({ name, size = 18 }: { name: V5IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export function BrandMark() {
  return (
    <svg width="27" height="27" viewBox="0 0 28 28" aria-hidden="true">
      <rect width="28" height="28" rx="7" fill="#185845" />
      <path d="M7 19V9h5v10zm9-10h5v5h-5z" fill="#fff" />
      <circle cx="18.5" cy="18.5" r="2.5" fill="#bedd9e" />
    </svg>
  );
}
