'use client';

import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

export interface RadarPoint {
  subject: string;
  target: number;
  actual: number;
}

export function SkillRadarMap({
  data,
  targetLabel = 'Benchmark',
  actualLabel = 'Current',
  heightClass = 'h-64',
}: {
  data: RadarPoint[];
  targetLabel?: string;
  actualLabel?: string;
  heightClass?: string;
}) {
  if (data.length === 0) {
    return (
      <div className={`flex ${heightClass} items-center justify-center text-sm text-[#A5A5A5]`}>
        Not enough data points to render radar map.
      </div>
    );
  }

  return (
    <div className='w-full'>
      <div className={`${heightClass} w-full`}>
        <ResponsiveContainer width='100%' height='100%'>
          <RadarChart cx='50%' cy='50%' outerRadius='72%' data={data}>
            <PolarGrid
              gridType='polygon'
              stroke='var(--radar-grid)'
              radialLines
            />
            <PolarAngleAxis
              dataKey='subject'
              tick={{ fill: 'var(--radar-tick)', fontSize: 11, fontWeight: 500 }}
            />
            <PolarRadiusAxis
              domain={[0, 100]}
              tick={false}
              axisLine={false}
            />
            <Radar
              name={targetLabel}
              dataKey='target'
              stroke='#FFD500'
              strokeWidth={2}
              fill='#FFD500'
              fillOpacity={0.14}
            />
            <Radar
              name={actualLabel}
              dataKey='actual'
              stroke='#003CFF'
              strokeWidth={2}
              fill='#003CFF'
              fillOpacity={0.34}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'var(--tooltip-bg)',
                border: '1px solid var(--border-strong)',
                borderRadius: 0,
                color: 'var(--text-primary)',
                fontSize: '12px',
              }}
            />
          </RadarChart>
        </ResponsiveContainer>
      </div>

      <div className='mt-2 flex items-center justify-center gap-5 text-[11px] font-semibold uppercase tracking-wider text-[#A5A5A5]'>
        <span className='flex items-center gap-1.5'>
          <span className='inline-block size-2.5 border border-[#FFD500] bg-[#FFD500]/30' />
          {targetLabel}
        </span>
        <span className='flex items-center gap-1.5'>
          <span className='inline-block size-2.5 border border-[#003CFF] bg-[#003CFF]/50' />
          {actualLabel}
        </span>
      </div>
    </div>
  );
}
