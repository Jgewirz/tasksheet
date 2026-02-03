// Individual task row component with inline editing and drag handle

import { useState, useRef, useEffect } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { Task } from '../types';

interface TaskRowProps {
  task: Task;
  rowIndex: number;
  onToggle: () => void;
  onUpdate: (updates: Partial<Task>) => void;
  onDelete: () => void;
}

export function TaskRow({ task, rowIndex, onToggle, onUpdate, onDelete }: TaskRowProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editText, setEditText] = useState(task.text);
  const inputRef = useRef<HTMLInputElement>(null);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: task.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const handleDoubleClick = () => {
    setIsEditing(true);
    setEditText(task.text);
  };

  const handleBlur = () => {
    if (editText.trim() && editText !== task.text) {
      onUpdate({ text: editText.trim() });
    } else {
      setEditText(task.text);
    }
    setIsEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleBlur();
    } else if (e.key === 'Escape') {
      setEditText(task.text);
      setIsEditing(false);
    }
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className={`border-b border-gray-200 hover:bg-gray-50 ${task.done ? 'bg-green-50' : ''}`}
    >
      {/* Row number / Drag handle */}
      <td
        className="w-12 text-center text-xs text-gray-400 border-r border-gray-200 cursor-grab active:cursor-grabbing select-none"
        {...attributes}
        {...listeners}
      >
        <span className="inline-flex items-center justify-center w-full">
          <svg className="w-3 h-3 mr-1 opacity-40" fill="currentColor" viewBox="0 0 20 20">
            <path d="M7 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM7 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 2a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM13 14a2 2 0 1 0 0 4 2 2 0 0 0 0-4z" />
          </svg>
          {rowIndex + 1}
        </span>
      </td>

      {/* Task text (Column A) */}
      <td
        className="px-3 py-2 border-r border-gray-200"
        onDoubleClick={handleDoubleClick}
      >
        {isEditing ? (
          <input
            ref={inputRef}
            type="text"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            onBlur={handleBlur}
            onKeyDown={handleKeyDown}
            className="w-full px-1 py-0 border border-blue-400 rounded outline-none focus:ring-2 focus:ring-blue-200"
          />
        ) : (
          <span className={task.done ? 'line-through text-gray-400' : ''}>
            {task.text}
          </span>
        )}
      </td>

      {/* Status (Column B) */}
      <td className="w-28 px-3 py-2 border-r border-gray-200">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={task.done}
            onChange={onToggle}
            className="w-4 h-4 text-blue-600 rounded border-gray-300 focus:ring-blue-500"
          />
          <span className={`text-sm ${task.done ? 'text-green-600 font-medium' : 'text-gray-500'}`}>
            {task.done ? 'Done' : 'Pending'}
          </span>
        </label>
      </td>

      {/* Delete button (Column C) */}
      <td className="w-10 px-2 py-2 text-center">
        <button
          onClick={onDelete}
          className="p-1 text-gray-400 hover:text-red-500 transition-colors"
          title="Delete task"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </td>
    </tr>
  );
}
