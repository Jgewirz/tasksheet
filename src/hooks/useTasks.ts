// Custom hook for weekly task management

import { useState, useEffect, useCallback } from 'react';
import type { Task, AppData, SavedTask, WeekData, WeekStats } from '../types';
import {
  loadAppData,
  saveAppData,
  createTask,
  calculateStreak,
  getRollingAverage,
  recordDailySnapshot,
  exportData,
  importData,
  getWeekKey,
  getWeekData,
  getWeekDates,
  calculateWeekStats,
  saveSavedTask,
  deleteSavedTask,
} from '../utils/storage';

export interface UseTasksReturn {
  // Current week data
  currentWeekKey: string;
  weekData: WeekData;
  weekStats: WeekStats;
  weekDates: Date[];

  // Saved tasks for dropdown
  savedTasks: SavedTask[];

  // Navigation
  goToWeek: (weekKey: string) => void;
  goToPreviousWeek: () => void;
  goToNextWeek: () => void;
  goToCurrentWeek: () => void;
  isCurrentWeek: boolean;

  // Task operations
  addTask: (text: string, dayOfWeek: number) => void;
  addTaskFromSaved: (savedTaskId: string, dayOfWeek: number) => void;
  updateTask: (id: string, updates: Partial<Task>) => void;
  deleteTask: (id: string) => void;
  toggleTask: (id: string) => void;

  // Saved task operations
  saveTaskToLibrary: (text: string, category?: string) => void;
  removeSavedTask: (id: string) => void;

  // Stats
  rollingAverage: number | null;
  streak: number;

  // Export/Import
  exportTasks: () => string;
  importTasks: (json: string) => boolean;
}

export function useTasks(): UseTasksReturn {
  const [appData, setAppData] = useState<AppData>(() => loadAppData());

  // Save to localStorage whenever data changes
  useEffect(() => {
    saveAppData(appData);
  }, [appData]);

  // Record daily snapshot
  useEffect(() => {
    const updated = recordDailySnapshot(appData);
    if (updated.lastSnapshotDate !== appData.lastSnapshotDate) {
      setAppData(updated);
    }
  }, [appData.currentWeekKey]);

  // Get current week data
  const weekData = getWeekData(appData, appData.currentWeekKey);
  const weekStats = calculateWeekStats(weekData);
  const { dates: weekDates } = getWeekDates(appData.currentWeekKey);
  const actualCurrentWeek = getWeekKey();
  const isCurrentWeek = appData.currentWeekKey === actualCurrentWeek;

  // Navigation
  const goToWeek = useCallback((weekKey: string) => {
    setAppData(prev => ({ ...prev, currentWeekKey: weekKey }));
  }, []);

  const goToPreviousWeek = useCallback(() => {
    const { dates } = getWeekDates(appData.currentWeekKey);
    const prevWeekDate = new Date(dates[0]);
    prevWeekDate.setDate(prevWeekDate.getDate() - 7);
    const prevWeekKey = getWeekKey(prevWeekDate);
    setAppData(prev => ({ ...prev, currentWeekKey: prevWeekKey }));
  }, [appData.currentWeekKey]);

  const goToNextWeek = useCallback(() => {
    const { dates } = getWeekDates(appData.currentWeekKey);
    const nextWeekDate = new Date(dates[0]);
    nextWeekDate.setDate(nextWeekDate.getDate() + 7);
    const nextWeekKey = getWeekKey(nextWeekDate);
    setAppData(prev => ({ ...prev, currentWeekKey: nextWeekKey }));
  }, [appData.currentWeekKey]);

  const goToCurrentWeek = useCallback(() => {
    setAppData(prev => ({ ...prev, currentWeekKey: getWeekKey() }));
  }, []);

  // Add a new task
  const addTask = useCallback((text: string, dayOfWeek: number) => {
    if (!text.trim()) return;

    setAppData(prev => {
      const currentWeek = getWeekData(prev, prev.currentWeekKey);
      const newTask = createTask(text.trim(), dayOfWeek, prev.currentWeekKey, currentWeek.tasks);
      const updatedWeek: WeekData = {
        ...currentWeek,
        tasks: [...currentWeek.tasks, newTask],
      };

      // Also save to saved tasks library
      const updatedSavedTasks = saveSavedTask(prev.savedTasks, text.trim());

      return {
        ...prev,
        weeks: {
          ...prev.weeks,
          [prev.currentWeekKey]: updatedWeek,
        },
        savedTasks: updatedSavedTasks,
      };
    });
  }, []);

  // Add task from saved tasks
  const addTaskFromSaved = useCallback((savedTaskId: string, dayOfWeek: number) => {
    const savedTask = appData.savedTasks.find(t => t.id === savedTaskId);
    if (!savedTask) return;

    setAppData(prev => {
      const currentWeek = getWeekData(prev, prev.currentWeekKey);
      const newTask = createTask(savedTask.text, dayOfWeek, prev.currentWeekKey, currentWeek.tasks);
      const updatedWeek: WeekData = {
        ...currentWeek,
        tasks: [...currentWeek.tasks, newTask],
      };

      // Update saved task usage
      const updatedSavedTasks = saveSavedTask(prev.savedTasks, savedTask.text, savedTask.category);

      return {
        ...prev,
        weeks: {
          ...prev.weeks,
          [prev.currentWeekKey]: updatedWeek,
        },
        savedTasks: updatedSavedTasks,
      };
    });
  }, [appData.savedTasks]);

  // Update a task
  const updateTask = useCallback((id: string, updates: Partial<Task>) => {
    setAppData(prev => {
      const currentWeek = getWeekData(prev, prev.currentWeekKey);
      const updatedWeek: WeekData = {
        ...currentWeek,
        tasks: currentWeek.tasks.map(t => t.id === id ? { ...t, ...updates } : t),
      };
      return {
        ...prev,
        weeks: {
          ...prev.weeks,
          [prev.currentWeekKey]: updatedWeek,
        },
      };
    });
  }, []);

  // Delete a task
  const deleteTask = useCallback((id: string) => {
    setAppData(prev => {
      const currentWeek = getWeekData(prev, prev.currentWeekKey);
      const updatedWeek: WeekData = {
        ...currentWeek,
        tasks: currentWeek.tasks.filter(t => t.id !== id),
      };
      return {
        ...prev,
        weeks: {
          ...prev.weeks,
          [prev.currentWeekKey]: updatedWeek,
        },
      };
    });
  }, []);

  // Toggle task completion
  const toggleTask = useCallback((id: string) => {
    setAppData(prev => {
      const currentWeek = getWeekData(prev, prev.currentWeekKey);
      const updatedWeek: WeekData = {
        ...currentWeek,
        tasks: currentWeek.tasks.map(t => t.id === id ? { ...t, done: !t.done } : t),
      };
      return {
        ...prev,
        weeks: {
          ...prev.weeks,
          [prev.currentWeekKey]: updatedWeek,
        },
      };
    });
  }, []);

  // Save task to library
  const saveTaskToLibrary = useCallback((text: string, category?: string) => {
    setAppData(prev => ({
      ...prev,
      savedTasks: saveSavedTask(prev.savedTasks, text, category),
    }));
  }, []);

  // Remove saved task
  const removeSavedTask = useCallback((id: string) => {
    setAppData(prev => ({
      ...prev,
      savedTasks: deleteSavedTask(prev.savedTasks, id),
    }));
  }, []);

  // Stats
  const rollingAverage = getRollingAverage(appData.history);
  const streak = calculateStreak(appData.history);

  // Export tasks as JSON
  const exportTasks = useCallback(() => {
    return exportData(appData);
  }, [appData]);

  // Import tasks from JSON
  const importTasks = useCallback((json: string): boolean => {
    const imported = importData(json);
    if (imported) {
      setAppData(imported);
      return true;
    }
    return false;
  }, []);

  return {
    currentWeekKey: appData.currentWeekKey,
    weekData,
    weekStats,
    weekDates,
    savedTasks: appData.savedTasks.sort((a, b) => b.useCount - a.useCount),
    goToWeek,
    goToPreviousWeek,
    goToNextWeek,
    goToCurrentWeek,
    isCurrentWeek,
    addTask,
    addTaskFromSaved,
    updateTask,
    deleteTask,
    toggleTask,
    saveTaskToLibrary,
    removeSavedTask,
    rollingAverage,
    streak,
    exportTasks,
    importTasks,
  };
}
