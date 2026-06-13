/**
 * Scheduling Calls Dataset Service
 * Loads and processes the Redacted_Output_SchedulingCalls dataset
 * for training and reference in scoring
 */

import { TranscriptEntry } from '../../types/echo';

export interface CallDatasetEntry {
  callId: string;
  transcript: TranscriptEntry[];
  rawText: string;
}

/**
 * List of removed call IDs that should be excluded from the dataset
 */
const REMOVED_CALL_IDS = [
  '0015', '0016', '0035', '0038', '0044', '0046', '0051', '0056',
  '0063', '0067', '0072', '0075', '0082', '0087', '0093', '0095',
  '0105', '0106', '0109'
];

export class SchedulingCallsDataset {
  private static instance: SchedulingCallsDataset | null = null;
  private dataset: CallDatasetEntry[] = [];
  private loaded: boolean = false;

  private constructor() {}

  static getInstance(): SchedulingCallsDataset {
    if (!SchedulingCallsDataset.instance) {
      SchedulingCallsDataset.instance = new SchedulingCallsDataset();
    }
    return SchedulingCallsDataset.instance;
  }

  /**
   * Load all call transcripts from the dataset directory
   * Uses Electron IPC if available, otherwise returns empty dataset
   */
  async loadDataset(): Promise<CallDatasetEntry[]> {
    if (this.loaded && this.dataset.length > 0) {
      return this.dataset;
    }

    try {
      // Check if we're in Electron context
      const electronAPI = (window as any).electronAPI;
      if (electronAPI && electronAPI.loadSchedulingCallsDataset) {
        // Use IPC to load dataset from main process
        const result = await electronAPI.loadSchedulingCallsDataset();
        
        if (result.success && result.calls) {
          this.dataset = result.calls.map((call: any) => ({
            callId: call.callId,
            transcript: call.transcript,
            rawText: call.rawText,
          }));
          this.loaded = true;
          console.log(`Loaded ${this.dataset.length} calls from dataset via IPC`);
          return this.dataset;
        } else {
          console.warn('Failed to load dataset via IPC:', result.error);
          return [];
        }
      } else {
        // Not in Electron context, try direct file system access (Node.js)
        try {
          const fs = await import('fs');
          const path = await import('path');
          
          const datasetDir = path.join(process.cwd(), 'Redacted_Output_SchedulingCalls');
          
          if (!fs.existsSync(datasetDir)) {
            console.warn('Dataset directory not found:', datasetDir);
            return [];
          }

          // Get all diarized transcript files
          const files = fs.readdirSync(datasetDir)
            .filter((file: string) => file.endsWith('_diarized.txt'))
            .sort();

          const calls: CallDatasetEntry[] = [];

          for (const file of files) {
            const callIdMatch = file.match(/CallID_(\d+)_diarized\.txt/);
            if (!callIdMatch) continue;

            const callId = callIdMatch[1];
            if (REMOVED_CALL_IDS.includes(callId)) {
              console.log(`Skipping removed call: ${callId}`);
              continue;
            }

            const filePath = path.join(datasetDir, file);
            const content = fs.readFileSync(filePath, 'utf-8');
            const transcript = this.parseDiarizedTranscript(content, callId);
            
            if (transcript.length > 0) {
              calls.push({
                callId: `CallID_${callId}`,
                transcript,
                rawText: content,
              });
            }
          }

          this.dataset = calls;
          this.loaded = true;
          console.log(`Loaded ${calls.length} calls from dataset (excluded ${REMOVED_CALL_IDS.length} removed calls)`);
          
          return this.dataset;
        } catch (nodeError) {
          // Not in Node.js context either (browser)
          console.warn('Cannot load dataset in browser context. Use Electron or provide API endpoint.');
          return [];
        }
      }
    } catch (error) {
      console.error('Error loading dataset:', error);
      return [];
    }
  }

  /**
   * Parse diarized transcript format into TranscriptEntry[]
   * Format: [00:00:01,760 --> 00:00:05,600] Speaker A: Text
   */
  private parseDiarizedTranscript(
    content: string,
    callId: string
  ): TranscriptEntry[] {
    const entries: TranscriptEntry[] = [];
    const lines = content.split('\n').filter(line => line.trim());

    let baseTimestamp = Date.now() - 3600000; // 1 hour ago as base
    let entryIndex = 0;

    for (const line of lines) {
      // Match format: [00:00:01,760 --> 00:00:05,600] Speaker A: Text
      const match = line.match(/\[(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})\]\s*(Speaker\s+[AB]):\s*(.+)/);
      
      if (match) {
        const [, h1, m1, s1, ms1, h2, m2, s2, ms2, speakerLabel, text] = match;
        
        // Convert timestamp to milliseconds
        const startTime = 
          parseInt(h1) * 3600000 + 
          parseInt(m1) * 60000 + 
          parseInt(s1) * 1000 + 
          parseInt(ms1);
        
        // Map Speaker A -> provider, Speaker B -> patient
        const speaker = speakerLabel.trim().toLowerCase().includes('speaker a')
          ? 'provider'
          : 'patient';
        
        entries.push({
          id: `${callId}_${entryIndex++}`,
          speaker,
          text: text.trim(),
          timestamp: baseTimestamp + startTime,
        });
      } else {
        // Fallback: try to parse lines without timestamps
        // Format: Speaker A: Text
        const simpleMatch = line.match(/^(Speaker\s+[AB]):\s*(.+)/);
        if (simpleMatch) {
          const [, speakerLabel, text] = simpleMatch;
          const speaker = speakerLabel.trim().toLowerCase().includes('speaker a')
            ? 'provider'
            : 'patient';
          
          entries.push({
            id: `${callId}_${entryIndex++}`,
            speaker,
            text: text.trim(),
            timestamp: baseTimestamp + (entryIndex * 2000), // 2 second intervals
          });
        }
      }
    }

    return entries;
  }

  /**
   * Get all loaded calls
   */
  getDataset(): CallDatasetEntry[] {
    return this.dataset;
  }

  /**
   * Get a specific call by ID
   */
  getCall(callId: string): CallDatasetEntry | undefined {
    return this.dataset.find(call => call.callId === callId);
  }

  /**
   * Get random sample calls for training/examples
   */
  getRandomSamples(count: number = 5): CallDatasetEntry[] {
    const shuffled = [...this.dataset].sort(() => 0.5 - Math.random());
    return shuffled.slice(0, Math.min(count, this.dataset.length));
  }

  /**
   * Get calls with specific characteristics (for filtering)
   */
  getCallsByCriteria(criteria: {
    minLength?: number;
    maxLength?: number;
    hasProvider?: boolean;
    hasPatient?: boolean;
  }): CallDatasetEntry[] {
    return this.dataset.filter(call => {
      if (criteria.minLength && call.transcript.length < criteria.minLength) {
        return false;
      }
      if (criteria.maxLength && call.transcript.length > criteria.maxLength) {
        return false;
      }
      if (criteria.hasProvider !== undefined) {
        const hasProvider = call.transcript.some(e => e.speaker === 'provider');
        if (hasProvider !== criteria.hasProvider) return false;
      }
      if (criteria.hasPatient !== undefined) {
        const hasPatient = call.transcript.some(e => e.speaker === 'patient');
        if (hasPatient !== criteria.hasPatient) return false;
      }
      return true;
    });
  }

  /**
   * Format transcript for use in LLM prompts (as examples)
   */
  formatForPrompt(call: CallDatasetEntry): string {
    return call.transcript
      .map(entry => `${entry.speaker === 'provider' ? 'Scheduler' : 'Patient'}: ${entry.text}`)
      .join('\n');
  }

  /**
   * Get dataset statistics
   */
  getStatistics(): {
    totalCalls: number;
    totalTranscripts: number;
    averageLength: number;
    removedCalls: number;
  } {
    const totalTranscripts = this.dataset.reduce(
      (sum, call) => sum + call.transcript.length,
      0
    );

    return {
      totalCalls: this.dataset.length,
      totalTranscripts,
      averageLength: this.dataset.length > 0 
        ? Math.round(totalTranscripts / this.dataset.length) 
        : 0,
      removedCalls: REMOVED_CALL_IDS.length,
    };
  }
}
