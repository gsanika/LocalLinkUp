import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function getInitial(name: string) {
  const trimmed = (name || 'U').trim();
  return trimmed.charAt(0).toUpperCase();
}
