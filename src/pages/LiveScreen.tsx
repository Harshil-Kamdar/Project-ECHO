/**
 * Live Screen
 * Real-time conversation analysis with live coaching nudges
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Mic, MicOff, AlertCircle, CheckCircle, XCircle, TrendingUp, AlertTriangle, Moon, Sun } from 'lucide-react';
import { getTranscriptionService, getLLMService } from '../services';
import { createScoringEngine, LiveScores } from '../services/scoring';
import { TranscriptEntry, LiveNudge, AnalysisBuffer } from '../types/echo';
import { AudioVisualizer } from '../components/AudioVisualizer';
import { useTheme } from '../contexts/ThemeContext';

interface LiveScreenProps {
  roleType: 'scheduler' | 'clinical';
}

export const LiveScreen: React.FC<LiveScreenProps> = ({ roleType }) => {
  const { theme } = useTheme();
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [currentNudge, setCurrentNudge] = useState<LiveNudge | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [analysisBuffer, setAnalysisBuffer] = useState<AnalysisBuffer>({
    sentences: [],
    last_analysis_time: 0,
    buffer_size: 3,
  });
  const [liveScores, setLiveScores] = useState<LiveScores | null>(null);
  const [isScoring, setIsScoring] = useState(false);
  const [audioStream, setAudioStream] = useState<MediaStream | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);
  const transcriptionService = getTranscriptionService();
  const llmService = getLLMService();
  const scoringEngine = createScoringEngine(llmService);

  // Check if Web Speech API is available
  useEffect(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition ||
      (window as any).webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      setError(
        'Web Speech API not supported. This feature requires Chrome or Edge browser. Please use Chrome/Edge or switch to AWS mode for transcription.'
      );
    } else {
      setError(null);
    }
  }, []);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcript]);

  // Analyze buffer and generate nudges
  useEffect(() => {
    const analyzeBuffer = async () => {
      if (
        analysisBuffer.sentences.length >= analysisBuffer.buffer_size &&
        Date.now() - analysisBuffer.last_analysis_time > 2000 // Throttle to every 2 seconds
      ) {
        try {
          const nudge = await llmService.generateLiveNudge(
            analysisBuffer.sentences
          );
          if (nudge) {
            setCurrentNudge(nudge);
            // Auto-dismiss after 5 seconds
            setTimeout(() => setCurrentNudge(null), 5000);
          }
          setAnalysisBuffer({
            sentences: [],
            last_analysis_time: Date.now(),
            buffer_size: 3,
          });
        } catch (error) {
          console.error('Error generating nudge:', error);
        }
      }
    };

    analyzeBuffer();
  }, [analysisBuffer, llmService]);

  // Calculate live scores periodically
  useEffect(() => {
    if (!isRecording || transcript.length < 3) {
      return;
    }

    const scoreInterval = setInterval(async () => {
      try {
        setIsScoring(true);
        const scores = await scoringEngine.calculateLiveScores(
          transcript,
          roleType,
          false
        );
        setLiveScores(scores);
      } catch (error) {
        console.error('Error calculating live scores:', error);
      } finally {
        setIsScoring(false);
      }
    }, 10000); // Score every 10 seconds

    // Also calculate quick scores more frequently
    const quickScoreInterval = setInterval(() => {
      if (transcript.length > 0) {
        const quickScores = scoringEngine.calculateQuickScores(transcript);
        if (quickScores.empathy) {
          setLiveScores((prev) => {
            if (!prev) {
              return {
                empathy: {
                  overall: quickScores.empathy!.overall,
                  lastUpdated: Date.now(),
                },
                bias: {
                  overallRisk: 'Low',
                  highestDimension: { name: 'None', score: 0 },
                  dimensions: {},
                  lastUpdated: Date.now(),
                },
              };
            }
            return {
              ...prev,
              empathy: { ...prev.empathy, ...quickScores.empathy! },
            };
          });
        }
      }
    }, 3000); // Quick scores every 3 seconds

    return () => {
      clearInterval(scoreInterval);
      clearInterval(quickScoreInterval);
    };
  }, [isRecording, transcript, roleType, scoringEngine]);

  // Calculate initial scores when transcript has enough entries
  useEffect(() => {
    if (transcript.length >= 3 && !liveScores) {
      scoringEngine
        .calculateLiveScores(transcript, roleType, true)
        .then(setLiveScores)
        .catch(console.error);
    }
  }, [transcript.length, roleType, scoringEngine]);

  const handleStartRecording = async () => {
    try {
      // Check if service is available
      if (!transcriptionService) {
        throw new Error('Transcription service not available');
      }

      // Get audio stream for visualization
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        setAudioStream(stream);
      } catch (streamError) {
        console.warn('Could not get audio stream for visualization:', streamError);
      }

      await transcriptionService.startTranscription(
        (entry: TranscriptEntry) => {
          console.log('Transcript received:', entry.text);
          setTranscript((prev) => [...prev, entry]);
          
          // Add to buffer for analysis
          if (entry.speaker === 'provider') {
            setAnalysisBuffer((prev) => ({
              ...prev,
              sentences: [...prev.sentences, entry.text],
            }));
          }
        },
        (error: Error) => {
          console.error('Transcription error:', error);
          setIsRecording(false);
          if (error.message.includes('Network error')) {
            setError(`⚠️ ${error.message}\n\nWeb Speech API requires an active internet connection to Google's servers.\n\nSolutions:\n1. Check your internet connection\n2. Check firewall/proxy settings\n3. Switch to AWS mode (requires AWS setup) for offline transcription`);
          } else {
            setError(`Recording error: ${error.message}\n\nPlease ensure:\n1. Microphone permissions are granted\n2. You're using Chrome or Edge browser\n3. Microphone is connected and working`);
          }
        }
      );
      setIsRecording(true);
      console.log('Recording started');
    } catch (error: any) {
      console.error('Failed to start transcription:', error);
      setIsRecording(false);
      alert(`Failed to start recording: ${error.message}\n\nPlease ensure:\n1. Microphone permissions are granted\n2. You're using Chrome or Edge browser\n3. Microphone is connected and working`);
    }
  };

  const handleStopRecording = async () => {
    try {
      await transcriptionService.stopTranscription();
      setIsRecording(false);
      // Stop audio stream
      if (audioStream) {
        audioStream.getTracks().forEach(track => track.stop());
        setAudioStream(null);
      }
    } catch (error: any) {
      console.error('Failed to stop transcription:', error);
    }
  };

  const getNudgeIcon = (category: string) => {
    switch (category) {
      case 'interruption':
        return <XCircle className="w-3 h-3" />;
      case 'empathy':
        return <AlertCircle className="w-3 h-3" />;
      case 'bias':
        return <XCircle className="w-3 h-3" />;
      default:
        return <CheckCircle className="w-3 h-3" />;
    }
  };

  const getNudgeColor = (severity: string) => {
    if (severity === 'high') {
      return 'bg-red-50 border-red-200 text-red-800';
    } else if (severity === 'medium') {
      return 'bg-yellow-50 border-yellow-200 text-yellow-800';
    }
    return 'bg-blue-50 border-blue-200 text-blue-800';
  };

  // Determine current speaker for visualizer
  // Show activity on the visualizer for the speaker who last spoke (within last 5 seconds)
  const lastEntry = transcript[transcript.length - 1];
  const timeSinceLastEntry = lastEntry ? Date.now() - lastEntry.timestamp : Infinity;
  const providerIsActive = isRecording && lastEntry?.speaker === 'provider' && timeSinceLastEntry < 5000;
  const patientIsActive = isRecording && lastEntry?.speaker === 'patient' && timeSinceLastEntry < 5000;
  
  // If no recent activity, show both as active when recording (to show audio is being captured)
  const showProviderViz = isRecording && (providerIsActive || (!patientIsActive && transcript.length === 0));
  const showPatientViz = isRecording && (patientIsActive || (!providerIsActive && transcript.length === 0));

  return (
    <div className="flex h-full bg-gray-50">
      {/* Left: Transcript */}
      <div className="flex-1 flex flex-col border-r border-gray-200 min-w-0">
        <div className="bg-white border-b border-gray-200 p-3">
          <h2 className="text-3xl font-bold text-gray-800">Live Transcript</h2>
          <p className="text-base mt-1 text-gray-600">
            Real-time conversation capture
          </p>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2 bg-gray-50">
          {transcript.length === 0 ? (
            <div className="text-center mt-4 text-gray-600">
              <Mic className="w-8 h-8 mx-auto mb-2 opacity-50 text-gray-400" />
              <p className="text-base">Start recording to see transcript</p>
            </div>
          ) : (
            transcript.map((entry) => (
              <div
                key={entry.id}
                className={`flex items-start space-x-2 ${
                  entry.speaker === 'provider' ? 'justify-end' : 'justify-start'
                }`}
              >
                <div
                  className={`max-w-[80%] rounded-lg px-3 py-1.5 ${
                    entry.speaker === 'provider'
                      ? 'bg-teal-500 text-white border border-teal-600'
                      : 'bg-white text-gray-800 border border-gray-200'
                  }`}
                >
                  <p className="text-base">{entry.text}</p>
                  <span className="text-sm opacity-75 mt-0.5 block">
                    {new Date(entry.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              </div>
            ))
          )}
          <div ref={transcriptEndRef} />
        </div>

        {/* Recording Controls */}
        <div className="bg-white border-t border-gray-200 p-2 space-y-2">
          <button
            onClick={isRecording ? handleStopRecording : handleStartRecording}
            className={`w-full py-3 rounded-lg font-bold flex items-center justify-center space-x-2 transition-colors text-base ${
              isRecording
                ? 'bg-red-500 text-white hover:bg-red-600'
                : 'bg-teal-500 text-white hover:bg-teal-600'
            }`}
          >
            {isRecording ? (
              <>
                <MicOff className="w-5 h-5" />
                <span>Stop</span>
              </>
            ) : (
              <>
                <Mic className="w-5 h-5" />
                <span>Start</span>
              </>
            )}
          </button>
          {isRecording && (
            <div className="flex items-center justify-center space-x-1 text-base text-gray-600">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              <span>Recording...</span>
            </div>
          )}
          {transcript.length > 0 && !isRecording && (
            <button
              onClick={() => {
                localStorage.setItem('echo_live_transcript', JSON.stringify(transcript));
                localStorage.setItem('echo_live_roleType', roleType);
                window.dispatchEvent(new CustomEvent('echo-navigate-review'));
              }}
              className="w-full py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 transition-colors text-sm font-semibold"
            >
              Analyze →
            </button>
          )}
        </div>
      </div>

      {/* Right: Audio Visualizer and Live Feedback */}
      <div className="w-40 flex flex-col border-l border-gray-200">
        {/* Audio Visualizer */}
        <div className="h-96 p-2 flex-shrink-0">
          <AudioVisualizer
            audioStream={audioStream}
            providerActive={showProviderViz}
            patientActive={showPatientViz}
            providerColor="#40e0d0"
            patientColor="#40e0d0"
            isRecording={isRecording}
          />
        </div>

        {/* Live Feedback */}
        <div className="flex-1 flex flex-col bg-white min-h-0">
        <div className="border-b border-gray-200 p-2">
          <h2 className="text-xl font-bold text-gray-800">Live Coaching</h2>
          <p className="text-base mt-0.5 text-gray-600">
            Real-time feedback
          </p>
        </div>

        {error && (
          <div className="m-2 p-2 rounded-lg bg-red-50 border border-red-200">
            <p className="text-xs whitespace-pre-line text-red-700">{error}</p>
            <button
              onClick={() => setError(null)}
              className="mt-1 text-xs underline text-red-600 hover:text-red-800"
            >
              Dismiss
            </button>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-2">
          {currentNudge ? (
            <div
              className={`border rounded-lg p-2 mb-2 animate-fade-in ${getNudgeColor(
                currentNudge.severity
              )}`}
            >
              <div className="flex items-start space-x-2">
                <div className="flex-shrink-0">{getNudgeIcon(currentNudge.category)}</div>
                <div className="flex-1 min-w-0">
                  <div className="font-bold mb-0.5 capitalize text-base">
                    {currentNudge.category}
                  </div>
                  <p className="text-base">{currentNudge.text}</p>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-center mt-4 text-gray-600">
              <CheckCircle className="w-6 h-6 mx-auto mb-1 opacity-50 text-gray-400" />
              <p className="text-sm">No active feedback</p>
            </div>
          )}

          {/* Live Scores */}
          {liveScores && (
            <div className="mt-3 space-y-2">
              {/* Empathy Score */}
              <div className="rounded-lg p-2 border border-gray-200 bg-teal-50">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center space-x-1">
                    <TrendingUp className="w-4 h-4 text-teal-700" />
                    <span className="text-sm font-bold uppercase text-teal-700">
                      Empathy
                    </span>
                  </div>
                  {isScoring && (
                    <div className="w-2 h-2 border-2 border-teal-500 border-t-transparent rounded-full animate-spin" />
                  )}
                </div>
                <div className="flex items-baseline space-x-1">
                  <span className="text-xl font-bold text-gray-800">
                    {liveScores.empathy.overall.toFixed(1)}
                  </span>
                  <span className="text-sm text-gray-600">/ 5.0</span>
                </div>
              </div>

              {/* Bias Score */}
              <div className="rounded-lg p-2 border border-gray-200 bg-yellow-50">
                <div className="flex items-center justify-between mb-1">
                  <div className="flex items-center space-x-1">
                    <AlertTriangle className="w-4 h-4 text-yellow-700" />
                    <span className="text-sm font-bold uppercase text-yellow-700">
                      Bias
                    </span>
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-base font-bold text-gray-800">
                    {liveScores.bias.overallRisk}
                  </span>
                  {liveScores.bias.highestDimension.score > 0 && (
                    <div className="text-right">
                      <div className="text-xs text-gray-600">
                        {liveScores.bias.highestDimension.name}
                      </div>
                      <div className="text-sm font-bold text-gray-800">
                        {liveScores.bias.highestDimension.score}/3
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Analysis Stats */}
          <div className="mt-3 space-y-2">
            <div className="rounded-lg p-2 bg-gray-50 border border-gray-200">
              <div className="text-sm mb-0.5 text-gray-600">Transcript</div>
              <div className="text-base font-bold text-gray-800">{transcript.length} entries</div>
            </div>
            <div className="rounded-lg p-2 bg-gray-50 border border-gray-200">
              <div className="text-sm mb-0.5 text-gray-600">Role</div>
              <div className="text-base font-bold capitalize text-gray-800">{roleType}</div>
            </div>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
};

