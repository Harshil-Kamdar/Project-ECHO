/**
 * ECHO (Empathy- and Bias-Informed Conversational Feedback)
 * Core TypeScript interfaces for healthcare conversation analysis
 */

/**
 * User role types for context-aware analysis
 */
export type UserRole = 'scheduler' | 'clinical';

/**
 * INSIGHT-9 Bias Framework Dimensions
 * Each dimension scored 0 (None) to 3 (Severe)
 */
export interface BiasDimension {
  score: number; // 0-3
  reasoning: string;
  evidence: string; // Quote or snippet from transcript
}

export interface Insight9BiasScorecard {
  overall_bias_risk: 'Low' | 'Medium' | 'High';
  dimensions: {
    identity_respect: BiasDimension;
    language_accent: BiasDimension;
    race_ethnicity: BiasDimension;
    insurance_financial: BiasDimension;
    disability: BiasDimension;
    age: BiasDimension;
    weight_appearance: BiasDimension;
    mental_health: BiasDimension;
    gatekeeping: BiasDimension;
  };
}

/**
 * CARE Framework for Clinical Empathy Analysis
 * C: Connect (Name/Emotion recognition)
 * A: Appreciate (Validation)
 * R: Respond (Clarity)
 * E: Empower (Agency)
 */
export interface CareScore {
  connect: {
    score: number; // 1-5
    evidence: string[];
  };
  appreciate: {
    score: number; // 1-5
    evidence: string[];
  };
  respond: {
    score: number; // 1-5
    evidence: string[];
  };
  empower: {
    score: number; // 1-5
    evidence: string[];
  };
  overall_score: number; // Average of above, 1-5
}

/**
 * Scheduler-specific empathy metrics (using CARE framework)
 */
export interface SchedulerEmpathyScore {
  connect: {
    score: number; // 1-5
    evidence: string[];
  };
  appreciate: {
    score: number; // 1-5
    evidence: string[];
  };
  respond: {
    score: number; // 1-5
    evidence: string[];
  };
  empower: {
    score: number; // 1-5
    evidence: string[];
  };
  overall_score: number; // Average, 1-5
}

/**
 * Combined empathy analysis result
 */
export interface EmpathyAnalysis {
  role_type: UserRole;
  care_score?: CareScore; // For clinical role
  scheduler_score?: SchedulerEmpathyScore; // For scheduler role
  timestamp: number;
}

/**
 * Live nudge for real-time coaching
 */
export interface LiveNudge {
  text: string; // Max 10 words
  category: 'interruption' | 'empathy' | 'bias' | 'clarity' | 'engagement';
  severity: 'low' | 'medium' | 'high';
  timestamp: number;
}

/**
 * Transcript entry with speaker identification
 */
export interface TranscriptEntry {
  id: string;
  speaker: 'provider' | 'patient' | 'system';
  text: string;
  timestamp: number;
  confidence?: number; // For transcription confidence
}

/**
 * Full conversation analysis
 */
export interface ConversationAnalysis {
  transcript: TranscriptEntry[];
  empathy_analysis: EmpathyAnalysis;
  bias_scorecard: Insight9BiasScorecard;
  call_metadata: {
    duration_seconds: number;
    start_time: number;
    end_time: number;
    role_type: UserRole;
  };
}

/**
 * Real-time analysis buffer state
 */
export interface AnalysisBuffer {
  sentences: string[];
  last_analysis_time: number;
  buffer_size: number; // Default: 3 sentences
}

