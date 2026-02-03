// Main TaskSheet Application

import { useCallback } from 'react';
import { useTasks } from './hooks/useTasks';
import { useLicense } from './hooks/useLicense';
import { TaskTable } from './components/TaskTable';
import { Charts } from './components/Charts';
import { StatsCards } from './components/StatsCards';
import { UnlockScreen } from './components/UnlockScreen';
import { ExportImport } from './components/ExportImport';
import { TestEmailPanel } from './components/TestEmailPanel';
import type { Task } from './types';

function App() {
  const license = useLicense();
  const taskManager = useTasks();

  // Get today's day of week for adding tasks
  const todayDayOfWeek = new Date().getDay();

  // Wrapper to add task with current day
  const handleAddTask = useCallback((text: string) => {
    taskManager.addTask(text, todayDayOfWeek);
  }, [taskManager.addTask, todayDayOfWeek]);

  // Reorder tasks (swap order values)
  const handleReorder = useCallback((activeId: string, overId: string) => {
    const tasks = taskManager.weekData.tasks;
    const activeTask = tasks.find(t => t.id === activeId);
    const overTask = tasks.find(t => t.id === overId);
    if (activeTask && overTask) {
      taskManager.updateTask(activeId, { order: overTask.order });
      taskManager.updateTask(overId, { order: activeTask.order });
    }
  }, [taskManager.weekData.tasks, taskManager.updateTask]);

  // Convert weekStats to the Stats format expected by components
  const stats = {
    total: taskManager.weekStats.totalTasks,
    done: taskManager.weekStats.completedTasks,
    completionRate: taskManager.weekStats.completionRate,
    streak: taskManager.streak,
  };

  // Sort tasks by order
  const sortedTasks = [...taskManager.weekData.tasks].sort((a: Task, b: Task) => a.order - b.order);

  // Format date for display
  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  // Parse week key for display (e.g., "2026-W06" -> "Week 6, 2026")
  const parseWeekKey = (weekKey: string) => {
    const [year, weekPart] = weekKey.split('-W');
    const weekNum = parseInt(weekPart, 10);
    return { year: parseInt(year, 10), weekNum };
  };

  const { year, weekNum } = parseWeekKey(taskManager.currentWeekKey);
  const weekStart = taskManager.weekDates[0];
  const weekEnd = taskManager.weekDates[6];
  const today = new Date();
  const formattedToday = today.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  });

  // Show unlock screen if not licensed
  if (!license.isUnlocked) {
    return (
      <UnlockScreen
        onUnlock={license.validate}
        isValidating={license.isValidating}
        error={license.error}
      />
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">TaskSheet</h1>
              <p className="text-xs text-gray-500">Spreadsheet-style productivity</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-500">
              Plan: <span className="font-medium text-gray-700 capitalize">{license.license?.plan}</span>
            </span>
            <div className="w-2 h-2 bg-green-500 rounded-full" title="Connected"></div>
          </div>
        </div>

        {/* Date and Week Navigation */}
        <div className="max-w-7xl mx-auto px-4 py-3 border-t border-gray-100 bg-gray-50">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            {/* Today's date */}
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span className="text-sm font-medium text-gray-700">{formattedToday}</span>
            </div>

            {/* Week navigation */}
            <div className="flex items-center gap-2">
              <button
                onClick={taskManager.goToPreviousWeek}
                className="p-1.5 rounded hover:bg-gray-200 transition-colors"
                title="Previous week"
              >
                <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              <div className="px-3 py-1 bg-white rounded-lg border border-gray-200 shadow-sm">
                <span className="text-sm font-semibold text-gray-800">Week {weekNum}, {year}</span>
                <span className="mx-2 text-gray-300">|</span>
                <span className="text-sm text-gray-600">
                  {formatDate(weekStart)} - {formatDate(weekEnd)}
                </span>
              </div>

              <button
                onClick={taskManager.goToNextWeek}
                className="p-1.5 rounded hover:bg-gray-200 transition-colors"
                title="Next week"
              >
                <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>

              {!taskManager.isCurrentWeek && (
                <button
                  onClick={taskManager.goToCurrentWeek}
                  className="ml-2 px-3 py-1 text-xs font-medium text-blue-600 bg-blue-50 rounded-full hover:bg-blue-100 transition-colors"
                >
                  Today
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main content */}
      <main className="max-w-7xl mx-auto px-4 py-6">
        <div className="flex flex-col lg:flex-row gap-6">
          {/* Left side: Task table */}
          <div className="flex-1 min-w-0">
            <TaskTable
              tasks={sortedTasks}
              onToggle={taskManager.toggleTask}
              onUpdate={taskManager.updateTask}
              onDelete={taskManager.deleteTask}
              onReorder={handleReorder}
              onAddTask={handleAddTask}
            />
          </div>

          {/* Right side: Analytics */}
          <div className="w-full lg:w-80 space-y-6">
            {/* Stats cards */}
            <StatsCards stats={stats} />

            {/* Charts */}
            <Charts
              stats={stats}
              rollingAverage={taskManager.rollingAverage}
            />

            {/* Export/Import */}
            <ExportImport
              onExport={taskManager.exportTasks}
              onImport={taskManager.importTasks}
              onLogout={license.logout}
            />
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-8 pb-6 text-center text-sm text-gray-400">
        <p>TaskSheet - Built for productivity</p>
      </footer>

      {/* Dev-only: Test Email Panel */}
      <TestEmailPanel />
    </div>
  );
}

export default App;
