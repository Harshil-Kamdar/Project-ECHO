/**
 * Transcription Service Factory
 * Creates the appropriate service based on configuration
 */

import { ITranscriptionService, ServiceConfig } from '../../types/services';
import { LocalTranscriptionService } from './LocalTranscriptionService';
import { AWSTranscriptionService } from './AWSTranscriptionService';
import { OpenAITranscriptionService } from './OpenAITranscriptionService';

export function createTranscriptionService(
  config: ServiceConfig
): ITranscriptionService {
  // If OpenAI API key is available, use OpenAI Whisper (more reliable than Web Speech API)
  if (config.openaiApiKey && config.mode === 'LOCAL') {
    try {
      return new OpenAITranscriptionService(config);
    } catch (error) {
      console.warn('[Transcription Service] OpenAI service unavailable, falling back to Web Speech API:', error);
      // Fall through to LocalTranscriptionService
    }
  }

  switch (config.mode) {
    case 'LOCAL':
      return new LocalTranscriptionService(config);
    case 'AWS':
      return new AWSTranscriptionService(config);
    default:
      throw new Error(`Unsupported service mode: ${config.mode}`);
  }
}

