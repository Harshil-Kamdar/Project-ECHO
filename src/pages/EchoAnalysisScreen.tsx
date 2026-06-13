/**
 * Echo Analysis Screen
 * Call log with Echo Analysis button for post-call review
 */

import React, { useState, useEffect, useRef } from 'react';
import { FileText, Play, Clock, User, Search, Filter, Upload, Clipboard, AlertCircle, Award } from 'lucide-react';
import { ReviewScreen } from './ReviewScreen';
import { AggregateDashboard } from './AggregateDashboard';
import { ConversationAnalysis, TranscriptEntry, UserRole } from '../types/echo';
import { getLLMService } from '../services';
import { useTheme } from '../contexts/ThemeContext';

interface CallLogEntry {
  callId: string;
  timestamp: number;
  duration: number; // seconds
  roleType: UserRole;
  schedulerName?: string;
  patientName?: string;
  status: 'completed' | 'processing' | 'failed';
  transcript?: TranscriptEntry[];
  analysis?: ConversationAnalysis;
}

export const EchoAnalysisScreen: React.FC = () => {
  const { theme } = useTheme();
  const [callLogs, setCallLogs] = useState<CallLogEntry[]>([]);
  const [selectedCall, setSelectedCall] = useState<CallLogEntry | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState<UserRole | 'all'>('all');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showPasteInput, setShowPasteInput] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showAggregateDashboard, setShowAggregateDashboard] = useState(false);
  const [selectedUserName, setSelectedUserName] = useState<string | null>(null);
  const [showReportCardsView, setShowReportCardsView] = useState(true);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const llmService = getLLMService();

  // Pre-load and auto-analyze all calls
  useEffect(() => {
    const loadAndAnalyzeCalls = async () => {
      // Load mock call logs with sample transcripts
      const mockCalls: CallLogEntry[] = [
      {
        callId: 'call-001',
        timestamp: Date.now() - 86400000, // 1 day ago
        duration: 420,
        roleType: 'scheduler',
        schedulerName: 'Cheryl',
        patientName: 'John Doe',
        status: 'completed',
        transcript: [
          {
            id: 't1',
            speaker: 'provider',
            text: 'Hello, this is Sarah from the clinic. How can I help you today?',
            timestamp: Date.now() - 86400000,
          },
          {
            id: 't2',
            speaker: 'patient',
            text: 'Hi, I need to schedule an appointment with Dr. Smith.',
            timestamp: Date.now() - 86400000 + 3000,
          },
          {
            id: 't3',
            speaker: 'provider',
            text: 'I can help you with that. What type of appointment are you looking for?',
            timestamp: Date.now() - 86400000 + 6000,
          },
          {
            id: 't4',
            speaker: 'patient',
            text: 'I have been experiencing some chest pain and would like to get it checked.',
            timestamp: Date.now() - 86400000 + 10000,
          },
          {
            id: 't5',
            speaker: 'provider',
            text: 'I understand your concern. Let me check our availability. We have an opening tomorrow at 2 PM. Would that work for you?',
            timestamp: Date.now() - 86400000 + 15000,
          },
          {
            id: 't6',
            speaker: 'patient',
            text: 'Yes, that would be perfect. Thank you so much for your help.',
            timestamp: Date.now() - 86400000 + 20000,
          },
        ],
      },
      {
        callId: 'call-002',
        timestamp: Date.now() - 172800000, // 2 days ago
        duration: 380,
        roleType: 'clinical',
        schedulerName: 'Dr. Michael Chen',
        patientName: 'Jane Smith',
        status: 'completed',
        transcript: [
          {
            id: 't7',
            speaker: 'provider',
            text: 'Good morning, Jane. How are you feeling today?',
            timestamp: Date.now() - 172800000,
          },
          {
            id: 't8',
            speaker: 'patient',
            text: 'I have been having headaches for the past week. They are getting worse. I am also feeling very anxious about it.',
            timestamp: Date.now() - 172800000 + 4000,
          },
          {
            id: 't9',
            speaker: 'provider',
            text: 'I am sorry to hear that. Can you tell me more about the pain? Where exactly does it hurt?',
            timestamp: Date.now() - 172800000 + 8000,
          },
          {
            id: 't10',
            speaker: 'patient',
            text: 'It is mostly on the right side of my head, and it feels like a throbbing pain. I am 72 years old, if that matters.',
            timestamp: Date.now() - 172800000 + 12000,
          },
          {
            id: 't11',
            speaker: 'provider',
            text: 'Well, at your age, headaches are pretty common. Let me check a few things. Do you have insurance?',
            timestamp: Date.now() - 172800000 + 16000,
          },
          {
            id: 't12',
            speaker: 'patient',
            text: 'Yes, I have Medicare.',
            timestamp: Date.now() - 172800000 + 20000,
          },
          {
            id: 't13',
            speaker: 'provider',
            text: 'Okay, that should cover most of it. Let me examine you and we will figure out the best treatment plan.',
            timestamp: Date.now() - 172800000 + 24000,
          },
        ],
      },
      {
        callId: 'call-003',
        timestamp: Date.now() - 259200000, // 3 days ago
        duration: 450,
        roleType: 'scheduler',
        schedulerName: 'Cheryl',
        patientName: 'Robert Williams',
        status: 'completed',
        transcript: [
          {
            id: 't12',
            speaker: 'provider',
            text: 'Thank you for calling. What can I do for you?',
            timestamp: Date.now() - 259200000,
          },
          {
            id: 't13',
            speaker: 'patient',
            text: 'I need to reschedule my appointment. Something came up.',
            timestamp: Date.now() - 259200000 + 3000,
          },
          {
            id: 't14',
            speaker: 'provider',
            text: 'No problem at all. I can help you with that. When would be a better time for you?',
            timestamp: Date.now() - 259200000 + 6000,
          },
          {
            id: 't15',
            speaker: 'patient',
            text: 'Maybe next week, Tuesday or Wednesday afternoon?',
            timestamp: Date.now() - 259200000 + 10000,
          },
          {
            id: 't16',
            speaker: 'provider',
            text: 'Let me check. We have Tuesday at 3 PM available. Does that work?',
            timestamp: Date.now() - 259200000 + 15000,
          },
          {
            id: 't17',
            speaker: 'patient',
            text: 'Perfect, that works great. Thank you.',
            timestamp: Date.now() - 259200000 + 20000,
          },
        ],
      },
      {
        callId: 'call-004',
        timestamp: Date.now() - 345600000, // 4 days ago
        duration: 380,
        roleType: 'scheduler',
        schedulerName: 'Cheryl',
        patientName: 'Maria Garcia',
        status: 'completed',
        transcript: [
          {
            id: 't18',
            speaker: 'provider',
            text: 'Hello, thank you for calling. How can I assist you today?',
            timestamp: Date.now() - 345600000,
          },
          {
            id: 't19',
            speaker: 'patient',
            text: 'I need to cancel my appointment for next week.',
            timestamp: Date.now() - 345600000 + 3000,
          },
          {
            id: 't20',
            speaker: 'provider',
            text: 'I understand. I can help you with that. Would you like to reschedule for a different time?',
            timestamp: Date.now() - 345600000 + 6000,
          },
          {
            id: 't21',
            speaker: 'patient',
            text: 'Yes, please. Maybe the following week?',
            timestamp: Date.now() - 345600000 + 10000,
          },
          {
            id: 't22',
            speaker: 'provider',
            text: 'Absolutely. Let me check our availability. We have openings on Tuesday and Wednesday. Which works better for you?',
            timestamp: Date.now() - 345600000 + 15000,
          },
          {
            id: 't23',
            speaker: 'patient',
            text: 'Tuesday would be perfect. Thank you so much!',
            timestamp: Date.now() - 345600000 + 20000,
          },
        ],
      },
      {
        callId: 'call-005',
        timestamp: Date.now() - 432000000, // 5 days ago
        duration: 520,
        roleType: 'scheduler',
        schedulerName: 'Cheryl',
        patientName: 'David Lee',
        status: 'completed',
        transcript: [
          {
            id: 't24',
            speaker: 'provider',
            text: 'Good morning, this is Cheryl. How may I help you?',
            timestamp: Date.now() - 432000000,
          },
          {
            id: 't25',
            speaker: 'patient',
            text: 'Hi, I\'m calling about my test results. I\'m really worried about them.',
            timestamp: Date.now() - 432000000 + 4000,
          },
          {
            id: 't26',
            speaker: 'provider',
            text: 'I understand your concern. Let me help you schedule a follow-up appointment to discuss your results with your doctor.',
            timestamp: Date.now() - 432000000 + 8000,
          },
          {
            id: 't27',
            speaker: 'patient',
            text: 'Thank you. I appreciate your understanding. When is the earliest available?',
            timestamp: Date.now() - 432000000 + 12000,
          },
          {
            id: 't28',
            speaker: 'provider',
            text: 'Let me check. We have an opening tomorrow at 10 AM, or Thursday at 2 PM. Which would you prefer?',
            timestamp: Date.now() - 432000000 + 16000,
          },
          {
            id: 't29',
            speaker: 'patient',
            text: 'Tomorrow at 10 AM works great. Thank you for being so helpful.',
            timestamp: Date.now() - 432000000 + 20000,
          },
        ],
      },
    ];
    
    setCallLogs(mockCalls);
    
    // Auto-analyze all calls with transcripts
    for (const call of mockCalls) {
      if (call.transcript && call.transcript.length > 0 && !call.analysis) {
        try {
          const [empathyAnalysis, biasScorecard] = await Promise.all([
            llmService.analyzeEmpathy(call.transcript, call.roleType),
            llmService.detectBias(call.transcript),
          ]);

          const conversationAnalysis: ConversationAnalysis = {
            transcript: call.transcript,
            empathy_analysis: empathyAnalysis,
            bias_scorecard: biasScorecard,
            call_metadata: {
              duration_seconds: call.duration,
              start_time: call.timestamp,
              end_time: call.timestamp + call.duration * 1000,
              role_type: call.roleType,
            },
          };

          setCallLogs((prev) =>
            prev.map((c) =>
              c.callId === call.callId
                ? { ...c, analysis: conversationAnalysis }
                : c
            )
          );
        } catch (error) {
          console.error(`Failed to analyze ${call.callId}:`, error);
        }
      }
    }
    };
    
    loadAndAnalyzeCalls();
  }, [llmService]);

  const handleEchoAnalysis = async (call: CallLogEntry) => {
    if (!call.transcript || call.transcript.length === 0) {
      // In production, load transcript from storage/API
      alert('Transcript not available. Please upload audio file or load transcript first.');
      return;
    }

    setIsAnalyzing(call.callId);
    try {
      const [empathyAnalysis, biasScorecard] = await Promise.all([
        llmService.analyzeEmpathy(call.transcript, call.roleType),
        llmService.detectBias(call.transcript),
      ]);

      const conversationAnalysis: ConversationAnalysis = {
        transcript: call.transcript,
        empathy_analysis: empathyAnalysis,
        bias_scorecard: biasScorecard,
        call_metadata: {
          duration_seconds: call.duration,
          start_time: call.timestamp,
          end_time: call.timestamp + call.duration * 1000,
          role_type: call.roleType,
        },
      };

      // Update call log with analysis
      setCallLogs((prev) =>
        prev.map((c) =>
          c.callId === call.callId
            ? { ...c, analysis: conversationAnalysis }
            : c
        )
      );

      setSelectedCall({
        ...call,
        analysis: conversationAnalysis,
      });
    } catch (error: any) {
      console.error('Analysis error:', error);
      alert(`Analysis failed: ${error.message}`);
    } finally {
      setIsAnalyzing(null);
    }
  };

  const filteredCalls = callLogs.filter((call) => {
    const matchesSearch =
      call.callId.toLowerCase().includes(searchQuery.toLowerCase()) ||
      call.schedulerName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      call.patientName?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesFilter = filterRole === 'all' || call.roleType === filterRole;
    return matchesSearch && matchesFilter;
  });

  // Get unique scheduler names for aggregate dashboard
  const schedulerNames = Array.from(
    new Set(callLogs.map((call) => call.schedulerName).filter(Boolean) as string[])
  );

  // Get calls for selected user
  const getUserCalls = (userName: string) => {
    return callLogs
      .filter((call) => call.schedulerName === userName && call.analysis)
      .map((call) => ({
        callId: call.callId,
        timestamp: call.timestamp,
        analysis: call.analysis,
      }));
  };

  const handleViewAggregate = (userName: string) => {
    setSelectedUserName(userName);
    setShowAggregateDashboard(true);
  };

  const formatDuration = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  /**
   * Parse uploaded transcript file (JSON or plain text),
   * mirroring the logic used in ReviewScreen.
   */
  const parseTranscriptFile = async (file: File): Promise<TranscriptEntry[]> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const content = e.target?.result as string;

          // Try to parse as JSON first (TranscriptEntry[] format)
          try {
            const jsonData = JSON.parse(content);
            if (Array.isArray(jsonData)) {
              const entries = jsonData.map((item: any, index: number) => ({
                id: item.id || `imported_${Date.now()}_${index}`,
                speaker: item.speaker || 'provider',
                text: item.text || '',
                timestamp: item.timestamp || Date.now() + index * 1000,
                confidence: item.confidence,
              }));
              resolve(entries);
              return;
            }
          } catch {
            // Not JSON, fall through to plain text parsing
          }

          // Parse as plain text (format: "Speaker: Text" or similar)
          const lines = content.split('\n').filter((line) => line.trim());
          const entries: TranscriptEntry[] = [];
          let currentTime = Date.now();

          lines.forEach((line, index) => {
            const speakerMatch = line.match(
              /^(?:\[?)(provider|patient|scheduler|doctor|system)(?:\]?)[:\-]\s*(.+)$/i
            );

            if (speakerMatch) {
              const [, speakerRaw, text] = speakerMatch;
              const normalized = speakerRaw.toLowerCase();
              const speaker =
                normalized === 'patient'
                  ? 'patient'
                  : normalized === 'doctor' || normalized === 'scheduler'
                  ? 'provider'
                  : (normalized as 'provider' | 'patient' | 'system');

              entries.push({
                id: `imported_${Date.now()}_${index}`,
                speaker: speaker || 'provider',
                text: text.trim(),
                timestamp: currentTime,
              });
              currentTime += 2000;
            } else if (line.trim()) {
              const speaker = entries.length % 2 === 0 ? 'provider' : 'patient';
              entries.push({
                id: `imported_${Date.now()}_${index}`,
                speaker,
                text: line.trim(),
                timestamp: currentTime,
              });
              currentTime += 2000;
            }
          });

          if (entries.length === 0) {
            reject(
              new Error(
                'Could not parse transcript. Please ensure the file contains readable text.'
              )
            );
            return;
          }

          resolve(entries);
        } catch (error: any) {
          reject(new Error(`Failed to parse file: ${error.message}`));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  };

  const createCustomCallAndAnalyze = async (entries: TranscriptEntry[]) => {
    const now = Date.now();
    const durationSeconds =
      entries.length > 0
        ? Math.max(60, Math.round((entries.length * 2))) // rough estimate
        : 60;

    const newCall: CallLogEntry = {
      callId: `custom-${now}`,
      timestamp: now,
      duration: durationSeconds,
      roleType: 'scheduler',
      schedulerName: 'Custom Upload',
      patientName: 'Patient',
      status: 'completed',
      transcript: entries,
    };

    setCallLogs((prev) => [newCall, ...prev]);
    await handleEchoAnalysis(newCall);
  };

  const handleFileUpload = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setUploadError(null);
      const entries = await parseTranscriptFile(file);
      setShowUploadModal(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      await createCustomCallAndAnalyze(entries);
    } catch (err: any) {
      setUploadError(`Failed to load transcript: ${err.message}`);
      console.error('File upload error (Echo Analysis):', err);
    }
  };

  const handlePasteSubmit = async () => {
    if (!pasteText.trim()) {
      setUploadError('Please paste some transcript text');
      return;
    }

    try {
      setUploadError(null);

      // Try parsing as JSON first
      try {
        const jsonData = JSON.parse(pasteText);
        if (Array.isArray(jsonData)) {
          const entries = jsonData.map((item: any, index: number) => ({
            id: item.id || `imported_${Date.now()}_${index}`,
            speaker: item.speaker || 'provider',
            text: item.text || '',
            timestamp: item.timestamp || Date.now() + index * 1000,
            confidence: item.confidence,
          }));

          setShowPasteInput(false);
          setPasteText('');
          await createCustomCallAndAnalyze(entries);
          return;
        }
      } catch {
        // Not JSON, fall through to plain text parsing
      }

      // Plain text parsing
      const lines = pasteText.split('\n').filter((line) => line.trim());
      const entries: TranscriptEntry[] = [];
      let currentTime = Date.now();

      lines.forEach((line, index) => {
        const speakerMatch = line.match(
          /^(?:\[?)(provider|patient|scheduler|doctor|system)(?:\]?)[:\-]\s*(.+)$/i
        );

        if (speakerMatch) {
          const [, speakerRaw, text] = speakerMatch;
          const normalized = speakerRaw.toLowerCase();
          const speaker =
            normalized === 'patient'
              ? 'patient'
              : normalized === 'doctor' || normalized === 'scheduler'
              ? 'provider'
              : (normalized as 'provider' | 'patient' | 'system');

          entries.push({
            id: `imported_${Date.now()}_${index}`,
            speaker: speaker || 'provider',
            text: text.trim(),
            timestamp: currentTime,
          });
          currentTime += 2000;
        } else if (line.trim()) {
          const speaker = entries.length % 2 === 0 ? 'provider' : 'patient';
          entries.push({
            id: `imported_${Date.now()}_${index}`,
            speaker,
            text: line.trim(),
            timestamp: currentTime,
          });
          currentTime += 2000;
        }
      });

      if (entries.length === 0) {
        setUploadError(
          'Could not parse transcript. Please include speaker labels or one utterance per line.'
        );
        return;
      }

      setShowPasteInput(false);
      setPasteText('');
      await createCustomCallAndAnalyze(entries);
    } catch (err: any) {
      setUploadError(`Failed to parse pasted transcript: ${err.message}`);
      console.error('Paste transcript error (Echo Analysis):', err);
    }
  };

  // Show Aggregate Dashboard
  if (showAggregateDashboard && selectedUserName) {
    const userCalls = getUserCalls(selectedUserName);
    const userRole = userCalls.length > 0 && userCalls[0].analysis
      ? userCalls[0].analysis.call_metadata.role_type
      : 'scheduler';

    return (
      <div className="flex flex-col h-full">
        <div className="bg-white border-b border-gray-200 p-4 flex items-center justify-between">
          <button
            onClick={() => {
              setShowAggregateDashboard(false);
              setSelectedUserName(null);
            }}
            className="px-4 py-2 rounded-lg text-gray-700 hover:bg-gray-100 border border-gray-300"
          >
            ← Back to Call Log
          </button>
          <div className="text-sm text-gray-600">
            Aggregate Report for {selectedUserName}
          </div>
        </div>
        <div className="flex-1 overflow-hidden">
          <AggregateDashboard
            userName={selectedUserName}
            roleType={userRole}
            calls={userCalls}
          />
        </div>
      </div>
    );
  }

  // Show individual call review
  if (selectedCall && selectedCall.analysis) {
    return (
      <div className="flex flex-col h-full">
        <div className="bg-white border-b border-gray-200 p-4 flex items-center justify-between">
          <button
            onClick={() => {
              setSelectedCall(null);
              setShowReportCardsView(false);
            }}
            className="px-4 py-2 rounded-lg text-gray-700 hover:bg-gray-100 border border-gray-300"
          >
            ← Back to Call Log
          </button>
          <div className="text-sm text-gray-600">
            Call ID: {selectedCall.callId} • {formatDuration(selectedCall.duration)}
          </div>
        </div>
        <div className="flex-1 overflow-hidden">
          <ReviewScreen
            roleType={selectedCall.roleType}
            transcript={selectedCall.transcript}
          />
        </div>
      </div>
    );
  }

  // If no specific call or aggregate selected, show all Performance Report Cards
  if (!selectedCall && !showAggregateDashboard && showReportCardsView) {
    const allSchedulerNames = Array.from(
      new Set(callLogs.map((call) => call.schedulerName).filter(Boolean) as string[])
    );

    return (
      <div className="flex flex-col h-full bg-gray-50">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-3xl font-bold text-gray-800">Performance Report Cards</h2>
              <p className="text-base mt-1 text-gray-600">
                View aggregate metrics for all schedulers
              </p>
            </div>
            <div className="flex items-center space-x-2">
            <button
              onClick={() => setShowReportCardsView(false)}
              className="px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 text-base font-semibold"
            >
              View Call Log
            </button>
            </div>
          </div>
        </div>

        {/* Performance Report Cards Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {allSchedulerNames.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-gray-600">
              <Award className="w-16 h-16 mb-4 opacity-50 text-gray-400" />
            <p className="text-xl font-bold text-gray-800">No schedulers found</p>
            <p className="text-base mt-2">Calls will appear here after they are analyzed</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {allSchedulerNames.map((name) => {
                const userCalls = getUserCalls(name);
                const userRole = userCalls.length > 0 && userCalls[0].analysis
                  ? userCalls[0].analysis.call_metadata.role_type
                  : 'scheduler';

                return (
                  <div key={name} className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
                    <AggregateDashboard
                      userName={name}
                      roleType={userRole}
                      calls={userCalls}
                    />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-3xl font-bold text-gray-800">Call Log</h2>
              <p className="text-base mt-1 text-gray-600">
                Review past calls, or upload/paste a transcript for Echo Analysis
              </p>
            </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={() => {
                setSelectedCall(null);
                setShowAggregateDashboard(false);
                setSelectedUserName(null);
                setShowReportCardsView(true);
              }}
              className="px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 text-base font-semibold"
            >
              View All Report Cards
            </button>
            <button
              onClick={() => {
                setUploadError(null);
                setShowUploadModal(true);
              }}
              className="flex items-center space-x-2 px-4 py-2 rounded-lg border border-gray-300 text-base font-semibold text-gray-700 bg-white hover:bg-gray-50"
            >
              <Upload className="w-5 h-5" />
              <span>Upload Transcript</span>
            </button>
            <button
              onClick={() => {
                setUploadError(null);
                setShowPasteInput(true);
              }}
              className="flex items-center space-x-2 px-4 py-2 rounded-lg border border-gray-300 text-base font-semibold text-gray-700 bg-white hover:bg-gray-50"
            >
              <Clipboard className="w-5 h-5" />
              <span>Paste Text</span>
            </button>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="flex items-center space-x-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              placeholder="Search by call ID, scheduler, or patient name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white text-base text-gray-800 placeholder-gray-400"
            />
          </div>
          <div className="flex items-center space-x-2">
            <Filter className="w-5 h-5 text-gray-400" />
            <select
              value={filterRole}
              onChange={(e) => setFilterRole(e.target.value as UserRole | 'all')}
              className="px-3 py-2 border border-gray-300 rounded-lg text-base focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white text-gray-800"
            >
              <option value="all">All Roles</option>
              <option value="scheduler">Scheduler</option>
              <option value="clinical">Clinical</option>
            </select>
          </div>
        </div>

        {/* Aggregate Dashboard Quick Access */}
        {schedulerNames.length > 0 && (
          <div className="mt-4 p-4 bg-teal-50 rounded-lg border border-teal-200">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Award className="w-5 h-5 text-teal-700" />
                <span className="text-base font-semibold text-gray-800">View Aggregate Reports:</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {schedulerNames.map((name) => {
                  const userCallCount = callLogs.filter(
                    (call) => call.schedulerName === name && call.analysis
                  ).length;
                  return (
                    <button
                      key={name}
                      onClick={() => handleViewAggregate(name)}
                      className="px-3 py-2 text-base font-semibold bg-white hover:bg-gray-50 text-gray-700 rounded-lg border border-gray-300 flex items-center space-x-2"
                    >
                      <User className="w-3 h-3" />
                      <span>{name}</span>
                      <span className="text-gray-500">({userCallCount})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Call Log Table */}
      <div className="flex-1 overflow-y-auto p-6">
        {filteredCalls.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-gray-600">
            <FileText className="w-16 h-16 mb-4 opacity-50 text-gray-400" />
            <p className="text-xl font-bold text-gray-800">No calls found</p>
            <p className="text-base mt-2 text-gray-600">
              {searchQuery || filterRole !== 'all'
                ? 'Try adjusting your search or filter'
                : 'Calls will appear here after they are recorded'}
            </p>
          </div>
        ) : (
          <div className="rounded-lg shadow-sm overflow-hidden bg-white border border-gray-200">
            <table className="w-full">
              <thead className="border-b border-gray-200 bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-sm font-bold uppercase tracking-wider text-gray-700">
                    Call ID
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-bold uppercase tracking-wider text-gray-700">
                    Date & Time
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-bold uppercase tracking-wider text-gray-700">
                    Role Type
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-bold uppercase tracking-wider text-gray-700">
                    Scheduler
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-bold uppercase tracking-wider text-gray-700">
                    Patient
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-bold uppercase tracking-wider text-gray-700">
                    Duration
                  </th>
                  <th className="px-6 py-3 text-left text-sm font-bold uppercase tracking-wider text-gray-700">
                    Status
                  </th>
                  <th className="px-6 py-3 text-right text-sm font-bold uppercase tracking-wider text-gray-700">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 bg-white">
                {filteredCalls.map((call) => (
                  <tr
                    key={call.callId}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-base font-semibold text-gray-800">
                        {call.callId}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-base text-gray-800">
                        {new Date(call.timestamp).toLocaleDateString()}
                      </div>
                      <div className="text-sm text-gray-500">
                        {new Date(call.timestamp).toLocaleTimeString()}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 text-sm font-bold rounded-full ${
                          call.roleType === 'clinical'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-green-100 text-green-800'
                        }`}
                      >
                        {call.roleType === 'clinical' ? 'Clinical' : 'Scheduler'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-base text-gray-800">
                        <User className="w-5 h-5 mr-2 text-gray-400" />
                        {call.schedulerName || 'N/A'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-base text-gray-800">
                        <User className="w-5 h-5 mr-2 text-gray-400" />
                        {call.patientName || 'N/A'}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex items-center text-base text-gray-800">
                        <Clock className="w-5 h-5 mr-2 text-gray-400" />
                        {formatDuration(call.duration)}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`px-2 py-1 text-sm font-bold rounded-full ${
                          call.status === 'completed'
                            ? 'bg-green-100 text-green-800'
                            : call.status === 'processing'
                            ? 'bg-yellow-100 text-yellow-800'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {call.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-base font-semibold">
                      <button
                        onClick={() => handleEchoAnalysis(call)}
                        disabled={isAnalyzing === call.callId || call.status !== 'completed'}
                        className="inline-flex items-center px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors text-base font-semibold"
                      >
                        {isAnalyzing === call.callId ? (
                          <>
                            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                            Analyzing...
                          </>
                        ) : (
                          <>
                            <Play className="w-5 h-5 mr-2" />
                            Echo Analysis
                          </>
                        )}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white border border-gray-300 rounded-xl shadow-xl w-full max-w-md p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">
              Upload Transcript File
            </h3>
            <p className="text-sm text-gray-600 mb-4">
              Upload a JSON or text file containing your call transcript. We&apos;ll
              create a new call and run Echo Analysis on it.
            </p>

            {uploadError && (
              <div className="mb-3 flex items-start space-x-2 rounded-lg border border-red-400/60 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept=".txt,.json"
              onChange={handleFileUpload}
              className="w-full text-sm text-gray-700 file:mr-4 file:rounded-md file:border-0 file:bg-gray-100 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-gray-700 hover:file:bg-gray-200"
            />

            <div className="mt-4 flex justify-end space-x-2">
              <button
                onClick={() => {
                  setShowUploadModal(false);
                  setUploadError(null);
                  if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                  }
                }}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-100"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paste Text Modal */}
      {showPasteInput && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white border border-gray-300 rounded-xl shadow-xl w-full max-w-xl p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-2">
              Paste Transcript Text
            </h3>
            <p className="text-sm text-gray-600 mb-3">
              You can paste either JSON (`TranscriptEntry[]`) or plain text. For
              plain text, use lines like <span className="font-mono">provider: Hello</span>{' '}
              or alternate speaker lines.
            </p>

            {uploadError && (
              <div className="mb-3 flex items-start space-x-2 rounded-lg border border-red-400/60 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                <AlertCircle className="mt-0.5 h-4 w-4 flex-shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}

            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={10}
              className="w-full rounded-lg border border-gray-300 bg-white p-3 text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
              placeholder={`Example formats:\nprovider: Hello, how can I help you today?\npatient: I'd like to schedule an appointment.\n\nOR JSON array of entries.`}
            />

            <div className="mt-4 flex justify-end space-x-2">
              <button
                onClick={() => {
                  setShowPasteInput(false);
                  setUploadError(null);
                  setPasteText('');
                }}
                className="px-4 py-2 rounded-lg border border-gray-300 text-sm text-gray-700 hover:bg-gray-100"
              >
                Cancel
              </button>
              <button
                onClick={handlePasteSubmit}
                className="px-4 py-2 rounded-lg bg-teal-500 text-sm font-medium text-white hover:bg-teal-600"
              >
                Analyze Transcript
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

