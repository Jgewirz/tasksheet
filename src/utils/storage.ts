// Local storage utilities for tasks and history

import type { AppData, Task, DailySnapshot, LicenseData, SavedTask, WeekData, WeekStats } from '../types';
import { v4 as uuidv4 } from 'uuid';

const STORAGE_KEY = 'tasksheet_data';
const LICENSE_KEY = 'tasksheet_license';

// Get today's date in YYYY-MM-DD format
export function getTodayDate(): string {
  return new Date().toISOString().split('T')[0];
}

// Get ISO week number and year
export function getWeekKey(date: Date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNum = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${weekNum.toString().padStart(2, '0')}`;
}

// Get week start and end dates
export function getWeekDates(weekKey: string): { startDate: Date; endDate: Date; dates: Date[] } {
  const [year, weekPart] = weekKey.split('-W');
  const weekNum = parseInt(weekPart, 10);

  // Find January 4th of the year (always in week 1)
  const jan4 = new Date(parseInt(year, 10), 0, 4);
  const dayOfWeek = jan4.getDay() || 7;

  // Calculate the Monday of week 1
  const week1Monday = new Date(jan4);
  week1Monday.setDate(jan4.getDate() - dayOfWeek + 1);

  // Calculate the Sunday of the requested week (start of week)
  const startDate = new Date(week1Monday);
  startDate.setDate(week1Monday.getDate() + (weekNum - 1) * 7 - 1); // -1 to get Sunday

  const endDate = new Date(startDate);
  endDate.setDate(startDate.getDate() + 6);

  // Generate all dates of the week
  const dates: Date[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(startDate);
    d.setDate(startDate.getDate() + i);
    dates.push(d);
  }

  return { startDate, endDate, dates };
}

// Format date for display
export function formatDate(date: Date): string {
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Get week offset from current week
export function getOffsetWeekKey(offset: number): string {
  const today = new Date();
  today.setDate(today.getDate() + (offset * 7));
  return getWeekKey(today);
}

// Initialize default app data
function getDefaultAppData(): AppData {
  const currentWeekKey = getWeekKey();
  return {
    currentWeekKey,
    weeks: {},
    savedTasks: [],
    history: {},
    lastSnapshotDate: null,
  };
}

// Load app data from localStorage
export function loadAppData(): AppData {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const data = JSON.parse(stored) as AppData;
      return {
        currentWeekKey: data.currentWeekKey || getWeekKey(),
        weeks: data.weeks || {},
        savedTasks: data.savedTasks || [],
        history: data.history || {},
        lastSnapshotDate: data.lastSnapshotDate || null,
      };
    }
  } catch (error) {
    console.error('Error loading app data:', error);
  }
  return getDefaultAppData();
}

// Save app data to localStorage
export function saveAppData(data: AppData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error('Error saving app data:', error);
  }
}

// Get or create week data
export function getWeekData(data: AppData, weekKey: string): WeekData {
  if (data.weeks[weekKey]) {
    return data.weeks[weekKey];
  }
  const { startDate, endDate } = getWeekDates(weekKey);
  return {
    weekKey,
    startDate: startDate.toISOString(),
    endDate: endDate.toISOString(),
    tasks: [],
  };
}

// Create a new task for a specific day
export function createTask(text: string, dayOfWeek: number, weekKey: string, existingTasks: Task[]): Task {
  const dayTasks = existingTasks.filter(t => t.dayOfWeek === dayOfWeek);
  const maxOrder = dayTasks.reduce((max, t) => Math.max(max, t.order), -1);
  return {
    id: uuidv4(),
    text,
    done: false,
    createdAt: new Date().toISOString(),
    order: maxOrder + 1,
    dayOfWeek,
    weekKey,
  };
}

// Add or update a saved task
export function saveSavedTask(savedTasks: SavedTask[], text: string, category?: string): SavedTask[] {
  const existing = savedTasks.find(t => t.text.toLowerCase() === text.toLowerCase());
  if (existing) {
    return savedTasks.map(t =>
      t.id === existing.id
        ? { ...t, lastUsed: new Date().toISOString(), useCount: t.useCount + 1 }
        : t
    );
  }
  return [...savedTasks, {
    id: uuidv4(),
    text,
    category,
    lastUsed: new Date().toISOString(),
    useCount: 1,
  }];
}

// Delete a saved task
export function deleteSavedTask(savedTasks: SavedTask[], id: string): SavedTask[] {
  return savedTasks.filter(t => t.id !== id);
}

// Calculate stats for a week
export function calculateWeekStats(weekData: WeekData): WeekStats {
  const tasks = weekData.tasks;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter(t => t.done).length;

  const dailyStats = [0, 1, 2, 3, 4, 5, 6].map(day => {
    const dayTasks = tasks.filter(t => t.dayOfWeek === day);
    return {
      day,
      total: dayTasks.length,
      done: dayTasks.filter(t => t.done).length,
    };
  });

  return {
    weekKey: weekData.weekKey,
    totalTasks,
    completedTasks,
    completionRate: totalTasks > 0 ? completedTasks / totalTasks : 0,
    dailyStats,
  };
}

// Calculate completion stats from tasks
export function calculateStats(tasks: Task[]): { total: number; done: number; completionRate: number } {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  const completionRate = total > 0 ? done / total : 0;
  return { total, done, completionRate };
}

// Create daily snapshot
export function createDailySnapshot(tasks: Task[]): DailySnapshot {
  const { total, done, completionRate } = calculateStats(tasks);
  return {
    date: getTodayDate(),
    total,
    done,
    completionRate,
  };
}

// Record today's snapshot if not already recorded
export function recordDailySnapshot(data: AppData): AppData {
  const today = getTodayDate();
  const currentWeek = getWeekData(data, data.currentWeekKey);
  const todayTasks = currentWeek.tasks.filter(t => {
    const { dates } = getWeekDates(data.currentWeekKey);
    const todayIndex = new Date().getDay();
    return t.dayOfWeek === todayIndex;
  });

  if (data.lastSnapshotDate !== today) {
    const snapshot = createDailySnapshot(todayTasks);
    return {
      ...data,
      history: {
        ...data.history,
        [today]: snapshot,
      },
      lastSnapshotDate: today,
    };
  }

  const snapshot = createDailySnapshot(todayTasks);
  return {
    ...data,
    history: {
      ...data.history,
      [today]: snapshot,
    },
  };
}

// Calculate streak (consecutive days with >= threshold completion)
export function calculateStreak(history: Record<string, DailySnapshot>, threshold = 0.7): number {
  const today = new Date();
  let streak = 0;
  const currentDate = new Date(today);

  while (true) {
    const dateStr = currentDate.toISOString().split('T')[0];
    const snapshot = history[dateStr];

    if (!snapshot) {
      if (dateStr !== getTodayDate()) {
        break;
      }
    } else if (snapshot.completionRate >= threshold) {
      streak++;
    } else {
      break;
    }

    currentDate.setDate(currentDate.getDate() - 1);
    if (streak > 365) break;
  }

  return streak;
}

// Get rolling average completion rate for last N days
export function getRollingAverage(history: Record<string, DailySnapshot>, days = 7): number | null {
  const dates = Object.keys(history).sort().slice(-days);
  if (dates.length < 2) return null;

  const rates = dates.map((d) => history[d].completionRate);
  const sum = rates.reduce((a, b) => a + b, 0);
  return sum / rates.length;
}

// License management
export function loadLicense(): LicenseData | null {
  try {
    const stored = localStorage.getItem(LICENSE_KEY);
    if (stored) {
      const license = JSON.parse(stored) as LicenseData;
      if (license.expiresAt && new Date(license.expiresAt) < new Date()) {
        clearLicense();
        return null;
      }
      return license;
    }
  } catch (error) {
    console.error('Error loading license:', error);
  }
  return null;
}

export function saveLicense(data: LicenseData): void {
  try {
    localStorage.setItem(LICENSE_KEY, JSON.stringify(data));
  } catch (error) {
    console.error('Error saving license:', error);
  }
}

export function clearLicense(): void {
  localStorage.removeItem(LICENSE_KEY);
}

// Export data as JSON
export function exportData(data: AppData): string {
  return JSON.stringify(data, null, 2);
}

// Import data from JSON
export function importData(jsonString: string): AppData | null {
  try {
    const parsed = JSON.parse(jsonString);
    if (typeof parsed.weeks !== 'object') {
      throw new Error('Invalid data: weeks must be an object');
    }
    return {
      currentWeekKey: parsed.currentWeekKey || getWeekKey(),
      weeks: parsed.weeks || {},
      savedTasks: parsed.savedTasks || [],
      history: parsed.history || {},
      lastSnapshotDate: parsed.lastSnapshotDate || null,
    };
  } catch (error) {
    console.error('Error importing data:', error);
    return null;
  }
}
