import Image from "next/image";
import type { SVGProps } from "react";
import { cn } from "@/lib/format";

type IconProps = SVGProps<SVGSVGElement>;

export function BrandMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[var(--border)] bg-white dark:bg-black",
        className
      )}
    >
      <Image
        src="/logo-light.png"
        alt=""
        width={36}
        height={36}
        priority
        className="block h-full w-full object-contain dark:hidden"
      />
      <Image
        src="/logo-dark.png"
        alt=""
        width={36}
        height={36}
        priority
        className="hidden h-full w-full object-contain dark:block"
      />
    </span>
  );
}

export function NavGitHubIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <circle cx="6" cy="5" r="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="6" cy="15" r="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="14.5" cy="7.5" r="2" stroke="currentColor" strokeWidth="1.6" />
      <path
        d="M6 7V13M14.5 9.5C14.5 12 10.5 12.2 6 12.2"
        stroke="currentColor"
        strokeWidth="1.6"
      />
    </svg>
  );
}

export function NavOverviewIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <rect x="2.5" y="2.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="11" y="2.5" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="2.5" y="11" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
      <rect x="11" y="11" width="6.5" height="6.5" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function NavProjectsIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M3 5.5C3 4.4 3.9 3.5 5 3.5H8.2L9.8 5.2H15C16.1 5.2 17 6.1 17 7.2V14.5C17 15.6 16.1 16.5 15 16.5H5C3.9 16.5 3 15.6 3 14.5V5.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M7 10.75H13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function NavDeploymentsIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M10 3.2L16.5 14.5H3.5L10 3.2Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M3.5 17H16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function NavStorageIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <ellipse cx="10" cy="5.5" rx="6.5" ry="2.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 5.5V10C3.5 11.38 6.41 12.5 10 12.5C13.59 12.5 16.5 11.38 16.5 10V5.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 10V14.5C3.5 15.88 6.41 17 10 17C13.59 17 16.5 15.88 16.5 14.5V10" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function NavSettingsIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M3.5 5.5H16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
      <circle cx="7" cy="5.5" r="2" fill="var(--surface)" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 10H16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
      <circle cx="13" cy="10" r="2" fill="var(--surface)" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 14.5H16.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
      <circle cx="8.5" cy="14.5" r="2" fill="var(--surface)" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function ProfileIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="10" cy="6.8" r="3.2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M4 16.8C4.8 13.7 7.1 12.2 10 12.2C12.9 12.2 15.2 13.7 16 16.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

export function SunIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="10" cy="10" r="3.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M10 2.5V4.2M10 15.8V17.5M2.5 10H4.2M15.8 10H17.5M4.7 4.7L5.9 5.9M14.1 14.1L15.3 15.3M15.3 4.7L14.1 5.9M5.9 14.1L4.7 15.3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function MoonIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M15.8 12.6A6.5 6.5 0 0 1 7.4 4.2A6.5 6.5 0 1 0 15.8 12.6Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

export function RefreshIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M16.2 7.5A6.5 6.5 0 0 0 4.8 5.9L3.5 7.2M3.8 12.5A6.5 6.5 0 0 0 15.2 14.1L16.5 12.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
      <path d="M16.5 4.2V7.8H12.9M3.5 15.8V12.2H7.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function SearchIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="8.8" cy="8.8" r="5.3" stroke="currentColor" strokeWidth="1.6" />
      <path d="M12.8 12.8L16.8 16.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function ExternalLinkIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M11.5 3.5H16.5V8.5M16.2 3.8L9.2 10.8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
      <path d="M15.5 11.5V15.5C15.5 16.05 15.05 16.5 14.5 16.5H4.5C3.95 16.5 3.5 16.05 3.5 15.5V5.5C3.5 4.95 3.95 4.5 4.5 4.5H8.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function MenuIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M3 5.5H17M3 10H17M3 14.5H17" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" />
    </svg>
  );
}

export function CloseIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M4.5 4.5L15.5 15.5M15.5 4.5L4.5 15.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="square" />
    </svg>
  );
}

export function CollapseIcon({ className = "h-4 w-4", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <rect x="2.5" y="3.5" width="15" height="13" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7.5 3.5V16.5" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function LockIcon({ className = "h-5 w-5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <rect x="4" y="9" width="12" height="8" rx="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M7 9V6.5C7 4.84 8.34 3.5 10 3.5C11.66 3.5 13 4.84 13 6.5V9" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function BranchIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="6" cy="5" r="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="6" cy="15" r="2" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="14" cy="7" r="2" stroke="currentColor" strokeWidth="1.6" />
      <path d="M6 7V13M14 9C14 11.5 10 12 6 12" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function GlobeIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="10" cy="10" r="6.8" stroke="currentColor" strokeWidth="1.6" />
      <ellipse cx="10" cy="10" rx="3.1" ry="6.8" stroke="currentColor" strokeWidth="1.4" />
      <path d="M3.5 10H16.5" stroke="currentColor" strokeWidth="1.4" />
    </svg>
  );
}

export function StatusReadyIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.2 8.2L7.1 10.1L10.9 6.1" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}

export function StatusBuildingIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 2" />
      <circle cx="8" cy="8" r="2.2" fill="currentColor" />
    </svg>
  );
}

export function StatusErrorIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className} {...props}>
      <path d="M8 2L14.2 13H1.8L8 2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
      <path d="M8 6.2V9.2M8 11.1V11.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="square" />
    </svg>
  );
}

export function StatusCanceledIcon({ className = "h-3.5 w-3.5", ...props }: IconProps) {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true" className={className} {...props}>
      <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M5.5 8H10.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="square" />
    </svg>
  );
}
