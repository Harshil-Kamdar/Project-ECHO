/**
 * Service Factory
 * Centralized service creation based on environment configuration
 */

import { ServiceConfig, ServiceMode, ITranscriptionService, ILLMService } from '../types/services';
import { createTranscriptionService } from './transcription';
import { createLLMService } from './llm';

// Read configuration from environment
// Vite uses import.meta.env with VITE_ prefix, but we also support process.env for compatibility
function getServiceConfig(): ServiceConfig {
  // In Vite, process.env is defined via vite.config.ts define option
  // import.meta.env only exposes VITE_* prefixed vars
  // We prioritize process.env (from vite.config define) then import.meta.env
  const nodeEnv = typeof process !== 'undefined' && process.env ? process.env : {};
  const viteEnv = (import.meta as any)?.env || {};
  
  // Combine both, with process.env (from vite.config define) taking precedence
  const env = { ...viteEnv, ...nodeEnv };
  
  // Debug: log what we're getting (remove in production)
  console.log('[ECHO] Environment variables:', {
    'import.meta.env keys': Object.keys(viteEnv),
    'process.env keys': Object.keys(nodeEnv),
    'REACT_APP_OPENAI_API_KEY exists': !!env.REACT_APP_OPENAI_API_KEY,
    'REACT_APP_OPENAI_API_KEY length': env.REACT_APP_OPENAI_API_KEY?.length || 0,
    'REACT_APP_OPENAI_API_KEY preview': env.REACT_APP_OPENAI_API_KEY?.substring(0, 15) || 'NOT FOUND',
    'VITE_OPENAI_API_KEY exists': !!env.VITE_OPENAI_API_KEY,
    'VITE_OPENAI_API_KEY length': env.VITE_OPENAI_API_KEY?.length || 0,
    'VITE_OPENAI_API_KEY preview': env.VITE_OPENAI_API_KEY?.substring(0, 15) || 'NOT FOUND',
    'Final openaiKey': (env.REACT_APP_OPENAI_API_KEY || env.VITE_OPENAI_API_KEY || '')?.substring(0, 15) || 'EMPTY',
  });
  
  const mode = (env.REACT_APP_MODE || env.VITE_MODE || 'LOCAL') as ServiceMode;
  const openaiKey = env.REACT_APP_OPENAI_API_KEY || env.VITE_OPENAI_API_KEY || '';

  return {
    mode,
    openaiApiKey: openaiKey,
    anthropicApiKey: env.REACT_APP_ANTHROPIC_API_KEY || env.VITE_ANTHROPIC_API_KEY || '',
    awsRegion: env.REACT_APP_AWS_REGION || env.VITE_AWS_REGION,
    apiGatewayEndpoint: env.REACT_APP_API_GATEWAY_ENDPOINT || env.VITE_API_GATEWAY_ENDPOINT,
    websocketEndpoint: env.REACT_APP_WEBSOCKET_ENDPOINT || env.VITE_WEBSOCKET_ENDPOINT,
  };
}

// Singleton service instances
let transcriptionService: ITranscriptionService | null = null;
let llmService: ILLMService | null = null;

export function getTranscriptionService(): ITranscriptionService {
  if (!transcriptionService) {
    const config = getServiceConfig();
    transcriptionService = createTranscriptionService(config);
  }
  return transcriptionService;
}

export function getLLMService(): ILLMService {
  if (!llmService) {
    const config = getServiceConfig();
    llmService = createLLMService(config);
  }
  return llmService;
}

// Reset services (useful for testing or mode switching)
export function resetServices(): void {
  transcriptionService = null;
  llmService = null;
}

