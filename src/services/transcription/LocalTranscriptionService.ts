/**
 * Local Transcription Service
 * Uses browser-native Web Speech API (SpeechRecognition)
 */

import { ITranscriptionService, ServiceConfig } from '../../types/services';
import { TranscriptEntry } from '../../types/echo';

export class LocalTranscriptionService implements ITranscriptionService {
  private recognition: any = null; // SpeechRecognition type varies by browser
  private isActive: boolean = false;
  private config: ServiceConfig;
  private processedResultIndex: number = 0; // Track which results we've processed
  private hasNetworkError: boolean = false; // Track network errors to prevent restart loops

  constructor(config: ServiceConfig) {
    this.config = config;
    this.initializeRecognition();
  }

  private initializeRecognition(): void {
    // Check for browser support
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      console.warn(
        'Web Speech API not supported. This feature requires Chrome or Edge browser.'
      );
      return; // Don't throw, just log warning
    }

    try {
    this.recognition = new SpeechRecognition();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = 'en-US';
    // Add event listeners for debugging
    this.recognition.onstart = () => {
      console.log('[Speech Recognition] Started');
    };
    this.recognition.onaudiostart = () => {
      console.log('[Speech Recognition] Audio capture started');
    };
    this.recognition.onsoundstart = () => {
      console.log('[Speech Recognition] Sound detected');
    };
    this.recognition.onspeechstart = () => {
      console.log('[Speech Recognition] Speech detected');
    };
    } catch (error: any) {
      console.error('Failed to initialize Speech Recognition:', error);
    }
  }

  async startTranscription(
    onTranscript: (entry: TranscriptEntry) => void,
    onError: (error: Error) => void
  ): Promise<void> {
    if (this.isActive) {
      throw new Error('Transcription already in progress');
    }

    if (!this.recognition) {
      // Try to reinitialize
      this.initializeRecognition();
      if (!this.recognition) {
        const error = new Error(
          'Web Speech API not available. Please use Chrome or Edge browser, or enable microphone permissions.'
        );
        onError(error);
        throw error;
      }
    }

    // Request microphone permission first
    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (permError: any) {
      const error = new Error(
        `Microphone permission denied: ${permError.message}. Please allow microphone access in your browser settings.`
      );
      onError(error);
      throw error;
    }

    // Reset processed index and network error flag when starting
    this.processedResultIndex = 0;
    this.hasNetworkError = false;

    this.recognition.onresult = (event: any) => {
      const results = event.results;
      console.log('[Speech Recognition] Results received:', results.length, 'Processed so far:', this.processedResultIndex);
      
      // Process only new results (those we haven't processed yet)
      for (let i = this.processedResultIndex; i < results.length; i++) {
        const result = results[i];
        const transcript = result[0]?.transcript?.trim();
        
        if (!transcript) continue;
        
        // Only process final results to avoid duplicates
        if (result.isFinal) {
          console.log('[Speech Recognition] Final transcript:', transcript);
          const entry: TranscriptEntry = {
            id: `local_${Date.now()}_${Math.random()}`,
            speaker: 'provider', // Default, could be enhanced with speaker diarization
            text: transcript,
            timestamp: Date.now(),
            confidence: result[0].confidence || undefined,
          };
          onTranscript(entry);
          this.processedResultIndex = i + 1; // Mark as processed
        } else {
          // Log interim results for debugging
          console.log('[Speech Recognition] Interim:', transcript);
        }
      }
    };

    this.recognition.onerror = (event: any) => {
      console.error('[Speech Recognition] Error:', event.error);
      // Don't stop on all errors - some are recoverable
      if (event.error === 'no-speech') {
        // This is normal when there's silence, just continue
        console.log('[Speech Recognition] No speech detected (normal)');
        return;
      }
      if (event.error === 'aborted') {
        // User or system aborted, don't treat as error if we're stopping
        console.log('[Speech Recognition] Aborted');
        return;
      }
      if (event.error === 'not-allowed') {
        this.isActive = false;
        onError(new Error(`Microphone permission denied. Please allow microphone access.`));
        return;
      }
      if (event.error === 'network') {
        this.hasNetworkError = true; // Mark network error
        this.isActive = false; // Stop trying on network errors
        onError(new Error(`Network error: Web Speech API requires internet connection. Please check your connection or use AWS mode for offline transcription.`));
        return;
      }
      if (event.error === 'service-not-allowed') {
        this.isActive = false;
        onError(new Error(`Speech recognition service not allowed. Please check browser settings.`));
        return;
      }
      // For other errors, log but don't necessarily stop
      console.warn('[Speech Recognition] Non-fatal error:', event.error);
    };

    this.recognition.onend = () => {
      console.log('[Speech Recognition] Ended, was active:', this.isActive);
      const wasActive = this.isActive;
      this.isActive = false;
      
      // Don't auto-restart if we stopped due to network errors
      // Only auto-restart for normal continuous mode operation
      if (wasActive && this.recognition && !this.hasNetworkError) {
          console.log('[Speech Recognition] Auto-restarting for continuous mode...');
          setTimeout(() => {
            if (this.recognition && !this.isActive) {
              try {
                this.recognition.start();
                this.isActive = true;
                console.log('[Speech Recognition] Restarted successfully');
              } catch (e: any) {
                console.error('[Speech Recognition] Failed to restart:', e.message);
                // If restart fails, it might be because it's already running
                if (e.message && !e.message.includes('already started')) {
                  this.isActive = false;
                  onError(new Error(`Speech recognition stopped: ${e.message}`));
                }
              }
            }
          }, 100);
      } else if (this.hasNetworkError) {
        console.log('[Speech Recognition] Not restarting due to network issues');
      }
    };

    try {
      this.recognition.start();
      this.isActive = true;
      console.log('Speech recognition started successfully');
    } catch (error: any) {
      this.isActive = false;
      const errorMsg = `Failed to start transcription: ${error.message}`;
      console.error(errorMsg, error);
      onError(new Error(errorMsg));
      throw new Error(errorMsg);
    }
  }

  async stopTranscription(): Promise<void> {
    if (this.recognition && this.isActive) {
      this.recognition.stop();
      this.isActive = false;
      this.processedResultIndex = 0; // Reset for next session
      this.hasNetworkError = false; // Reset network error flag
      console.log('[Speech Recognition] Stopped');
    }
  }

  isTranscribing(): boolean {
    return this.isActive;
  }

  async transcribeFile(_audioFile: File | string): Promise<TranscriptEntry[]> {
    // For local mode, we'd need to use a library like Web Audio API
    // or send to a local transcription service
    // This is a placeholder - in production, you might use:
    // - Web Audio API + local ML model
    // - Or fallback to LLM service for audio transcription
    throw new Error(
      'File transcription not yet implemented in local mode. Use real-time transcription or AWS mode.'
    );
  }
}

