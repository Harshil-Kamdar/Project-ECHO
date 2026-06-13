/**
 * Real-time Scoring Engine
 * Provides incremental scoring for empathy and bias as conversation progresses
 */

import { TranscriptEntry, EmpathyAnalysis, Insight9BiasScorecard } from '../../types/echo';
import { ILLMService } from '../../types/services';

export interface LiveScores {
  empathy: {
    overall: number; // 1-5
    connect?: number;
    appreciate?: number;
    respond?: number;
    empower?: number;
    lastUpdated: number;
  };
  bias: {
    overallRisk: 'Low' | 'Medium' | 'High';
    highestDimension: {
      name: string;
      score: number; // 0-3
    };
    dimensions: {
      [key: string]: number; // 0-3
    };
    lastUpdated: number;
  };
}

export class ScoringEngine {
  private llmService: ILLMService;
  private scoringInterval: number = 10000; // Score every 10 seconds
  private minEntriesForScoring: number = 3; // Minimum transcript entries needed
  private lastScoringTime: number = 0;
  private cachedScores: LiveScores | null = null;

  constructor(llmService: ILLMService) {
    this.llmService = llmService;
  }

  /**
   * Calculate live scores from current transcript
   * Uses incremental analysis - only analyzes new entries since last scoring
   */
  async calculateLiveScores(
    transcript: TranscriptEntry[],
    roleType: 'scheduler' | 'clinical',
    forceUpdate: boolean = false
  ): Promise<LiveScores> {
    // Don't score if we don't have enough entries
    if (transcript.length < this.minEntriesForScoring) {
      return this.getDefaultScores();
    }

    // Throttle scoring to avoid too many API calls
    const now = Date.now();
    if (!forceUpdate && now - this.lastScoringTime < this.scoringInterval) {
      return this.cachedScores || this.getDefaultScores();
    }

    try {
      // Get recent entries (last 10 entries or all if less than 10)
      const recentEntries = transcript.slice(-10);
      
      // Calculate empathy score
      const empathyAnalysis = await this.llmService.analyzeEmpathy(
        recentEntries,
        roleType
      );

      // Calculate bias score (use full transcript for context)
      const biasScorecard = await this.llmService.detectBias(transcript);

      // Extract scores
      const scores: LiveScores = {
        empathy: this.extractEmpathyScores(empathyAnalysis, roleType),
        bias: this.extractBiasScores(biasScorecard),
      };

      this.cachedScores = scores;
      this.lastScoringTime = now;

      return scores;
    } catch (error) {
      console.error('Error calculating live scores:', error);
      return this.cachedScores || this.getDefaultScores();
    }
  }

  /**
   * Quick score calculation using heuristics (faster, less accurate)
   * Used for real-time updates between full LLM analysis
   */
  calculateQuickScores(transcript: TranscriptEntry[]): Partial<LiveScores> {
    if (transcript.length === 0) {
      return {};
    }

    // Simple heuristics based on keywords
    const providerText = transcript
      .filter((e) => e.speaker === 'provider')
      .map((e) => e.text.toLowerCase())
      .join(' ');

    const empathyKeywords = {
      positive: ['thank', 'appreciate', 'understand', 'sorry', 'help', 'support'],
      negative: ['hurry', 'busy', 'can\'t', 'won\'t', 'no time'],
    };

    let empathyScore = 3; // Neutral
    const positiveCount = empathyKeywords.positive.filter((kw) =>
      providerText.includes(kw)
    ).length;
    const negativeCount = empathyKeywords.negative.filter((kw) =>
      providerText.includes(kw)
    ).length;

    if (positiveCount > negativeCount) {
      empathyScore = Math.min(5, 3 + positiveCount * 0.3);
    } else if (negativeCount > positiveCount) {
      empathyScore = Math.max(1, 3 - negativeCount * 0.3);
    }

    return {
      empathy: {
        overall: empathyScore,
        lastUpdated: Date.now(),
      },
    };
  }

  private extractEmpathyScores(
    analysis: EmpathyAnalysis,
    roleType: 'scheduler' | 'clinical'
  ): LiveScores['empathy'] {
    if (roleType === 'clinical' && analysis.care_score) {
      return {
        overall: analysis.care_score.overall_score,
        connect: analysis.care_score.connect.score,
        appreciate: analysis.care_score.appreciate.score,
        respond: analysis.care_score.respond.score,
        empower: analysis.care_score.empower.score,
        lastUpdated: Date.now(),
      };
    } else if (analysis.scheduler_score) {
      return {
        overall: analysis.scheduler_score.overall_score,
        connect: analysis.scheduler_score.connect?.score,
        appreciate: analysis.scheduler_score.appreciate?.score,
        respond: analysis.scheduler_score.respond?.score,
        empower: analysis.scheduler_score.empower?.score,
        lastUpdated: Date.now(),
      };
    }

    return {
      overall: 3,
      lastUpdated: Date.now(),
    };
  }

  private extractBiasScores(scorecard: Insight9BiasScorecard): LiveScores['bias'] {
    const dimensions: { [key: string]: number } = {};
    let highestScore = 0;
    let highestDimension = 'None';

    Object.entries(scorecard.dimensions).forEach(([key, dimension]) => {
      dimensions[key] = dimension.score;
      if (dimension.score > highestScore) {
        highestScore = dimension.score;
        highestDimension = key.replace(/_/g, ' ');
      }
    });

    return {
      overallRisk: scorecard.overall_bias_risk,
      highestDimension: {
        name: highestDimension,
        score: highestScore,
      },
      dimensions,
      lastUpdated: Date.now(),
    };
  }

  private getDefaultScores(): LiveScores {
    return {
      empathy: {
        overall: 0,
        lastUpdated: 0,
      },
      bias: {
        overallRisk: 'Low',
        highestDimension: {
          name: 'None',
          score: 0,
        },
        dimensions: {},
        lastUpdated: 0,
      },
    };
  }
}

