/**
 * Scoring Service Factory
 */

import { ScoringEngine } from './ScoringEngine';
import { ILLMService } from '../../types/services';

export function createScoringEngine(llmService: ILLMService): ScoringEngine {
  return new ScoringEngine(llmService);
}

export { ScoringEngine } from './ScoringEngine';
export type { LiveScores } from './ScoringEngine';

