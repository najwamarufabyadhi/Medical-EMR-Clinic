interface MediCoreLogoProps {
  className?: string;
}

export function MediCoreLogo({ className = "h-10 w-10" }: MediCoreLogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      aria-label="MediCore Logo"
    >
      <defs>
        <linearGradient
          id="medicoreLogoGrad"
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#26B99A" />
          <stop offset="100%" stopColor="#134E4A" />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="56" height="56" rx="16" fill="url(#medicoreLogoGrad)" />
      <path
        d="M27 16C27 14.8954 27.8954 14 29 14H35C36.1046 14 37 14.8954 37 16V27H48C49.1046 27 50 27.8954 50 29V35C50 36.1046 49.1046 37 48 37H37V48C37 49.1046 36.1046 50 35 50H29C27.8954 50 27 49.1046 27 48V37H16C14.8954 37 14 36.1046 14 35V29C14 27.8954 14.8954 27 16 27H27V16Z"
        fill="#FFFFFF"
        fillOpacity="0.22"
      />
      <path
        d="M15 33H23.5L27.5 23L33.5 41L38 29.5L41 33H49"
        stroke="#FFFFFF"
        strokeWidth="3.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="48" cy="17" r="3.5" fill="#ECF6D9" />
    </svg>
  );
}
