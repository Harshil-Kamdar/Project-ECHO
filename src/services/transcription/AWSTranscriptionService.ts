/**
 * AWS Transcription Service
 * Uses Amazon Transcribe Medical Streaming via WebSocket
 */

import { ITranscriptionService, ServiceConfig } from '../../types/services';
import { TranscriptEntry } from '../../types/echo';

export class AWSTranscriptionService implements ITranscriptionService {
  private websocket: WebSocket | null = null;
  private isActive: boolean = false;
  private config: ServiceConfig;

  constructor(config: ServiceConfig) {
    this.config = config;
    if (!config.websocketEndpoint) {
      throw new Error('AWS WebSocket endpoint required for AWS mode');
    }
  }

  async startTranscription(
    onTranscript: (entry: TranscriptEntry) => void,
    onError: (error: Error) => void
  ): Promise<void> {
    if (this.isActive) {
      throw new Error('Transcription already in progress');
    }

    if (!this.config.websocketEndpoint) {
      throw new Error('WebSocket endpoint not configured');
    }

    try {
      // In production, this would:
      // 1. Get AWS credentials (via Cognito or IAM)
      // 2. Sign the WebSocket URL with AWS Signature V4
      // 3. Connect to Transcribe Medical Streaming API
      // 4. Send audio chunks
      // 5. Receive transcription events

      this.websocket = new WebSocket(this.config.websocketEndpoint);

      this.websocket.onopen = () => {
        this.isActive = true;
        // Send start transcription event
        this.websocket?.send(
          JSON.stringify({
            action: 'startTranscription',
            languageCode: 'en-US',
            mediaEncoding: 'pcm',
            sampleRate: 16000,
            specialty: 'PRIMARYCARE', // or CARDIOLOGY, ONCOLOGY, etc.
            type: 'CONVERSATION',
          })
        );
      };

      this.websocket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.Transcript && data.Transcript.Results) {
            const results = data.Transcript.Results;
            results.forEach((result: any) => {
              if (result.Alternatives && result.Alternatives.length > 0) {
                const transcript = result.Alternatives[0].Transcript;
                const isPartial = !result.IsPartial;

                if (isPartial && transcript.trim()) {
                  const entry: TranscriptEntry = {
                    id: `aws_${Date.now()}_${Math.random()}`,
                    speaker: this.determineSpeaker(result), // From speaker labels
                    text: transcript.trim(),
                    timestamp: Date.now(),
                    confidence: result.Alternatives[0].Confidence || undefined,
                  };
                  onTranscript(entry);
                }
              }
            });
          }
        } catch (error: any) {
          onError(new Error(`Failed to parse transcription: ${error.message}`));
        }
      };

      this.websocket.onerror = (error) => {
        this.isActive = false;
        onError(new Error(`WebSocket error: ${error}`));
      };

      this.websocket.onclose = () => {
        this.isActive = false;
      };
    } catch (error: any) {
      this.isActive = false;
      onError(new Error(`Failed to connect: ${error.message}`));
    }
  }

  private determineSpeaker(result: any): 'provider' | 'patient' | 'system' {
    // Transcribe Medical provides speaker labels via SpeakerLabel field
    // spk_0 is typically the first speaker (provider/scheduler)
    // spk_1 is typically the second speaker (patient)
    const speakerLabel = result.SpeakerLabel || result.speakerLabel;
    
    if (!speakerLabel) {
      // Fallback: try to infer from context or use default
      return 'provider';
    }
    
    // Map speaker labels to our types
    // In production, you may need to track which speaker is which
    // For now, assume spk_0 is provider/scheduler and spk_1 is patient
    if (speakerLabel === 'spk_0' || speakerLabel === 'SPEAKER_00') {
      return 'provider';
    } else if (speakerLabel === 'spk_1' || speakerLabel === 'SPEAKER_01') {
      return 'patient';
    }
    
    // Default fallback
    return 'provider';
  }

  async stopTranscription(): Promise<void> {
    if (this.websocket && this.isActive) {
      this.websocket.send(
        JSON.stringify({
          action: 'stopTranscription',
        })
      );
      this.websocket.close();
      this.isActive = false;
    }
  }

  isTranscribing(): boolean {
    return this.isActive && this.websocket?.readyState === WebSocket.OPEN;
  }

  async transcribeFile(_audioFile: File | string): Promise<TranscriptEntry[]> {
    // In production, this would:
    // 1. Upload file to S3
    // 2. Start Transcribe Medical job
    // 3. Poll for completion
    // 4. Download and parse results

    throw new Error(
      'File transcription via AWS not yet implemented. Use real-time transcription.'
    );
  }
}

