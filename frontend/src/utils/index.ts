import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ROUTES } from '@/constants';

const BYTE_UNITS = ['KB', 'MB', 'GB'];
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_DAY = 86400;

const relativeTimeFormat = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

// Joins class names and lets a later Tailwind class override a conflicting earlier one.
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < BYTE_UNITS.length - 1) {
    value /= 1024;
    unitIndex++;
  }
  return `${value.toFixed(value < 10 ? 1 : 0)} ${BYTE_UNITS[unitIndex]}`;
}

export function formatRelative(iso: string, now = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000);
  const absoluteSeconds = Math.abs(seconds);
  if (absoluteSeconds < 45) return 'just now';
  if (absoluteSeconds < SECONDS_PER_HOUR) {
    return relativeTimeFormat.format(Math.round(seconds / SECONDS_PER_MINUTE), 'minute');
  }
  if (absoluteSeconds < SECONDS_PER_DAY) {
    return relativeTimeFormat.format(Math.round(seconds / SECONDS_PER_HOUR), 'hour');
  }
  if (absoluteSeconds < SECONDS_PER_DAY * 30) {
    return relativeTimeFormat.format(Math.round(seconds / SECONDS_PER_DAY), 'day');
  }
  return new Date(iso).toLocaleDateString();
}

// Open-redirect guard: only same-origin relative paths are allowed as post-login targets.
export function safeNextPath(
  next: string | null | undefined,
  fallback: string = ROUTES.newChat,
): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) {
    return fallback;
  }
  return next;
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
