/**
 * AWS LLM Service
 * Connects to AWS Lambda functions that invoke Bedrock
 */

import { ILLMService, ServiceConfig } from '../../types/services';
import {
  TranscriptEntry,
  LiveNudge,
  EmpathyAnalysis,
  Insight9BiasScorecard,
} from '../../types/echo';

export class AWSLLMService implements ILLMService {
  private config: ServiceConfig;

  constructor(config: ServiceConfig) {
    this.config = config;
    if (!config.apiGatewayEndpoint) {
      throw new Error('API Gateway endpoint required for AWS mode');
    }
  }

  async analyzeEmpathy(
    transcript: TranscriptEntry[],
    roleType: 'scheduler' | 'clinical'
  ): Promise<EmpathyAnalysis> {
    const response = await this.callLambda('analyze-empathy', {
      transcript,
      role_type: roleType,
    });

    return response as EmpathyAnalysis;
  }

  async detectBias(
    transcript: TranscriptEntry[]
  ): Promise<Insight9BiasScorecard> {
    const response = await this.callLambda('detect-bias', {
      transcript,
    });

    return response as Insight9BiasScorecard;
  }

  async generateLiveNudge(partialText: string[]): Promise<LiveNudge | null> {
    if (partialText.length < 3) {
      return null;
    }

    const response = await this.callLambda('generate-nudge', {
      partial_text: partialText,
    });

    if (!response || !response.text) {
      return null;
    }

    return response as LiveNudge;
  }

  async simulatePatientResponse(
    providerMessage: string,
    patientContext?: string
  ): Promise<string> {
    const response = await this.callLambda('simulate-patient', {
      provider_message: providerMessage,
      patient_context: patientContext,
    });

    return response.response || '';
  }

  private async callLambda(
    functionName: string,
    payload: any
  ): Promise<any> {
    if (!this.config.apiGatewayEndpoint) {
      throw new Error('API Gateway endpoint not configured');
    }

    const endpoint = `${this.config.apiGatewayEndpoint}/${functionName}`;

    // In production, this would include AWS authentication headers
    // For now, assuming API Gateway with API Key or Cognito
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        // Add AWS authentication headers here
        // 'Authorization': `Bearer ${cognitoToken}`,
        // 'x-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`Lambda invocation failed: ${response.statusText}`);
    }

    return await response.json();
  }
}

