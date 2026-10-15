export const RATINGS = ["Again", "Hard", "Good", "Easy"] as const;
export type Rating = (typeof RATINGS)[number];

export const STATUSES = ["Not Started", "In Progress", "Solved", "Revisiting", "Mastered"] as const;
export type Status = (typeof STATUSES)[number];

export type Difficulty = "Easy" | "Medium" | "Hard";

export interface Problem {
  lcId: number;
  seq: number;
  title: string;
  topic: string;
  difficulty: Difficulty;
  url: string;
  status: Status;
  firstSolved: string | null; // YYYY-MM-DD
  manualRating: Rating | null;
  timeMin: number | null;
  pattern: string | null;
  solutionUrl: string | null;
  notes: string | null;
}

export interface Review {
  id: number;
  lcId: number;
  reviewDate: string; // YYYY-MM-DD
  rating: Rating;
  timeMin: number | null;
  independent: boolean;
  takeaway: string | null;
}

export interface Settings {
  desiredRetention: number; // target recall probability at next review
  initialStability: number; // days
  hardMultiplier: number;
  goodMultiplier: number;
  easyMultiplier: number;
  againMultiplier: number;
  minInterval: number; // days
  maxInterval: number; // days
  upcomingDays: number; // "Upcoming" window
  maxExponent: number; // cap on multiplier^reviewCount growth
}

export interface AppData {
  problems: Problem[];
  reviews: Review[];
  settings: Settings;
}
