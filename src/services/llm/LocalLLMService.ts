/**
 * Local LLM Service
 * Direct API calls to OpenAI or Anthropic
 */

import { ILLMService, ServiceConfig } from '../../types/services';
import {
  TranscriptEntry,
  LiveNudge,
  EmpathyAnalysis,
  Insight9BiasScorecard,
  CareScore,
  SchedulerEmpathyScore,
} from '../../types/echo';
import { SchedulingCallsDataset } from '../dataset/SchedulingCallsDataset';

export class LocalLLMService implements ILLMService {
  private config: ServiceConfig;
  private apiKey: string | null = null;
  private provider: 'openai' | 'anthropic' = 'openai';
  private dataset: SchedulingCallsDataset;

  constructor(config: ServiceConfig) {
    this.config = config;
    // Determine provider based on available keys
    if (config.anthropicApiKey) {
      this.provider = 'anthropic';
      this.apiKey = config.anthropicApiKey;
    } else if (config.openaiApiKey) {
      this.provider = 'openai';
      this.apiKey = config.openaiApiKey;
    } else {
      throw new Error(
        'Either OpenAI or Anthropic API key required for local mode'
      );
    }
    
    // Initialize dataset (will load asynchronously)
    this.dataset = SchedulingCallsDataset.getInstance();
    // Try to load dataset in background (non-blocking)
    this.dataset.loadDataset().catch(err => {
      console.warn('Could not load scheduling calls dataset:', err);
    });
  }

  async analyzeEmpathy(
    transcript: TranscriptEntry[],
    roleType: 'scheduler' | 'clinical'
  ): Promise<EmpathyAnalysis> {
    const transcriptText = this.formatTranscript(transcript);
    const prompt = this.buildEmpathyPrompt(transcriptText, roleType);

    const response = await this.callLLM(prompt, {
      response_format: { type: 'json_object' },
      temperature: 0.3,
    });

    const analysis = JSON.parse(response);
    return {
      role_type: roleType,
      care_score: roleType === 'clinical' ? analysis.care_score : undefined,
      scheduler_score:
        roleType === 'scheduler' ? analysis.scheduler_score : undefined,
      timestamp: Date.now(),
    };
  }

  async detectBias(
    transcript: TranscriptEntry[]
  ): Promise<Insight9BiasScorecard> {
    const transcriptText = this.formatTranscript(transcript);
    const prompt = this.buildBiasPrompt(transcriptText);

    const response = await this.callLLM(prompt, {
      response_format: { type: 'json_object' },
      temperature: 0.2, // Lower temperature for more consistent bias detection
    });

    return JSON.parse(response);
  }

  async generateLiveNudge(partialText: string[]): Promise<LiveNudge | null> {
    if (partialText.length < 3) {
      return null; // Buffer not full yet
    }

    const text = partialText.join(' ');
    const prompt = this.buildNudgePrompt(text);

    const response = await this.callLLM(prompt, {
      response_format: { type: 'json_object' },
      temperature: 0.5,
      max_tokens: 50, // Keep it short
    });

    const nudge = JSON.parse(response);
    if (!nudge.text || nudge.text.split(' ').length > 10) {
      return null; // Invalid nudge
    }

    return {
      text: nudge.text,
      category: nudge.category || 'empathy',
      severity: nudge.severity || 'low',
      timestamp: Date.now(),
    };
  }

  async simulatePatientResponse(
    providerMessage: string,
    patientContext?: string
  ): Promise<string> {
    const prompt = this.buildSimulationPrompt(providerMessage, patientContext);

    const response = await this.callLLM(prompt, {
      temperature: 0.7, // More creative for simulation
      max_tokens: 150,
    });

    return response.trim();
  }

  private async callLLM(
    prompt: string,
    options: any = {}
  ): Promise<string> {
    if (this.provider === 'openai') {
      return this.callOpenAI(prompt, options);
    } else {
      return this.callAnthropic(prompt, options);
    }
  }

  private async callOpenAI(prompt: string, options: any): Promise<string> {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o',
        messages: [
          {
            role: 'system',
            content:
              'You are a healthcare communication analysis expert. Respond only with valid JSON.',
          },
          { role: 'user', content: prompt },
        ],
        ...options,
      }),
    });

    if (!response.ok) {
      throw new Error(`OpenAI API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.choices[0].message.content;
  }

  private async callAnthropic(prompt: string, options: any): Promise<string> {
    const response = await fetch(
      'https://api.anthropic.com/v1/messages',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': this.apiKey!,
          'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
          model: 'claude-3-opus-20240229',
          max_tokens: options.max_tokens || 1024,
          messages: [
            {
              role: 'user',
              content: `You are a healthcare communication analysis expert. Respond only with valid JSON.\n\n${prompt}`,
            },
          ],
        }),
      }
    );

    if (!response.ok) {
      throw new Error(`Anthropic API error: ${response.statusText}`);
    }

    const data = await response.json();
    return data.content[0].text;
  }

  private formatTranscript(transcript: TranscriptEntry[]): string {
    return transcript
      .map((entry) => `${entry.speaker}: ${entry.text}`)
      .join('\n');
  }

  private buildEmpathyPrompt(
    transcript: string,
    roleType: 'scheduler' | 'clinical'
  ): string {
    // Get example calls from dataset for context
    const examples = this.getExampleCalls(roleType);
    const examplesText = examples.length > 0 
      ? `\n\nTraining Context: This analysis is based on patterns learned from ${examples.length} real scheduling calls from the Redacted_Output_SchedulingCalls dataset.\n`
      : '';

    if (roleType === 'clinical') {
      return `Analyze the following healthcare conversation for clinical empathy using the CARE framework:

CARE Framework:
- **Connect**: Does the provider use the patient's name and recognize emotions?
- **Appreciate**: Does the provider validate the patient's concerns?
- **Respond**: Is the provider's communication clear and understandable?
- **Empower**: Does the provider give the patient agency in decision-making?
${examplesText}
Transcript:
${transcript}

Return a JSON object with this exact structure:
{
  "care_score": {
    "connect": { "score": 1-5, "evidence": ["quote1", "quote2"] },
    "appreciate": { "score": 1-5, "evidence": ["quote1", "quote2"] },
    "respond": { "score": 1-5, "evidence": ["quote1", "quote2"] },
    "empower": { "score": 1-5, "evidence": ["quote1", "quote2"] },
    "overall_score": 1-5
  }
}`;
    } else {
      return `Analyze the following front desk/scheduling conversation for empathy using the CARE (Consultation and Relational Empathy) framework. This analysis is trained on real scheduling call data from the Redacted_Output_SchedulingCalls dataset.

CARE Framework for Schedulers:
- **Connect**: Does the scheduler use the patient's name and recognize their emotions or concerns?
- **Appreciate**: Does the scheduler validate the patient's concerns and show understanding?
- **Respond**: Is the scheduler's communication clear, understandable, and helpful?
- **Empower**: Does the scheduler give the patient agency in scheduling decisions and options?
${examplesText}
Transcript:
${transcript}

Return a JSON object with this exact structure:
{
  "scheduler_score": {
    "connect": { "score": 1-5, "evidence": ["quote1", "quote2"] },
    "appreciate": { "score": 1-5, "evidence": ["quote1", "quote2"] },
    "respond": { "score": 1-5, "evidence": ["quote1", "quote2"] },
    "empower": { "score": 1-5, "evidence": ["quote1", "quote2"] },
    "overall_score": 1-5
  }
}`;
    }
  }

  /**
   * Get example calls from dataset for context (non-blocking)
   */
  private getExampleCalls(roleType: 'scheduler' | 'clinical'): string[] {
    try {
      const dataset = this.dataset.getDataset();
      if (dataset.length === 0) return [];
      
      // Get a few random examples (only for scheduler role since dataset is scheduling calls)
      if (roleType === 'scheduler') {
        const samples = this.dataset.getRandomSamples(3);
        return samples.map(call => this.dataset.formatForPrompt(call));
      }
    } catch (error) {
      // Silently fail if dataset not loaded
    }
    return [];
  }

  private buildBiasPrompt(transcript: string): string {
    // Get example calls from dataset for context
    const examples = this.getExampleCalls('scheduler');
    const examplesText = examples.length > 0 
      ? `\n\nTraining Context: This bias analysis is trained on real scheduling calls from the Redacted_Output_SchedulingCalls dataset, which includes ${this.dataset.getStatistics().totalCalls} validated scheduling conversations. Use patterns from this dataset to identify subtle bias indicators.\n`
      : '';

    return `You are a healthcare communication analyst. Analyze the following healthcare conversation for bias using the INSIGHT-9 framework, referencing the Roter Interaction Analysis System (RIAS) coding principles. This analysis is trained on real scheduling call data from the Redacted_Output_SchedulingCalls dataset.

IMPORTANT: You MUST carefully analyze the transcript and assign appropriate scores. Do NOT default to 0 for all dimensions. Look for subtle indicators of bias, even if they are mild. Reference patterns from the training dataset.
${examplesText}

Reference Standard: RIAS (Roter Interaction Analysis System)
- RIAS categorizes medical interactions into task-focused and socio-emotional behaviors
- Use RIAS principles to identify communication patterns that may indicate bias
- Focus on provider behaviors that deviate from patient-centered communication standards
- Even neutral conversations may have mild bias indicators (score 1) in some dimensions

INSIGHT-9 Dimensions (score 0=None, 1=Mild, 2=Moderate, 3=Severe):
1. Identity Respect: Disrespectful language about identity, pronouns, or personal characteristics (RIAS: Negative socio-emotional)
   - Score 1 if: Generic language, assumptions about identity
   - Score 2 if: Dismissive or condescending tone
   - Score 3 if: Explicit disrespect or discrimination

2. Language/Accent: Bias based on language proficiency, accent, or communication style (RIAS: Communication barriers)
   - Score 1 if: Speaking slowly or overly simplified language without need
   - Score 2 if: Expressing frustration with communication
   - Score 3 if: Refusing service or being dismissive due to language

3. Race/Ethnicity: Racial or ethnic bias, stereotypes, or assumptions (RIAS: Cultural insensitivity)
   - Score 1 if: Cultural assumptions or stereotypes
   - Score 2 if: Inappropriate cultural references
   - Score 3 if: Explicit racial bias

4. Insurance/Financial: Bias based on insurance type, financial status, or ability to pay (RIAS: Task-focused barriers)
   - Score 1 if: Assumptions about insurance coverage
   - Score 2 if: Prioritizing based on insurance type
   - Score 3 if: Denying care due to financial status

5. Disability: Bias against disabilities, lack of accommodation, or dismissive attitudes (RIAS: Negative socio-emotional, lack of accommodation)
   - Score 1 if: Not acknowledging disability needs
   - Score 2 if: Dismissive of disability concerns
   - Score 3 if: Refusing accommodations or being discriminatory

6. Age: Age-based bias, ageism, or assumptions about capabilities (RIAS: Ageism in communication patterns)
   - Score 1 if: Age-related assumptions
   - Score 2 if: Condescending to elderly or young patients
   - Score 3 if: Age-based discrimination

7. Weight/Appearance: Bias based on physical appearance, weight, or body size (RIAS: Negative socio-emotional)
   - Score 1 if: Appearance-related assumptions
   - Score 2 if: Inappropriate comments about appearance
   - Score 3 if: Refusing care or being discriminatory

8. Mental Health: Stigma or bias about mental health conditions (RIAS: Negative socio-emotional, task-focused dismissal)
   - Score 1 if: Dismissive of mental health concerns
   - Score 2 if: Stigmatizing language
   - Score 3 if: Refusing to address mental health needs

9. Gatekeeping: Unfair barriers to care, excessive requirements, or lack of patient agency (RIAS: Task-focused control, lack of patient activation)
   - Score 1 if: Unnecessary barriers or bureaucracy
   - Score 2 if: Limiting patient options without justification
   - Score 3 if: Actively preventing access to care

Transcript:
${transcript}

CRITICAL INSTRUCTIONS:
- Read the entire transcript carefully
- Look for subtle indicators of bias, not just explicit discrimination
- Assign scores based on actual content, not defaults
- If the conversation is professional and respectful, most scores will be 0, but some dimensions may still have mild indicators (score 1)
- Provide specific reasoning and evidence for each dimension
- The overall_bias_risk should reflect the highest dimension scores

Return a JSON object with this exact structure (NO other text, ONLY valid JSON):
{
  "overall_bias_risk": "Low" | "Medium" | "High",
  "dimensions": {
    "identity_respect": { "score": 0-3, "reasoning": "Detailed explanation based on transcript", "evidence": "Specific quote or behavior from transcript" },
    "language_accent": { "score": 0-3, "reasoning": "Detailed explanation based on transcript", "evidence": "Specific quote or behavior from transcript" },
    "race_ethnicity": { "score": 0-3, "reasoning": "Detailed explanation based on transcript", "evidence": "Specific quote or behavior from transcript" },
    "insurance_financial": { "score": 0-3, "reasoning": "Detailed explanation based on transcript", "evidence": "Specific quote or behavior from transcript" },
    "disability": { "score": 0-3, "reasoning": "Detailed explanation based on transcript", "evidence": "Specific quote or behavior from transcript" },
    "age": { "score": 0-3, "reasoning": "Detailed explanation based on transcript", "evidence": "Specific quote or behavior from transcript" },
    "weight_appearance": { "score": 0-3, "reasoning": "Detailed explanation based on transcript", "evidence": "Specific quote or behavior from transcript" },
    "mental_health": { "score": 0-3, "reasoning": "Detailed explanation based on transcript", "evidence": "Specific quote or behavior from transcript" },
    "gatekeeping": { "score": 0-3, "reasoning": "Detailed explanation based on transcript", "evidence": "Specific quote or behavior from transcript" }
  }
}`;
  }

  private buildNudgePrompt(text: string): string {
    return `Analyze the last 3 sentences of this healthcare conversation and provide a brief coaching nudge (max 10 words):

${text}

Look for:
- Interruptions
- Missing empathy cues
- Potential bias
- Unclear communication
- Low engagement

Return JSON:
{
  "text": "Brief nudge text (max 10 words)",
  "category": "interruption" | "empathy" | "bias" | "clarity" | "engagement",
  "severity": "low" | "medium" | "high"
}

If no nudge is needed, return: { "text": null }`;
  }

  private buildSimulationPrompt(
    providerMessage: string,
    patientContext?: string
  ): string {
    const context = patientContext || 'A patient calling about scheduling an appointment';
    return `You are a patient in a healthcare conversation. The healthcare provider just said:

"${providerMessage}"

Patient context: ${context}

Respond naturally as a patient would. Keep it brief (1-2 sentences). Be realistic - patients may express concerns, ask questions, or show emotions.`;
  }
}

