// Pie/Donut charts for completion analytics

import { Chart as ChartJS, ArcElement, Tooltip, Legend } from 'chart.js';
import { Doughnut } from 'react-chartjs-2';
import type { Stats } from '../types';

ChartJS.register(ArcElement, Tooltip, Legend);

interface ChartsProps {
  stats: Stats;
  rollingAverage: number | null;
}

export function Charts({ stats, rollingAverage }: ChartsProps) {
  // Completion pie data
  const completionData = {
    labels: ['Done', 'Pending'],
    datasets: [
      {
        data: [stats.done, stats.total - stats.done],
        backgroundColor: ['#22c55e', '#e5e7eb'],
        borderColor: ['#16a34a', '#d1d5db'],
        borderWidth: 2,
        hoverOffset: 4,
      },
    ],
  };

  // Improvement pie data
  const todayRate = stats.completionRate * 100;
  const avgRate = rollingAverage !== null ? rollingAverage * 100 : 0;
  const improvement = rollingAverage !== null ? todayRate - avgRate : 0;

  const improvementData = {
    labels: ['Today', 'Avg (7d)'],
    datasets: [
      {
        data: rollingAverage !== null ? [todayRate, avgRate] : [100, 0],
        backgroundColor: [
          improvement >= 0 ? '#3b82f6' : '#f59e0b',
          '#94a3b8',
        ],
        borderColor: [
          improvement >= 0 ? '#2563eb' : '#d97706',
          '#64748b',
        ],
        borderWidth: 2,
        hoverOffset: 4,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    cutout: '60%',
    plugins: {
      legend: {
        position: 'bottom' as const,
        labels: {
          padding: 12,
          usePointStyle: true,
          font: {
            size: 11,
          },
        },
      },
      tooltip: {
        callbacks: {
          label: (context: any) => {
            const value = context.raw;
            if (context.chart.config.data.labels[0] === 'Done') {
              return `${context.label}: ${value} task${value !== 1 ? 's' : ''}`;
            }
            return `${context.label}: ${value.toFixed(1)}%`;
          },
        },
      },
    },
  };

  return (
    <div className="space-y-6">
      {/* Completion Chart */}
      <div className="bg-white rounded-lg shadow-lg p-4 border border-gray-200">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
          <svg className="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
          </svg>
          Completion Status
        </h3>
        <div className="h-40">
          {stats.total > 0 ? (
            <Doughnut data={completionData} options={chartOptions} />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400 text-sm">
              Add tasks to see completion
            </div>
          )}
        </div>
        <div className="mt-3 text-center">
          <span className="text-2xl font-bold text-gray-800">
            {(stats.completionRate * 100).toFixed(0)}%
          </span>
          <span className="text-sm text-gray-500 ml-1">complete</span>
        </div>
      </div>

      {/* Improvement Chart */}
      <div className="bg-white rounded-lg shadow-lg p-4 border border-gray-200">
        <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
          <svg className="w-4 h-4 text-blue-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M12 7a1 1 0 110-2h5a1 1 0 011 1v5a1 1 0 11-2 0V8.414l-4.293 4.293a1 1 0 01-1.414 0L8 10.414l-4.293 4.293a1 1 0 01-1.414-1.414l5-5a1 1 0 011.414 0L11 10.586 14.586 7H12z" clipRule="evenodd" />
          </svg>
          Progress vs Average
        </h3>
        <div className="h-40">
          {rollingAverage !== null ? (
            <Doughnut data={improvementData} options={chartOptions} />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-400 text-sm text-center px-4">
              <div>
                <svg className="w-8 h-8 mx-auto mb-2 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                Not enough data yet
                <p className="text-xs mt-1">Check back after a few days</p>
              </div>
            </div>
          )}
        </div>
        {rollingAverage !== null && (
          <div className="mt-3 text-center">
            <span className={`text-lg font-bold ${improvement >= 0 ? 'text-green-600' : 'text-amber-600'}`}>
              {improvement >= 0 ? '+' : ''}{improvement.toFixed(1)}%
            </span>
            <span className="text-sm text-gray-500 ml-1">
              vs 7-day avg
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
