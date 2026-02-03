// Task and application types

export interface Task {
  id: string;
  text: string;
  done: boolean;
  createdAt: string;
  order: number;
  dayOfWeek: number; // 0 = Sunday, 1 = Monday, ... 6 = Saturday
  weekKey: string; // Format: "2024-W05" (year-week)
}

export interface SavedTask {
  id: string;
  text: string;
  category?: string;
  lastUsed: string;
  useCount: number;
}

export interface DailySnapshot {
  date: string;
  total: number;
  done: number;
  completionRate: number;
}

export interface WeekData {
  weekKey: string;
  startDate: string;
  endDate: string;
  tasks: Task[];
}

export interface AppData {
  currentWeekKey: string;
  weeks: Record<string, WeekData>;
  savedTasks: SavedTask[]; // User's saved/remembered tasks
  history: Record<string, DailySnapshot>;
  lastSnapshotDate: string | null;
}

export interface LicenseData {
  token: string;
  validatedAt: string;
  plan: string;
  expiresAt: string | null;
}

export interface ValidationResponse {
  valid: boolean;
  plan?: string;
  message?: string;
}

export interface Stats {
  total: number;
  done: number;
  completionRate: number;
  streak: number;
}

export interface WeekStats {
  weekKey: string;
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  dailyStats: {
    day: number;
    total: number;
    done: number;
  }[];
}

export const DAYS_OF_WEEK = [
  { short: 'Sun', full: 'Sunday', index: 0 },
  { short: 'Mon', full: 'Monday', index: 1 },
  { short: 'Tue', full: 'Tuesday', index: 2 },
  { short: 'Wed', full: 'Wednesday', index: 3 },
  { short: 'Thu', full: 'Thursday', index: 4 },
  { short: 'Fri', full: 'Friday', index: 5 },
  { short: 'Sat', full: 'Saturday', index: 6 },
];
