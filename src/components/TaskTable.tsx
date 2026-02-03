// Spreadsheet-style task table with drag and drop

import { useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import type { DragEndEvent } from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import type { Task } from '../types';
import { TaskRow } from './TaskRow';

interface TaskTableProps {
  tasks: Task[];
  onToggle: (id: string) => void;
  onUpdate: (id: string, updates: Partial<Task>) => void;
  onDelete: (id: string) => void;
  onReorder: (activeId: string, overId: string) => void;
  onAddTask: (text: string) => void;
}

export function TaskTable({
  tasks,
  onToggle,
  onUpdate,
  onDelete,
  onReorder,
  onAddTask,
}: TaskTableProps) {
  const [newTaskText, setNewTaskText] = useState('');

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      onReorder(active.id as string, over.id as string);
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (newTaskText.trim()) {
      onAddTask(newTaskText.trim());
      setNewTaskText('');
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && newTaskText.trim()) {
      e.preventDefault();
      onAddTask(newTaskText.trim());
      setNewTaskText('');
    }
  };

  return (
    <div className="bg-white rounded-lg shadow-lg overflow-hidden border border-gray-200">
      {/* Header bar */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 px-4 py-3 flex items-center justify-between">
        <h2 className="text-white font-semibold text-lg flex items-center gap-2">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
          </svg>
          TaskSheet
        </h2>
        <span className="text-blue-100 text-sm">
          {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
        </span>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead>
            <tr className="bg-blue-50 border-b-2 border-blue-200">
              <th className="w-12 px-2 py-2 text-xs font-bold text-blue-800 uppercase tracking-wider text-center border-r border-blue-200">
                #
              </th>
              <th className="px-3 py-2 text-xs font-bold text-blue-800 uppercase tracking-wider text-left border-r border-blue-200">
                A - Task
              </th>
              <th className="w-28 px-3 py-2 text-xs font-bold text-blue-800 uppercase tracking-wider text-left border-r border-blue-200">
                B - Status
              </th>
              <th className="w-10 px-2 py-2 text-xs font-bold text-blue-800 uppercase tracking-wider text-center">

              </th>
            </tr>
          </thead>
          <tbody>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={tasks.map((t) => t.id)}
                strategy={verticalListSortingStrategy}
              >
                {tasks.map((task, index) => (
                  <TaskRow
                    key={task.id}
                    task={task}
                    rowIndex={index}
                    onToggle={() => onToggle(task.id)}
                    onUpdate={(updates) => onUpdate(task.id, updates)}
                    onDelete={() => onDelete(task.id)}
                  />
                ))}
              </SortableContext>
            </DndContext>

            {/* Add task row */}
            <tr className="border-b border-gray-200 bg-gray-50">
              <td className="w-12 text-center text-xs text-gray-400 border-r border-gray-200">
                +
              </td>
              <td colSpan={3} className="px-3 py-2">
                <form onSubmit={handleAddTask} className="flex gap-2">
                  <input
                    type="text"
                    value={newTaskText}
                    onChange={(e) => setNewTaskText(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder="Add a new task..."
                    className="flex-1 px-3 py-1.5 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-200 focus:border-blue-400 text-sm"
                  />
                  <button
                    type="submit"
                    disabled={!newTaskText.trim()}
                    className="px-4 py-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-sm font-medium"
                  >
                    Add
                  </button>
                </form>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Empty state */}
      {tasks.length === 0 && (
        <div className="py-12 text-center text-gray-500">
          <svg className="w-12 h-12 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />
          </svg>
          <p className="font-medium">No tasks yet</p>
          <p className="text-sm">Add your first task above to get started</p>
        </div>
      )}
    </div>
  );
}
