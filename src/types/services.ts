/**
 * Service layer interfaces for the Adapter Pattern
 * Allows switching between Local and AWS implementations
 */

import { TranscriptEntry, LiveNudge, EmpathyAnalysis, Insight9BiasScorecard } from './echo';

/**
 * Transcription Service Interface
 * Handles speech-to-text conversion
 */
export interface ITranscriptionService {
  /**
   * Start real-time transcription from microphone
   * Returns a stream of transcript entries
   */
  startTranscription(
    onTranscript: (entry: TranscriptEntry) => void,
    onError: (error: Error) => void
  ): Promise<void>;

  /**
   * Stop transcription
   */
  stopTranscription(): Promise<void>;

  /**
   * Check if transcription is currently active
   */
  isTranscribing(): boolean;

  /**
   * Transcribe a pre-recorded audio file
   */
  transcribeFile(audioFile: File | string): Promise<TranscriptEntry[]>;
}

/**
 * LLM Service Interface
 * Handles AI model interactions for analysis
 */
export interface ILLMService {
  /**
   * Analyze empathy in a conversation transcript
   */
  analyzeEmpathy(
    transcript: TranscriptEntry[],
    roleType: 'scheduler' | 'clinical'
  ): Promise<EmpathyAnalysis>;

  /**
   * Detect bias using INSIGHT-9 framework
   */
  detectBias(transcript: TranscriptEntry[]): Promise<Insight9BiasScorecard>;

  /**
   * Generate a live coaching nudge from partial transcript
   */
  generateLiveNudge(partialText: string[]): Promise<LiveNudge | null>;

  /**
   * Simulate a patient response for training mode
   */
  simulatePatientResponse(
    providerMessage: string,
    patientContext?: string
  ): Promise<string>;
}

/**
 * Service mode configuration
 */
export type ServiceMode = 'LOCAL' | 'AWS';

/**
 * Service configuration
 */
export interface ServiceConfig {
  mode: ServiceMode;
  // Local mode config
  openaiApiKey?: string;
  anthropicApiKey?: string;
  // AWS mode config
  awsRegion?: string;
  apiGatewayEndpoint?: string;
  websocketEndpoint?: string;
}

