import { ITranscriptionService } from '../types/services';
import { TranscriptEntry } from '../types/echo';
import { ServiceConfig } from '../types/services';

/**
 * OpenAI Whisper API Transcription Service
 * Uses OpenAI's Whisper API for speech-to-text transcription
 */
export class OpenAITranscriptionService implements ITranscriptionService {
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];
  private isActive: boolean = false;
  private config: ServiceConfig;
  private stream: MediaStream | null = null;
  private recordingTimeout: NodeJS.Timeout | null = null;
  private lastTranscriptionTime: number = 0;
  private segmentDuration: number = 4000; // Record 4-second segments
  private lastSpeaker: 'provider' | 'patient' = 'provider';
  private speakerChangeThreshold: number = 1000; // 1 second gap suggests speaker change

  // Expose stream for audio visualization
  public getAudioStream(): MediaStream | null {
    return this.stream;
  }

  constructor(config: ServiceConfig) {
    this.config = config;
    if (!config.openaiApiKey) {
      throw new Error('OpenAI API key is required for OpenAI transcription service');
    }
  }

  async startTranscription(
    onTranscript: (entry: TranscriptEntry) => void,
    onError: (error: Error) => void
  ): Promise<void> {
    try {
      // Request microphone access
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      
      // Create MediaRecorder
      const options: MediaRecorderOptions = {
        mimeType: 'audio/webm;codecs=opus',
      };
      
      // Fallback to default if webm not supported
      if (!MediaRecorder.isTypeSupported(options.mimeType!)) {
        options.mimeType = 'audio/webm';
      }
      if (!MediaRecorder.isTypeSupported(options.mimeType!)) {
        options.mimeType = undefined; // Use default
      }

      this.mediaRecorder = new MediaRecorder(this.stream, options);
      this.audioChunks = [];

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = async () => {
        // When recording stops, we have a complete audio segment
        if (this.audioChunks.length > 0 && this.isActive) {
          await this.transcribeCompleteSegment(onTranscript, onError);
          // Clear chunks for next segment
          this.audioChunks = [];
        }
        
        // Restart recording if still active
        if (this.isActive && this.mediaRecorder && this.stream) {
          this.mediaRecorder.start();
          // Schedule next stop
          this.recordingTimeout = setTimeout(() => {
            if (this.mediaRecorder && this.isActive) {
              this.mediaRecorder.stop();
            }
          }, this.segmentDuration);
        }
      };

      this.mediaRecorder.onerror = (event) => {
        console.error('[OpenAI Transcription] MediaRecorder error:', event);
        onError(new Error('Audio recording error'));
      };

      // Start recording first segment
      this.mediaRecorder.start();
      this.isActive = true;
      this.lastTranscriptionTime = Date.now();

      // Schedule first stop
      this.recordingTimeout = setTimeout(() => {
        if (this.mediaRecorder && this.isActive) {
          this.mediaRecorder.stop();
        }
      }, this.segmentDuration);

      console.log('[OpenAI Transcription] Started successfully');
    } catch (error: any) {
      this.isActive = false;
      const errorMsg = `Failed to start transcription: ${error.message}`;
      console.error(errorMsg, error);
      onError(new Error(errorMsg));
      throw new Error(errorMsg);
    }
  }

  async stopTranscription(): Promise<void> {
    this.isActive = false;

    // Clear recording timeout
    if (this.recordingTimeout) {
      clearTimeout(this.recordingTimeout);
      this.recordingTimeout = null;
    }

    // Stop MediaRecorder
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }

    // Stop all tracks
    if (this.stream) {
      this.stream.getTracks().forEach(track => track.stop());
      this.stream = null;
    }

    this.mediaRecorder = null;
    this.audioChunks = [];
  }

  private async transcribeCompleteSegment(
    onTranscript: (entry: TranscriptEntry) => void,
    onError: (error: Error) => void
  ): Promise<void> {
    if (this.audioChunks.length === 0) return;

    try {
      // Create a complete blob from all chunks (this is a complete audio file now)
      const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm' });
      
      // Only transcribe if we have enough audio (reduced threshold for faster segments)
      if (audioBlob.size < 5000) {
        console.log('[OpenAI Transcription] Skipping - audio too short:', audioBlob.size);
        return;
      }

      console.log('[OpenAI Transcription] Transcribing segment:', audioBlob.size, 'bytes');

      // Try to convert to WAV, but if that fails, send webm directly
      let audioFile: File;
      try {
        const wavBlob = await this.convertWebmToWav(audioBlob);
        audioFile = new File([wavBlob], 'audio.wav', { type: 'audio/wav' });
        console.log('[OpenAI Transcription] Converted to WAV:', wavBlob.size, 'bytes');
      } catch (conversionError: any) {
        console.warn('[OpenAI Transcription] WAV conversion failed, sending webm:', conversionError.message);
        // Send webm directly - sometimes it works if the blob is complete
        audioFile = new File([audioBlob], 'audio.webm', { type: 'audio/webm' });
      }

      const formData = new FormData();
      formData.append('file', audioFile);
      formData.append('model', 'whisper-1');
      formData.append('language', 'en');

      const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.openaiApiKey}`,
        },
        body: formData,
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: { message: 'Unknown error' } }));
        throw new Error(`OpenAI API error: ${errorData.error?.message || response.statusText}`);
      }

      const result = await response.json();
      const transcript = result.text?.trim();

      if (transcript && transcript.length > 0) {
        // Basic speaker detection: alternate between provider and patient
        // In production, use a proper speaker diarization service or model
        // For now, use a simple heuristic: alternate speakers based on time gaps
        const timeSinceLastTranscript = Date.now() - this.lastTranscriptionTime;
        const speaker = this.determineSpeaker(timeSinceLastTranscript);
        
        const entry: TranscriptEntry = {
          id: `openai_${Date.now()}_${Math.random()}`,
          speaker: speaker,
          text: transcript,
          timestamp: Date.now(),
        };
        onTranscript(entry);
        this.lastTranscriptionTime = Date.now();
      }
    } catch (error: any) {
      console.error('[OpenAI Transcription] Error transcribing:', error);
      if (error.message.includes('API key') || error.message.includes('401') || error.message.includes('403')) {
        this.isActive = false;
        onError(new Error(`OpenAI API error: ${error.message}. Please check your API key.`));
      } else if (!error.message.includes('Skipping')) {
        // Don't show errors for skipped short audio
        console.warn('[OpenAI Transcription] Transcription failed, will retry on next segment:', error.message);
      }
    }
  }

  private async convertWebmToWav(webmBlob: Blob): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async () => {
        try {
          const arrayBuffer = reader.result as ArrayBuffer;
          const audioContext = new (window.AudioContext || (window as any).webkitAudioContext)();
          const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);
          
          // Convert to WAV
          const wav = this.audioBufferToWav(audioBuffer);
          const wavBlob = new Blob([wav], { type: 'audio/wav' });
          resolve(wavBlob);
        } catch (error: any) {
          reject(new Error(`WAV conversion failed: ${error.message}`));
        }
      };
      reader.onerror = (error) => {
        console.error('[OpenAI Transcription] FileReader error:', error);
        reject(new Error('Failed to read audio file'));
      };
      reader.readAsArrayBuffer(webmBlob);
    });
  }

  private audioBufferToWav(buffer: AudioBuffer): ArrayBuffer {
    const length = buffer.length;
    const numberOfChannels = buffer.numberOfChannels;
    const sampleRate = buffer.sampleRate;
    const bytesPerSample = 2;
    const blockAlign = numberOfChannels * bytesPerSample;
    const byteRate = sampleRate * blockAlign;
    const dataSize = length * blockAlign;
    const bufferSize = 44 + dataSize;
    const arrayBuffer = new ArrayBuffer(bufferSize);
    const view = new DataView(arrayBuffer);

    // WAV header
    const writeString = (offset: number, string: string) => {
      for (let i = 0; i < string.length; i++) {
        view.setUint8(offset + i, string.charCodeAt(i));
      }
    };

    writeString(0, 'RIFF');
    view.setUint32(4, bufferSize - 8, true);
    writeString(8, 'WAVE');
    writeString(12, 'fmt ');
    view.setUint32(16, 16, true); // fmt chunk size
    view.setUint16(20, 1, true); // audio format (1 = PCM)
    view.setUint16(22, numberOfChannels, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, byteRate, true);
    view.setUint16(32, blockAlign, true);
    view.setUint16(34, 16, true); // bits per sample
    writeString(36, 'data');
    view.setUint32(40, dataSize, true);

    // Convert audio data
    let offset = 44;
    for (let i = 0; i < length; i++) {
      for (let channel = 0; channel < numberOfChannels; channel++) {
        const sample = Math.max(-1, Math.min(1, buffer.getChannelData(channel)[i]));
        view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7FFF, true);
        offset += 2;
      }
    }

    return arrayBuffer;
  }

  private determineSpeaker(timeSinceLastTranscript: number): 'provider' | 'patient' {
    // Simple heuristic: if there's a significant gap, likely speaker change
    // In production, integrate with a proper speaker diarization service
    // For now, alternate speakers when there's a pause
    if (timeSinceLastTranscript > this.speakerChangeThreshold) {
      this.lastSpeaker = this.lastSpeaker === 'provider' ? 'patient' : 'provider';
    }
    return this.lastSpeaker;
  }
}

