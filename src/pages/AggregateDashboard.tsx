/**
 * Aggregate Dashboard
 * Report Card view showing consolidated metrics for a specific user across multiple calls
 */

import React, { useState, useEffect } from 'react';
import { TrendingUp, AlertTriangle, BarChart3, User, Calendar, Award, TrendingDown } from 'lucide-react';
import { ConversationAnalysis, UserRole } from '../types/echo';
import { useTheme } from '../contexts/ThemeContext';

interface AggregateMetrics {
  totalCalls: number;
  averageEmpathyScore: number;
  averageBiasRisk: number;
  empathyTrend: 'improving' | 'stable' | 'declining';
  biasTrend: 'improving' | 'stable' | 'declining';
  careComponents: {
    connect: { average: number; trend: number };
    appreciate: { average: number; trend: number };
    respond: { average: number; trend: number };
    empower: { average: number; trend: number };
  };
  biasDimensions: {
    [key: string]: { average: number; trend: number };
  };
  recentCalls: Array<{
    callId: string;
    date: number;
    empathyScore: number;
    biasRisk: string;
  }>;
}

interface AggregateDashboardProps {
  userName: string;
  roleType: UserRole;
  calls: Array<{
    callId: string;
    timestamp: number;
    analysis?: ConversationAnalysis;
  }>;
}

export const AggregateDashboard: React.FC<AggregateDashboardProps> = ({
  userName,
  roleType,
  calls,
}) => {
  const { theme } = useTheme();
  const [metrics, setMetrics] = useState<AggregateMetrics | null>(null);

  useEffect(() => {
    if (calls.length === 0) {
      setMetrics(null);
      return;
    }

    // Calculate aggregate metrics
    const analyzedCalls = calls.filter((call) => call.analysis);
    
    if (analyzedCalls.length === 0) {
      setMetrics(null);
      return;
    }

    // Calculate empathy scores
    const empathyScores: number[] = [];
    const careComponents = {
      connect: [] as number[],
      appreciate: [] as number[],
      respond: [] as number[],
      empower: [] as number[],
    };

    analyzedCalls.forEach((call) => {
      if (call.analysis?.empathy_analysis) {
        const empathyAnalysis = call.analysis.empathy_analysis;
        let overallScore: number | undefined;
        let connect: number | undefined;
        let appreciate: number | undefined;
        let respond: number | undefined;
        let empower: number | undefined;

        if (roleType === 'clinical' && empathyAnalysis.care_score) {
          overallScore = empathyAnalysis.care_score.overall_score;
          connect = empathyAnalysis.care_score.connect.score;
          appreciate = empathyAnalysis.care_score.appreciate.score;
          respond = empathyAnalysis.care_score.respond.score;
          empower = empathyAnalysis.care_score.empower.score;
        } else if (empathyAnalysis.scheduler_score) {
          overallScore = empathyAnalysis.scheduler_score.overall_score;
          connect = empathyAnalysis.scheduler_score.connect.score;
          appreciate = empathyAnalysis.scheduler_score.appreciate.score;
          respond = empathyAnalysis.scheduler_score.respond.score;
          empower = empathyAnalysis.scheduler_score.empower.score;
        }

        if (overallScore !== undefined) {
          empathyScores.push(overallScore);
        }
        if (connect !== undefined) careComponents.connect.push(connect);
        if (appreciate !== undefined) careComponents.appreciate.push(appreciate);
        if (respond !== undefined) careComponents.respond.push(respond);
        if (empower !== undefined) careComponents.empower.push(empower);
      }
    });

    // Calculate bias scores
    const biasRisks: Array<'Low' | 'Medium' | 'High'> = [];
    const biasDimensions: { [key: string]: number[] } = {};

    analyzedCalls.forEach((call) => {
      if (call.analysis?.bias_scorecard) {
        const biasScorecard = call.analysis.bias_scorecard;
        biasRisks.push(biasScorecard.overall_bias_risk);

        Object.entries(biasScorecard.dimensions).forEach(([key, dimension]) => {
          if (!biasDimensions[key]) {
            biasDimensions[key] = [];
          }
          biasDimensions[key].push(dimension.score);
        });
      }
    });

    // Calculate averages
    const averageEmpathyScore =
      empathyScores.length > 0
        ? empathyScores.reduce((a, b) => a + b, 0) / empathyScores.length
        : 0;

    const averageBiasRisk =
      biasRisks.length > 0
        ? biasRisks.reduce((acc, risk) => {
            const value = risk === 'Low' ? 0 : risk === 'Medium' ? 1 : 2;
            return acc + value;
          }, 0) / biasRisks.length
        : 0;

    // Calculate trends (comparing first half vs second half)
    const halfPoint = Math.floor(analyzedCalls.length / 2);
    const firstHalfEmpathy = empathyScores.slice(0, halfPoint);
    const secondHalfEmpathy = empathyScores.slice(halfPoint);

    const firstHalfAvg =
      firstHalfEmpathy.length > 0
        ? firstHalfEmpathy.reduce((a, b) => a + b, 0) / firstHalfEmpathy.length
        : 0;
    const secondHalfAvg =
      secondHalfEmpathy.length > 0
        ? secondHalfEmpathy.reduce((a, b) => a + b, 0) / secondHalfEmpathy.length
        : 0;

    const empathyTrend =
      secondHalfAvg > firstHalfAvg + 0.1
        ? 'improving'
        : secondHalfAvg < firstHalfAvg - 0.1
        ? 'declining'
        : 'stable';

    // Calculate CARE component averages and trends
    const careComponentAverages = {
      connect: {
        average:
          careComponents.connect.length > 0
            ? careComponents.connect.reduce((a, b) => a + b, 0) / careComponents.connect.length
            : 0,
        trend: 0,
      },
      appreciate: {
        average:
          careComponents.appreciate.length > 0
            ? careComponents.appreciate.reduce((a, b) => a + b, 0) / careComponents.appreciate.length
            : 0,
        trend: 0,
      },
      respond: {
        average:
          careComponents.respond.length > 0
            ? careComponents.respond.reduce((a, b) => a + b, 0) / careComponents.respond.length
            : 0,
        trend: 0,
      },
      empower: {
        average:
          careComponents.empower.length > 0
            ? careComponents.empower.reduce((a, b) => a + b, 0) / careComponents.empower.length
            : 0,
        trend: 0,
      },
    };

    // Calculate trends for each component
    Object.keys(careComponentAverages).forEach((key) => {
      const componentKey = key as keyof typeof careComponents;
      const firstHalf = careComponents[componentKey].slice(0, halfPoint);
      const secondHalf = careComponents[componentKey].slice(halfPoint);
      const firstAvg = firstHalf.length > 0 ? firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length : 0;
      const secondAvg = secondHalf.length > 0 ? secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length : 0;
      careComponentAverages[componentKey].trend = secondAvg - firstAvg;
    });

    // Calculate bias dimension averages
    const biasDimensionAverages: { [key: string]: { average: number; trend: number } } = {};
    Object.entries(biasDimensions).forEach(([key, scores]) => {
      const average = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;
      const firstHalf = scores.slice(0, halfPoint);
      const secondHalf = scores.slice(halfPoint);
      const firstAvg = firstHalf.length > 0 ? firstHalf.reduce((a, b) => a + b, 0) / firstHalf.length : 0;
      const secondAvg = secondHalf.length > 0 ? secondHalf.reduce((a, b) => a + b, 0) / secondHalf.length : 0;
      biasDimensionAverages[key] = {
        average,
        trend: secondAvg - firstAvg,
      };
    });

    // Get recent calls
    const recentCalls = analyzedCalls
      .slice(-10)
      .reverse()
      .map((call) => {
        let empathyScore = 0;
        let biasRisk: 'Low' | 'Medium' | 'High' = 'Low';

        if (call.analysis?.empathy_analysis) {
          const empathyAnalysis = call.analysis.empathy_analysis;
          if (roleType === 'clinical' && empathyAnalysis.care_score) {
            empathyScore = empathyAnalysis.care_score.overall_score;
          } else if (empathyAnalysis.scheduler_score) {
            empathyScore = empathyAnalysis.scheduler_score.overall_score;
          }
        }

        if (call.analysis?.bias_scorecard) {
          biasRisk = call.analysis.bias_scorecard.overall_bias_risk;
        }

        return {
          callId: call.callId,
          date: call.timestamp,
          empathyScore,
          biasRisk,
        };
      });

    setMetrics({
      totalCalls: analyzedCalls.length,
      averageEmpathyScore,
      averageBiasRisk,
      empathyTrend,
      biasTrend: averageBiasRisk < 0.5 ? 'improving' : averageBiasRisk > 1.5 ? 'declining' : 'stable',
      careComponents: careComponentAverages,
      biasDimensions: biasDimensionAverages,
      recentCalls,
    });
  }, [calls, roleType]);

  const getScoreColor = (score: number, max: number = 5) => {
    const percentage = (score / max) * 100;
    if (percentage >= 80) return 'text-green-600';
    if (percentage >= 60) return 'text-yellow-600';
    return 'text-red-600';
  };

  const getBiasRiskColor = (risk: string) => {
    if (theme === 'dark') {
      switch (risk) {
        case 'Low':
          return 'text-green-400 bg-green-900/30';
        case 'Medium':
          return 'text-yellow-400 bg-yellow-900/30';
        case 'High':
          return 'text-red-400 bg-red-900/30';
        default:
          return 'text-gray-400 bg-gray-800/50';
      }
    } else {
      switch (risk) {
        case 'Low':
          return 'text-green-600 bg-green-50';
        case 'Medium':
          return 'text-yellow-600 bg-yellow-50';
        case 'High':
          return 'text-red-600 bg-red-50';
        default:
          return 'text-gray-600 bg-gray-50';
      }
    }
  };

  if (!metrics) {
    return (
      <div className="flex-1 flex items-center justify-center bg-gray-50">
        <div className="text-center text-gray-600">
          <User className="w-16 h-16 mx-auto mb-4 opacity-50 text-gray-400" />
          <p className="text-lg font-medium mb-2 text-gray-800">No data available</p>
          <p className="text-sm">No analyzed calls found for {userName}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-white">
      {/* Header */}
      <div className="bg-teal-50 border-b border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-semibold text-gray-800 flex items-center">
              <Award className="w-5 h-5 mr-2 text-gray-800" />
              {userName} - Performance Report Card
            </h2>
            <p className="text-xs mt-1 text-gray-600">
              {metrics.totalCalls} calls analyzed • {new Date(calls[0]?.timestamp || Date.now()).toLocaleDateString()} -{' '}
              {new Date(calls[calls.length - 1]?.timestamp || Date.now()).toLocaleDateString()}
            </p>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-4">
        {/* Overall Summary */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* Average Empathy Score */}
          <div className="rounded-lg shadow-sm p-6 bg-white border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                <TrendingUp className="w-5 h-5 mr-2 text-gray-800" />
                Average Empathy
              </h3>
              {metrics.empathyTrend === 'improving' && (
                <TrendingUp className="w-5 h-5 text-green-500" />
              )}
              {metrics.empathyTrend === 'declining' && (
                <TrendingDown className="w-5 h-5 text-red-500" />
              )}
              {metrics.empathyTrend === 'stable' && (
                <BarChart3 className="w-5 h-5 text-yellow-500" />
              )}
            </div>
            <div className="text-center">
              <div className={`text-4xl font-bold mb-2 ${getScoreColor(metrics.averageEmpathyScore)}`}>
                {metrics.averageEmpathyScore.toFixed(1)}
              </div>
              <div className="text-sm text-gray-600 mb-1">(Average of 4 CARE components)</div>
              <div className="text-xs text-gray-500">
                Trend: {metrics.empathyTrend === 'improving' ? '↑ Improving' : metrics.empathyTrend === 'declining' ? '↓ Declining' : '→ Stable'}
              </div>
            </div>
          </div>

          {/* Average Bias Risk */}
          <div className="rounded-lg shadow-sm p-6 bg-white border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                <AlertTriangle className="w-5 h-5 mr-2 text-gray-800" />
                Average Bias Risk
              </h3>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold mb-2 text-gray-800">
                {metrics.averageBiasRisk < 0.5
                  ? 'Low'
                  : metrics.averageBiasRisk < 1.5
                  ? 'Medium'
                  : 'High'}
              </div>
              <div className="text-sm text-gray-600 mb-1">Across all calls</div>
              <div className="text-xs text-gray-500">
                Trend: {metrics.biasTrend === 'improving' ? '↑ Improving' : metrics.biasTrend === 'declining' ? '↓ Declining' : '→ Stable'}
              </div>
            </div>
          </div>

          {/* Total Calls */}
          <div className="rounded-lg shadow-sm p-6 bg-white border border-gray-200">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-gray-800 flex items-center">
                <BarChart3 className="w-5 h-5 mr-2 text-gray-800" />
                Total Calls
              </h3>
            </div>
            <div className="text-center">
              <div className="text-4xl font-bold mb-2 text-gray-800">{metrics.totalCalls}</div>
              <div className="text-sm text-gray-600">Analyzed calls</div>
            </div>
          </div>
        </div>

        {/* CARE Components Breakdown */}
        <div className="rounded-lg shadow-sm p-6 bg-white border border-gray-200 mb-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-800">CARE Framework Components</h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {Object.entries(metrics.careComponents).map(([key, value]) => (
              <div key={key} className="text-center p-4 rounded-lg bg-gray-50 border border-gray-200">
                <div className={`text-2xl font-bold mb-1 ${getScoreColor(value.average)}`}>
                  {value.average.toFixed(1)}
                </div>
                <div className="text-sm text-gray-700 capitalize mb-2">{key}</div>
                <div className="text-xs text-gray-500">
                  {value.trend > 0.1 ? (
                    <span className="text-green-500">↑ +{value.trend.toFixed(1)}</span>
                  ) : value.trend < -0.1 ? (
                    <span className="text-red-500">↓ {value.trend.toFixed(1)}</span>
                  ) : (
                    <span className="text-yellow-500">→ Stable</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bias Dimensions */}
        <div className="rounded-lg shadow-sm p-6 bg-white border border-gray-200 mb-6">
          <h3 className="text-lg font-semibold mb-4 text-gray-800">Bias Dimensions</h3>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {Object.entries(metrics.biasDimensions).map(([key, value]) => (
              <div
                key={key}
                className="p-3 rounded-lg bg-gray-50 border border-gray-200 flex items-center justify-between"
              >
                <div>
                  <div className="text-sm font-medium text-gray-800 capitalize">
                    {key.replace(/_/g, ' ')}
                  </div>
                  <div className="text-xs text-gray-600 mt-1">
                    Avg: {value.average.toFixed(1)}/3
                  </div>
                </div>
                <div className="text-xs text-gray-500">
                  {value.trend > 0.1 ? (
                    <span className="text-red-500">↑ +{value.trend.toFixed(1)}</span>
                  ) : value.trend < -0.1 ? (
                    <span className="text-green-500">↓ {value.trend.toFixed(1)}</span>
                  ) : (
                    <span className="text-yellow-500">→</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recent Calls */}
        <div className="rounded-lg shadow-sm p-6 bg-white border border-gray-200">
          <h3 className="text-lg font-semibold mb-4 text-gray-800">Recent Calls</h3>
          <div className="space-y-2">
            {metrics.recentCalls.map((call) => (
              <div
                key={call.callId}
                className="flex items-center justify-between p-3 rounded-lg bg-gray-50 border border-gray-200"
              >
                <div className="flex items-center space-x-4">
                  <div className="text-sm font-medium text-gray-800">{call.callId}</div>
                  <div className="text-xs text-gray-500">
                    {new Date(call.date).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center space-x-4">
                  <div className="text-sm text-gray-800">
                    Empathy: <span className={getScoreColor(call.empathyScore)}>{call.empathyScore.toFixed(1)}</span>
                  </div>
                  <span
                    className={`px-2 py-1 rounded-full text-xs font-semibold ${getBiasRiskColor(
                      call.biasRisk
                    )}`}
                  >
                    {call.biasRisk}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
