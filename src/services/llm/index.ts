/**
 * LLM Service Factory
 * Creates the appropriate service based on configuration
 */

import { ILLMService, ServiceConfig } from '../../types/services';
import { LocalLLMService } from './LocalLLMService';
import { AWSLLMService } from './AWSLLMService';

export function createLLMService(config: ServiceConfig): ILLMService {
  switch (config.mode) {
    case 'LOCAL':
      return new LocalLLMService(config);
    case 'AWS':
      return new AWSLLMService(config);
    default:
      throw new Error(`Unsupported service mode: ${config.mode}`);
  }
}

