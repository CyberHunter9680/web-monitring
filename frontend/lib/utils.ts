import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export const formatScore = (value: number) => `${Math.round(value)}/100`;

export const formatClassificationTone = (classification: string) => {
  if (classification === "High Risk") return "high";
  if (classification === "Suspicious") return "medium";
  return "low";
};

