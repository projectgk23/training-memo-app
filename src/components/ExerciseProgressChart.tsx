import React, { useState } from 'react';
import type { ExerciseProgressPoint, WeightUnit } from '../types/workout';
import { formatShortDate } from '../utils/dateUtils';

interface ExerciseProgressChartProps {
  points: ExerciseProgressPoint[];
  weightUnit: WeightUnit;
  isBodyweight: boolean;
}

type MetricKey = 'estimated1RM' | 'maxReps' | 'maxWeight';

export const ExerciseProgressChart: React.FC<ExerciseProgressChartProps> = ({
  points,
  weightUnit,
  isBodyweight,
}) => {
  const defaultMetric: MetricKey =
    isBodyweight && points.every((p) => p.estimated1RM === 0) ? 'maxReps' : 'estimated1RM';
  const [metric, setMetric] = useState<MetricKey>(defaultMetric);

  if (points.length === 0) {
    return null;
  }

  // 直近12セッションまで表示
  const sliced = points.slice(-12);
  const values = sliced.map((p) => p[metric]);
  const maxVal = Math.max(...values);
  const minVal = Math.min(...values);
  const latestVal = values[values.length - 1];

  const unitLabel = metric === 'maxReps' ? '回' : weightUnit;

  // SVG 座標計算
  const width = 320;
  const height = 124;
  const padX = 20;
  const padTop = 18;
  const padBottom = 24;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const range = maxVal - minVal;
  const coords = sliced.map((p, idx) => {
    const x =
      sliced.length === 1 ? padX + innerW / 2 : padX + (idx / (sliced.length - 1)) * innerW;
    const norm = range === 0 ? 0.5 : (p[metric] - minVal) / range;
    const y = padTop + innerH - norm * innerH;
    return { x, y, value: p[metric], date: p.date };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    coords.length >= 2
      ? `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} L ${coords[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`
      : '';

  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-3 dark:border-slate-800 dark:bg-slate-800/50">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1 rounded-lg bg-slate-200/70 p-0.5 dark:bg-slate-900">
          {!isBodyweight || points.some((p) => p.estimated1RM > 0) ? (
            <button
              type="button"
              onClick={() => setMetric('estimated1RM')}
              className={`rounded-md px-2 py-1 text-[11px] font-bold ${
                metric === 'estimated1RM'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              推定1RM
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => setMetric('maxReps')}
            className={`rounded-md px-2 py-1 text-[11px] font-bold ${
              metric === 'maxReps'
                ? 'bg-emerald-600 text-white'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            最高回数
          </button>
          {!isBodyweight || points.some((p) => p.maxWeight > 0) ? (
            <button
              type="button"
              onClick={() => setMetric('maxWeight')}
              className={`rounded-md px-2 py-1 text-[11px] font-bold ${
                metric === 'maxWeight'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              最大重量
            </button>
          ) : null}
        </div>

        <div className="text-right text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            最高{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">
              {maxVal}
              {unitLabel}
            </strong>
          </span>
          <span className="mx-1.5">/</span>
          <span>
            最新{' '}
            <strong className="text-slate-800 dark:text-slate-100">
              {latestVal}
              {unitLabel}
            </strong>
          </span>
        </div>
      </div>

      <div className="mt-2">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-32 w-full overflow-visible"
          role="img"
          aria-label="推移ミニグラフ"
        >
          <defs>
            <linearGradient id="progressAreaGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#10b981" stopOpacity="0.32" />
              <stop offset="100%" stopColor="#10b981" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {/* 水平ガイドライン */}
          <line
            x1={padX}
            y1={padTop}
            x2={width - padX}
            y2={padTop}
            stroke="currentColor"
            strokeOpacity="0.1"
            strokeDasharray="3 3"
          />
          <line
            x1={padX}
            y1={padTop + innerH}
            x2={width - padX}
            y2={padTop + innerH}
            stroke="currentColor"
            strokeOpacity="0.14"
          />

          {areaPath && <path d={areaPath} fill="url(#progressAreaGrad)" />}
          {coords.length >= 2 && (
            <path
              d={linePath}
              fill="none"
              stroke="#10b981"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coords.map((c, idx) => {
            const isFirst = idx === 0;
            const isLast = idx === coords.length - 1;
            const isPeak = c.value === maxVal && maxVal > 0;
            return (
              <g key={`${c.date}-${idx}`}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isPeak ? 4.2 : 3.2}
                  fill={isPeak ? '#f59e0b' : '#10b981'}
                  stroke="#0f172a"
                  strokeWidth="1.2"
                />
                {(isFirst || isLast || (isPeak && sliced.length <= 8)) && (
                  <text
                    x={c.x}
                    y={c.y - 7}
                    textAnchor="middle"
                    className="fill-slate-600 text-[9px] font-bold dark:fill-slate-300"
                  >
                    {c.value}
                  </text>
                )}
                {(isFirst || isLast) && (
                  <text
                    x={c.x}
                    y={height - 6}
                    textAnchor={isFirst && !isLast ? 'start' : isLast && !isFirst ? 'end' : 'middle'}
                    className="fill-slate-400 text-[9px]"
                  >
                    {formatShortDate(c.date)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
};
