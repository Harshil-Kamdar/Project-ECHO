/**
 * Spider Chart (Radar Chart) Component
 * Displays multi-dimensional data in a spider/radar format
 */

import React from 'react';

interface SpiderChartProps {
  data: Array<{ label: string; value: number; max: number }>;
  size?: number;
  color?: string;
  showLabels?: boolean;
  labelFontSize?: number;
}

export const SpiderChart: React.FC<SpiderChartProps> = ({
  data,
  size = 200,
  color = '#40e0d0', // Turquoise/teal
  showLabels = true,
  labelFontSize = 9,
}) => {
  const centerX = size / 2;
  const centerY = size / 2;
  const radius = size * 0.4;

  // Calculate points for each axis
  const axes = data.map((item, index) => {
    const angle = (index * 2 * Math.PI) / data.length - Math.PI / 2; // Start at top
    const x = centerX + radius * Math.cos(angle);
    const y = centerY + radius * Math.sin(angle);
    return { x, y, angle, label: item.label, value: item.value, max: item.max };
  });

  // Calculate data points (normalized to 0-1)
  const dataPoints = axes.map((axis) => {
    const normalizedValue = axis.value / axis.max;
    const dataRadius = radius * normalizedValue;
    const x = centerX + dataRadius * Math.cos(axis.angle);
    const y = centerY + dataRadius * Math.sin(axis.angle);
    return { x, y };
  });

  // Create path for the filled area
  const pathData = dataPoints
    .map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`)
    .join(' ') + ' Z';

  return (
    <div className="flex flex-col items-center">
      <svg width={size} height={size} className="overflow-visible">
        {/* Grid circles */}
        {[0.25, 0.5, 0.75, 1].map((scale) => (
          <circle
            key={scale}
            cx={centerX}
            cy={centerY}
            r={radius * scale}
            fill="none"
            stroke="#e5e7eb"
            strokeWidth={0.5}
            opacity={0.5}
          />
        ))}

        {/* Axes lines */}
        {axes.map((axis, index) => (
          <line
            key={`axis-${index}`}
            x1={centerX}
            y1={centerY}
            x2={axis.x}
            y2={axis.y}
            stroke="#d1d5db"
            strokeWidth={1}
            opacity={0.3}
          />
        ))}

        {/* Filled area */}
        <path
          d={pathData}
          fill={color}
          fillOpacity={0.3}
          stroke={color}
          strokeWidth={2}
        />

        {/* Data points */}
        {dataPoints.map((point, index) => (
          <circle
            key={`point-${index}`}
            cx={point.x}
            cy={point.y}
            r={4}
            fill={color}
            stroke="#fff"
            strokeWidth={1.5}
          />
        ))}

        {/* Labels */}
        {showLabels &&
          axes.map((axis, index) => {
            const labelRadius = radius * 1.25;
            const labelX = centerX + labelRadius * Math.cos(axis.angle);
            const labelY = centerY + labelRadius * Math.sin(axis.angle);
            // For bias dimensions, show full name
            const displayLabel = axis.label.length > 8 ? axis.label : axis.label;
            return (
              <text
                key={`label-${index}`}
                x={labelX}
                y={labelY}
                textAnchor="middle"
                dominantBaseline="middle"
                className="font-semibold fill-gray-800"
                style={{ fontSize: `${labelFontSize}px` }}
              >
                {displayLabel}
              </text>
            );
          })}
      </svg>
    </div>
  );
};
