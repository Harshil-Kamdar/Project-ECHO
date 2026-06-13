/**
 * Heat Map Visualization Component
 * Shows time-series sentiment/empathy data as a heat map
 */

import React from 'react';
import { TranscriptEntry, EmpathyAnalysis } from '../types/echo';
import { useTheme } from '../contexts/ThemeContext';

interface TimeSeriesPoint {
  timestamp: number;
  empathyScore?: number; // 1-5 for scheduler/provider
  sentimentScore?: number; // -1 to 1 for patient (negative to positive)
  speaker: 'provider' | 'patient';
}

interface HeatMapProps {
  transcript: TranscriptEntry[];
  empathyAnalysis?: EmpathyAnalysis;
  width?: number;
  height?: number;
}

export const HeatMap: React.FC<HeatMapProps> = ({
  transcript,
  empathyAnalysis,
  width = 800,
  height = 200,
}) => {
  const { theme } = useTheme();
  // Generate time-series data from transcript using actual empathy analysis
  const generateTimeSeries = (): TimeSeriesPoint[] => {
    if (transcript.length === 0) return [];

    const startTime = transcript[0].timestamp;
    const endTime = transcript[transcript.length - 1].timestamp;
    const duration = endTime - startTime;

    // Get overall empathy score from analysis (validated CARE scale)
    let overallEmpathyScore: number | undefined;
    if (empathyAnalysis) {
      if (empathyAnalysis.care_score) {
        overallEmpathyScore = empathyAnalysis.care_score.overall_score;
      } else if (empathyAnalysis.scheduler_score) {
        overallEmpathyScore = empathyAnalysis.scheduler_score.overall_score;
      }
    }

    // Create time buckets (e.g., 10-second intervals)
    const bucketSize = Math.max(10000, duration / 50); // 50 buckets or 10s minimum
    const buckets: { [key: number]: { provider: string[]; patient: string[] } } = {};

    transcript.forEach((entry) => {
      const bucketIndex = Math.floor((entry.timestamp - startTime) / bucketSize);
      if (!buckets[bucketIndex]) {
        buckets[bucketIndex] = { provider: [], patient: [] };
      }
      if (entry.speaker === 'provider' || entry.speaker === 'scheduler') {
        buckets[bucketIndex].provider.push(entry.text);
      } else if (entry.speaker === 'patient') {
        buckets[bucketIndex].patient.push(entry.text);
      }
    });

    // Convert buckets to time-series points
    const points: TimeSeriesPoint[] = [];
    Object.keys(buckets)
      .map(Number)
      .sort((a, b) => a - b)
      .forEach((bucketIndex) => {
        const bucketTime = startTime + bucketIndex * bucketSize;
        const bucket = buckets[bucketIndex];

        // Use actual empathy score from analysis, with variation based on text content
        if (bucket.provider.length > 0 && overallEmpathyScore !== undefined) {
          const providerText = bucket.provider.join(' ').toLowerCase();
          
          // Start with the validated CARE overall score
          let empathyScore = overallEmpathyScore;
          
          // Apply small variations based on specific empathetic indicators
          // This maintains the validated CARE scale while showing temporal variation
          const empatheticIndicators = ['thank', 'appreciate', 'understand', 'sorry', 'concerned', 'help'];
          const lessEmpatheticIndicators = ['hurry', 'busy', 'can\'t', 'unable'];
          
          const empatheticCount = empatheticIndicators.filter((w) => providerText.includes(w)).length;
          const lessEmpatheticCount = lessEmpatheticIndicators.filter((w) => providerText.includes(w)).length;
          
          // Small variation (±0.3) to show temporal changes while maintaining CARE scale validity
          if (empatheticCount > lessEmpatheticCount) {
            empathyScore = Math.min(5, overallEmpathyScore + 0.2);
          } else if (lessEmpatheticCount > empatheticCount) {
            empathyScore = Math.max(1, overallEmpathyScore - 0.2);
          }

          points.push({
            timestamp: bucketTime,
            empathyScore,
            speaker: 'provider',
          });
        } else if (bucket.provider.length > 0) {
          // Fallback if no analysis available
          const providerText = bucket.provider.join(' ').toLowerCase();
          let empathyScore = 3; // Default neutral

          if (providerText.includes('thank') || providerText.includes('appreciate')) {
            empathyScore = 4;
          }
          if (providerText.includes('sorry') || providerText.includes('understand')) {
            empathyScore = 4.5;
          }
          if (providerText.includes('hurry') || providerText.includes('busy')) {
            empathyScore = 2;
          }

          points.push({
            timestamp: bucketTime,
            empathyScore,
            speaker: 'provider',
          });
        }

        // Calculate sentiment score for patient (improved heuristics)
        if (bucket.patient.length > 0) {
          const patientText = bucket.patient.join(' ').toLowerCase();
          let sentimentScore = 0; // Neutral

          // Enhanced sentiment detection
          const positiveWords = ['thank', 'appreciate', 'helpful', 'great', 'good', 'yes', 'perfect', 'wonderful', 'excellent'];
          const negativeWords = ['frustrated', 'worried', 'concerned', 'disappointed', 'no', 'difficult', 'problem', 'issue'];

          const positiveCount = positiveWords.filter((w) => patientText.includes(w)).length;
          const negativeCount = negativeWords.filter((w) => patientText.includes(w)).length;

          if (positiveCount > negativeCount) {
            sentimentScore = Math.min(1, positiveCount * 0.25);
          } else if (negativeCount > positiveCount) {
            sentimentScore = Math.max(-1, -negativeCount * 0.25);
          }

          points.push({
            timestamp: bucketTime,
            sentimentScore,
            speaker: 'patient',
          });
        }
      });

    return points;
  };

  const timeSeries = generateTimeSeries();

  if (timeSeries.length === 0) {
    return (
      <div className={`flex items-center justify-center h-full ${
        theme === 'dark' ? 'text-gray-400' : 'text-gray-500'
      }`}>
        <p>No data available for heat map</p>
      </div>
    );
  }

  const startTime = transcript[0]?.timestamp || Date.now();
  const endTime = transcript[transcript.length - 1]?.timestamp || Date.now();
  const duration = endTime - startTime;

  const getColor = (value: number, type: 'empathy' | 'sentiment'): string => {
    if (type === 'empathy') {
      // Empathy: 1-5 scale (validated CARE scale), green (high) to red (low)
      // Using actual empathy analysis data ensures accuracy
      const normalized = (value - 1) / 4; // 0-1
      if (normalized >= 0.8) return '#10b981'; // green-500 (4.2-5.0)
      if (normalized >= 0.6) return '#84cc16'; // lime-500 (3.4-4.2)
      if (normalized >= 0.4) return '#eab308'; // yellow-500 (2.6-3.4)
      if (normalized >= 0.2) return '#f97316'; // orange-500 (1.8-2.6)
      return '#ef4444'; // red-500 (1.0-1.8)
    } else {
      // Sentiment: -1 to 1, red (negative) to green (positive)
      const normalized = (value + 1) / 2; // 0-1
      if (normalized >= 0.8) return '#10b981'; // green-500
      if (normalized >= 0.6) return '#84cc16'; // lime-500
      if (normalized >= 0.4) return '#eab308'; // yellow-500
      if (normalized >= 0.2) return '#f97316'; // orange-500
      return '#ef4444'; // red-500
    }
  };

  const cellWidth = width / Math.max(timeSeries.length, 1);
  const cellHeight = height / 2; // Split for empathy and sentiment

  return (
    <div className="w-full">
      <div className="mb-4">
        <h3 className={`text-lg font-semibold mb-2 ${
          theme === 'dark' ? 'text-gray-100' : 'text-gray-800'
        }`}>
          Time-Series Heat Map
        </h3>
        <div className={`flex items-center space-x-4 text-sm ${
          theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
        }`}>
          <div className="flex items-center">
            <div className="w-4 h-4 bg-green-500 rounded mr-2" />
            <span>High Empathy / Positive Sentiment</span>
          </div>
          <div className="flex items-center">
            <div className="w-4 h-4 bg-yellow-500 rounded mr-2" />
            <span>Moderate</span>
          </div>
          <div className="flex items-center">
            <div className="w-4 h-4 bg-red-500 rounded mr-2" />
            <span>Low Empathy / Negative Sentiment</span>
          </div>
        </div>
      </div>

      <div className={`rounded-lg border p-4 ${
        theme === 'dark' ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'
      }`}>
        <svg width={width} height={height + 60} className="w-full">
          {/* Empathy row (top) */}
          <g>
            <text
              x={10}
              y={15}
              className={`text-xs font-medium ${
                theme === 'dark' ? 'fill-gray-300' : 'fill-gray-700'
              }`}
            >
              Scheduler Empathy
            </text>
            {timeSeries
              .filter((p) => p.speaker === 'provider' && p.empathyScore !== undefined)
              .map((point, index) => {
                const x = (index / timeSeries.length) * width;
                const color = getColor(point.empathyScore!, 'empathy');
                return (
                  <rect
                    key={`empathy-${index}`}
                    x={x}
                    y={25}
                    width={cellWidth}
                    height={cellHeight}
                    fill={color}
                    opacity={0.8}
                    className="hover:opacity-100 transition-opacity"
                  >
                    <title>
                      {new Date(point.timestamp).toLocaleTimeString()}: Empathy{' '}
                      {point.empathyScore?.toFixed(1)}/5
                    </title>
                  </rect>
                );
              })}
          </g>

          {/* Sentiment row (bottom) */}
          <g>
            <text
              x={10}
              y={cellHeight + 40}
              className={`text-xs font-medium ${
                theme === 'dark' ? 'fill-gray-300' : 'fill-gray-700'
              }`}
            >
              Patient Sentiment
            </text>
            {timeSeries
              .filter((p) => p.speaker === 'patient' && p.sentimentScore !== undefined)
              .map((point, index) => {
                const x = (index / timeSeries.length) * width;
                const color = getColor(point.sentimentScore!, 'sentiment');
                return (
                  <rect
                    key={`sentiment-${index}`}
                    x={x}
                    y={cellHeight + 50}
                    width={cellWidth}
                    height={cellHeight}
                    fill={color}
                    opacity={0.8}
                    className="hover:opacity-100 transition-opacity"
                  >
                    <title>
                      {new Date(point.timestamp).toLocaleTimeString()}: Sentiment{' '}
                      {point.sentimentScore?.toFixed(2)}
                    </title>
                  </rect>
                );
              })}
          </g>

          {/* Timeline axis */}
          <line
            x1={0}
            y1={height + 30}
            x2={width}
            y2={height + 30}
            stroke={theme === 'dark' ? '#4b5563' : '#e5e7eb'}
            strokeWidth={1}
          />
          {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
            const x = ratio * width;
            const time = startTime + ratio * duration;
            return (
              <g key={`tick-${ratio}`}>
                <line
                  x1={x}
                  y1={height + 30}
                  x2={x}
                  y2={height + 35}
                  stroke={theme === 'dark' ? '#6b7280' : '#9ca3af'}
                  strokeWidth={1}
                />
                <text
                  x={x}
                  y={height + 50}
                  textAnchor="middle"
                  className={`text-xs ${
                    theme === 'dark' ? 'fill-gray-400' : 'fill-gray-600'
                  }`}
                >
                  {new Date(time).toLocaleTimeString()}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className={`mt-4 text-sm ${
        theme === 'dark' ? 'text-gray-400' : 'text-gray-600'
      }`}>
        <p>
          <strong>Interpretation:</strong> The heat map shows how the Scheduler's
          empathy (top row) correlates with the Patient's sentiment (bottom row)
          over time. Green indicates high empathy/positive sentiment, red indicates
          low empathy/negative sentiment. Look for patterns where increased empathy
          (green in top row) leads to improved patient sentiment (green in bottom row).
        </p>
      </div>
    </div>
  );
};

