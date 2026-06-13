/**
 * Review Screen
 * Post-call analysis with CARE scores and bias scorecard
 */

import React, { useState, useEffect, useRef } from 'react';
import { FileText, TrendingUp, AlertTriangle, CheckCircle, Upload, Clipboard, X, Clock, User, Search, Mic } from 'lucide-react';
import { getLLMService } from '../services';
import {
  ConversationAnalysis,
  TranscriptEntry,
  Insight9BiasScorecard,
  EmpathyAnalysis,
} from '../types/echo';
import { HeatMap } from '../components/HeatMap';
import { CircularGauge } from '../components/CircularGauge';
import { SpiderChart } from '../components/SpiderChart';
import { TranscriptPage } from './TranscriptPage';
import { useTheme } from '../contexts/ThemeContext';

interface ReviewScreenProps {
  roleType: 'scheduler' | 'clinical';
  transcript?: TranscriptEntry[]; // Can be passed from Live screen or loaded
}

export const ReviewScreen: React.FC<ReviewScreenProps> = ({
  roleType,
  transcript: initialTranscript,
}) => {
  const { theme } = useTheme();
  const [transcript, setTranscript] = useState<TranscriptEntry[]>(
    initialTranscript || []
  );
  const [analysis, setAnalysis] = useState<ConversationAnalysis | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [showPasteInput, setShowPasteInput] = useState(false);
  const [showTranscriptPage, setShowTranscriptPage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const llmService = getLLMService();

  useEffect(() => {
    // Auto-analyze when transcript is provided
    if (transcript.length > 0 && !analysis) {
      handleAnalyze();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript.length]);

  const handleAnalyze = async () => {
    if (transcript.length === 0) {
      setError('No transcript available to analyze');
      return;
    }

    setIsAnalyzing(true);
    setError(null);

    try {
      const [empathyAnalysis, biasScorecard] = await Promise.all([
        llmService.analyzeEmpathy(transcript, roleType),
        llmService.detectBias(transcript),
      ]);

      const conversationAnalysis: ConversationAnalysis = {
        transcript,
        empathy_analysis: empathyAnalysis,
        bias_scorecard: biasScorecard,
        call_metadata: {
          duration_seconds: transcript.length > 0
            ? (transcript[transcript.length - 1].timestamp -
                transcript[0].timestamp) /
              1000
            : 0,
          start_time: transcript[0]?.timestamp || Date.now(),
          end_time: transcript[transcript.length - 1]?.timestamp || Date.now(),
          role_type: roleType,
        },
      };

      setAnalysis(conversationAnalysis);
    } catch (err: any) {
      setError(`Analysis failed: ${err.message}`);
      console.error('Analysis error:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getScoreColor = (score: number, max: number = 5) => {
    const percentage = (score / max) * 100;
    if (theme === 'dark') {
      if (percentage >= 80) return 'text-green-400';
      if (percentage >= 60) return 'text-yellow-400';
      return 'text-red-400';
    } else {
      if (percentage >= 80) return 'text-green-600';
      if (percentage >= 60) return 'text-yellow-600';
      return 'text-red-600';
    }
  };

  const getBiasRiskColor = (risk: string) => {
    if (theme === 'dark') {
      switch (risk) {
        case 'Low':
          return 'text-green-400 bg-green-900/30';
        case 'Medium':
          return 'text-yellow-400 bg-yellow-900/30';
        case 'High':
          return 'text-red-400 bg-red-900/30';
        default:
          return 'text-gray-400 bg-gray-800/50';
      }
    } else {
      switch (risk) {
        case 'Low':
          return 'text-green-600 bg-green-50';
        case 'Medium':
          return 'text-yellow-600 bg-yellow-50';
        case 'High':
          return 'text-red-600 bg-red-50';
        default:
          return 'text-gray-600 bg-gray-50';
      }
    }
  };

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
              // Validate it's an array of TranscriptEntry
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
          } catch (jsonError) {
            // Not JSON, try parsing as plain text
          }

          // Parse as plain text (format: "Speaker: Text" or similar)
          const lines = content.split('\n').filter(line => line.trim());
          const entries: TranscriptEntry[] = [];
          let currentTime = Date.now();

          lines.forEach((line, index) => {
            // Try different formats
            // Format 1: "provider: Hello there"
            // Format 2: "[provider] Hello there"
            // Format 3: "Provider: Hello there"
            const speakerMatch = line.match(/^(?:\[?)(provider|patient|scheduler|doctor|patient|system)(?:\]?)[:\-]\s*(.+)$/i);
            
            if (speakerMatch) {
              const [, speakerRaw, text] = speakerMatch;
              const speaker = speakerRaw.toLowerCase() === 'patient' ? 'patient' : 
                            speakerRaw.toLowerCase() === 'doctor' || speakerRaw.toLowerCase() === 'scheduler' ? 'provider' :
                            speakerRaw.toLowerCase() as 'provider' | 'patient' | 'system';
              
              entries.push({
                id: `imported_${Date.now()}_${index}`,
                speaker: speaker || 'provider',
                text: text.trim(),
                timestamp: currentTime,
              });
              currentTime += 2000; // 2 seconds between entries
            } else if (line.trim()) {
              // If no speaker label, alternate between provider and patient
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
            reject(new Error('Could not parse transcript. Please ensure the file contains text in a readable format.'));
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

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      setError(null);
      const entries = await parseTranscriptFile(file);
      setTranscript(entries);
      setAnalysis(null); // Clear previous analysis
      setShowUploadModal(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (err: any) {
      setError(`Failed to load transcript: ${err.message}`);
      console.error('File upload error:', err);
    }
  };

  const handlePasteSubmit = () => {
    if (!pasteText.trim()) {
      setError('Please paste some transcript text');
      return;
    }

    try {
      // Try parsing as JSON first
      try {
        const jsonData = JSON.parse(pasteText);
        if (Array.isArray(jsonData)) {
          const entries = jsonData.map((item: any, index: number) => ({
            id: item.id || `pasted_${Date.now()}_${index}`,
            speaker: item.speaker || 'provider',
            text: item.text || '',
            timestamp: item.timestamp || Date.now() + index * 1000,
            confidence: item.confidence,
          }));
          setTranscript(entries);
          setAnalysis(null);
          setPasteText('');
          setShowPasteInput(false);
          return;
        }
      } catch (jsonError) {
        // Not JSON, parse as plain text
      }

      // Parse as plain text
      const lines = pasteText.split('\n').filter(line => line.trim());
      const entries: TranscriptEntry[] = [];
      let currentTime = Date.now();

      lines.forEach((line, index) => {
        const speakerMatch = line.match(/^(?:\[?)(provider|patient|scheduler|doctor|system)(?:\]?)[:\-]\s*(.+)$/i);
        
        if (speakerMatch) {
          const [, speakerRaw, text] = speakerMatch;
          const speaker = speakerRaw.toLowerCase() === 'patient' ? 'patient' : 
                        speakerRaw.toLowerCase() === 'doctor' || speakerRaw.toLowerCase() === 'scheduler' ? 'provider' :
                        speakerRaw.toLowerCase() as 'provider' | 'patient' | 'system';
          
          entries.push({
            id: `pasted_${Date.now()}_${index}`,
            speaker: speaker || 'provider',
            text: text.trim(),
            timestamp: currentTime,
          });
          currentTime += 2000;
        } else if (line.trim()) {
          const speaker = entries.length % 2 === 0 ? 'provider' : 'patient';
          entries.push({
            id: `pasted_${Date.now()}_${index}`,
            speaker,
            text: line.trim(),
            timestamp: currentTime,
          });
          currentTime += 2000;
        }
      });

      if (entries.length === 0) {
        setError('Could not parse pasted text. Please use format: "Speaker: Text" or JSON array.');
        return;
      }

      setTranscript(entries);
      setAnalysis(null);
      setPasteText('');
      setShowPasteInput(false);
      setError(null);
    } catch (err: any) {
      setError(`Failed to parse pasted text: ${err.message}`);
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-3xl font-bold text-gray-800">Call Review</h2>
            <p className="text-base mt-1 text-gray-600">
              Post-call analysis and insights
            </p>
          </div>
          <div className="flex items-center space-x-2">
            {transcript.length === 0 && (
              <>
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center space-x-2 border border-gray-300 text-base font-semibold"
                >
                  <Upload className="w-5 h-5" />
                  <span>Upload File</span>
                </button>
                <button
                  onClick={() => setShowPasteInput(true)}
                  className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 flex items-center space-x-2 border border-gray-300 text-base font-semibold"
                >
                  <Clipboard className="w-5 h-5" />
                  <span>Paste Text</span>
                </button>
              </>
            )}
            <button
              onClick={handleAnalyze}
              disabled={isAnalyzing || transcript.length === 0}
              className="px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed text-base font-semibold"
            >
              {isAnalyzing ? 'Analyzing...' : 'Analyze Call'}
            </button>
          </div>
        </div>
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="rounded-lg p-6 max-w-md w-full mx-4 bg-white border border-gray-200 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-800">Upload Transcript File</h3>
              <button
                onClick={() => {
                  setShowUploadModal(false);
                  if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                  }
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-base mb-4 text-gray-600">
              Upload a JSON file (TranscriptEntry[] format) or a text file with transcript lines.
              <br />
              <br />
              Text format examples:
              <br />
              • provider: Hello, how can I help you?
              <br />
              • patient: I need to schedule an appointment
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.txt,.text"
              onChange={handleFileUpload}
              className="w-full mb-4"
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => {
                  setShowUploadModal(false);
                  if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                  }
                }}
                className="px-4 py-2 rounded-lg text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-300"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Paste Input */}
      {showPasteInput && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="rounded-lg p-6 max-w-2xl w-full mx-4 max-h-[80vh] flex flex-col bg-white border border-gray-200 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-gray-800">Paste Transcript</h3>
              <button
                onClick={() => {
                  setShowPasteInput(false);
                  setPasteText('');
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-base mb-4 text-gray-600">
              Paste your transcript here. You can use:
              <br />
              • JSON format: Array of TranscriptEntry objects
              <br />
              • Text format: Lines like "provider: Hello" or "patient: Hi there"
            </p>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              placeholder="provider: Hello, how can I help you?&#10;patient: I need to schedule an appointment&#10;provider: I can help with that..."
              className="flex-1 w-full p-3 border border-gray-300 rounded-lg font-mono text-base mb-4 resize-none bg-white text-gray-800 placeholder-gray-400"
              rows={10}
            />
            <div className="flex justify-end space-x-2">
              <button
                onClick={() => {
                  setShowPasteInput(false);
                  setPasteText('');
                }}
                className="px-4 py-2 rounded-lg text-gray-700 bg-gray-100 hover:bg-gray-200 border border-gray-300 text-base font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handlePasteSubmit}
                className="px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 text-base font-semibold"
              >
                Load Transcript
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="border-l-4 p-4 m-4 bg-red-50 border-red-500">
          <div className="flex">
            <AlertTriangle className="w-5 h-5 mr-2 text-red-600" />
            <p className="text-base text-red-700">{error}</p>
          </div>
        </div>
      )}

      {isAnalyzing ? (
        <div className="flex-1 flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 mx-auto mb-4 border-teal-500" />
            <p className="text-gray-700">Analyzing conversation...</p>
          </div>
        </div>
      ) : analysis ? (
        <div className="flex-1 overflow-y-auto bg-gray-50 flex flex-col">
          {/* Header */}
          <div className="bg-white border-b border-gray-200 px-6 py-2 flex-shrink-0">
            <h1 className="text-3xl font-bold text-gray-800">OPERATOR DASHBOARD</h1>
          </div>

          {/* KPIs Section */}
          <div className="bg-white border-b border-gray-200 px-6 py-2 flex-shrink-0">
            <div className="grid grid-cols-5 gap-4">
              <div>
                <div className="text-sm font-medium text-gray-600 mb-1">Calls Handled (Today)</div>
                <div className="text-4xl font-bold text-gray-800">1</div>
              </div>
              <div>
                <div className="text-sm font-medium text-gray-600 mb-1">Avg Handle Time</div>
                <div className="text-4xl font-bold text-gray-800">
                  {(() => {
                    const duration = analysis.call_metadata.duration_seconds;
                    const mins = Math.floor(duration / 60);
                    const secs = Math.floor(duration % 60);
                    return `${mins}m${secs.toString().padStart(2, '0')}s`;
                  })()}
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-gray-600 mb-1">First Call Resolution</div>
                <div className="text-4xl font-bold text-gray-800">
                  {(() => {
                    // Calculate based on call completion - if transcript ends properly, assume resolved
                    const lastEntry = analysis.transcript[analysis.transcript.length - 1];
                    const hasResolution = lastEntry?.text.toLowerCase().includes('thank') || 
                                         lastEntry?.text.toLowerCase().includes('appreciate') ||
                                         lastEntry?.text.toLowerCase().includes('goodbye');
                    return hasResolution ? '100%' : '0%';
                  })()}
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-gray-600 mb-1">Empathy CSAT</div>
                <div className="text-4xl font-bold text-gray-800">
                  {(() => {
                    const empathyScore = roleType === 'clinical' && analysis.empathy_analysis.care_score
                      ? analysis.empathy_analysis.care_score.overall_score
                      : analysis.empathy_analysis.scheduler_score?.overall_score || 0;
                    return empathyScore.toFixed(1);
                  })()}
                </div>
              </div>
              <div>
                <div className="text-sm font-medium text-gray-600 mb-1">Bias Overall</div>
                <div className="text-4xl font-bold text-gray-800">
                  {(() => {
                    const biasRisk = analysis.bias_scorecard.overall_bias_risk;
                    const riskValue = biasRisk === 'Low' ? 20 : biasRisk === 'Medium' ? 50 : 80;
                    return riskValue;
                  })()}
                </div>
              </div>
            </div>
          </div>

          {/* Main Dashboard - 3 Columns */}
          <div className="flex-1 overflow-hidden p-4">
            <div className="grid grid-cols-3 gap-4 h-full">
              {/* Left Column - Disposition */}
              <div className="flex flex-col">
                <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200 h-full flex flex-col">
                  <h3 className="text-xl font-bold text-gray-800 mb-4">Disposition</h3>
                  <div className="space-y-3 flex-1">
                    <div className="bg-gray-50 rounded-lg border border-gray-200 p-3 text-left">
                      <div className="text-lg font-bold text-gray-800 mb-2">Scheduled</div>
                      <div className="text-3xl font-bold text-gray-900 text-center">1</div>
                    </div>
                    <div className="bg-gray-50 rounded-lg border border-gray-200 p-3 text-left">
                      <div className="text-lg font-bold text-gray-800 mb-2">Scheduling</div>
                      <div className="text-3xl font-bold text-gray-900 text-center">0</div>
                    </div>
                    <div className="bg-gray-50 rounded-lg border border-gray-200 p-3 text-left">
                      <div className="text-lg font-bold text-gray-800 mb-2">Sent to Front Office</div>
                      <div className="text-3xl font-bold text-gray-900 text-center">0</div>
                    </div>
                  </div>
                  <button
                    onClick={() => setShowTranscriptPage(true)}
                    className="mt-3 w-full px-3 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 flex items-center justify-center space-x-2 text-base font-semibold"
                  >
                    <FileText className="w-5 h-5" />
                    <span>View Transcript</span>
                  </button>
                </div>
              </div>

              {/* Center Column - EMPATHY (CARE) */}
              <div className="flex flex-col">
                <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200 flex-1 flex flex-col overflow-hidden">
                  <h3 className="text-xl font-bold text-gray-800 mb-2">EMPATHY (CARE)</h3>
                  
                  {(() => {
                    const empathyScore = roleType === 'clinical' && analysis.empathy_analysis.care_score
                      ? analysis.empathy_analysis.care_score
                      : analysis.empathy_analysis.scheduler_score;
                    
                    if (!empathyScore) return null;

                    // Convert 0-5 scale to 0-100 (multiply by 20)
                    const overallScore100 = empathyScore.overall_score * 20;
                    
                    // Map CARE components to design labels
                    const careComponents = [
                      { key: 'connect', label: 'Connect', value: empathyScore.connect.score, evidence: empathyScore.connect.evidence },
                      { key: 'appreciate', label: 'Acknowledge', value: empathyScore.appreciate.score, evidence: empathyScore.appreciate.evidence },
                      { key: 'respond', label: 'Read', value: empathyScore.respond.score, evidence: empathyScore.respond.evidence },
                      { key: 'empower', label: 'Empower', value: empathyScore.empower.score, evidence: empathyScore.empower.evidence },
                    ];

                    // Spider graph data (4 components only)
                    const spiderData = careComponents.map(c => ({ label: c.label, value: c.value, max: 5 }));

                    return (
                      <div className="flex-1 flex flex-col items-center justify-between overflow-hidden">
                        {/* Circular Gauge */}
                        <div className="flex justify-center flex-shrink-0 mb-6">
                          <CircularGauge value={overallScore100} size={140} color="#40e0d0" />
                        </div>

                        {/* Spider Graph */}
                        <div className="w-full flex-shrink-0 mb-6 bg-gray-50 rounded-lg border border-gray-200 p-3 flex justify-center">
                          <SpiderChart data={spiderData} size={150} color="#40e0d0" labelFontSize={12} />
                        </div>

                        {/* Individual Component Scores */}
                        <div className="w-full space-y-1 flex-1 overflow-y-auto">
                          {careComponents.map((comp) => (
                            <details key={comp.key} className="group">
                              <summary className="flex items-center justify-between cursor-pointer list-none">
                                <span className="text-base font-semibold text-gray-700 capitalize">{comp.label}</span>
                                <div className="flex items-center space-x-2">
                                  <div className="w-20 h-2 bg-gray-200 rounded-full overflow-hidden">
                                    <div
                                      className="h-full bg-teal-500 rounded-full"
                                      style={{ width: `${(comp.value / 5) * 100}%` }}
                                    />
                                  </div>
                                  <span className="text-base font-bold text-gray-800 w-14 text-right">
                                    {comp.value.toFixed(1)}/5
                                  </span>
                                  <span className="text-xs text-gray-400 group-open:rotate-180 transition-transform">▼</span>
                                </div>
                              </summary>
                              <div className="mt-1 p-2 bg-gray-50 rounded text-xs text-gray-600">
                                <div className="font-semibold mb-1">Evidence:</div>
                                <ul className="list-disc list-inside space-y-1">
                                  {comp.evidence && comp.evidence.length > 0 ? (
                                    comp.evidence.map((ev, idx) => (
                                      <li key={idx}>{ev}</li>
                                    ))
                                  ) : (
                                    <li>No specific evidence recorded</li>
                                  )}
                                </ul>
                              </div>
                            </details>
                          ))}
                        </div>

                        {/* Improvement Feedback */}
                        <div className="w-full pt-3 border-t border-gray-200 flex-shrink-0">
                          <h4 className="text-base font-bold text-gray-800 mb-2">Improvement Feedback</h4>
                          <ul className="space-y-2">
                            {(() => {
                              const feedback: string[] = [];
                              
                              // More specific feedback based on actual scores and evidence
                              if (empathyScore.appreciate.score < 3.5) {
                                const evidence = empathyScore.appreciate.evidence?.[0] || '';
                                if (evidence) {
                                  feedback.push(`Acknowledge concern explicitly - Consider validating patient's concerns like: "${evidence.substring(0, 50)}..."`);
                                } else {
                                  feedback.push('Acknowledge concern explicitly - Patient concerns were not fully acknowledged during this call');
                                }
                              }
                              if (empathyScore.empower.score < 3.5) {
                                const evidence = empathyScore.empower.evidence?.[0] || '';
                                if (evidence) {
                                  feedback.push(`Offer two options before closing - Provide more agency like: "${evidence.substring(0, 50)}..."`);
                                } else {
                                  feedback.push('Offer two options before closing - Patient had limited choices presented during this call');
                                }
                              }
                              if (empathyScore.connect.score < 3.5) {
                                const evidence = empathyScore.connect.evidence?.[0] || '';
                                if (evidence) {
                                  feedback.push(`Use patient name more frequently - Build connection like: "${evidence.substring(0, 50)}..."`);
                                } else {
                                  feedback.push('Use patient name more frequently - Personal connection could be strengthened in this call');
                                }
                              }
                              if (empathyScore.respond.score < 3.5) {
                                const evidence = empathyScore.respond.evidence?.[0] || '';
                                if (evidence) {
                                  feedback.push(`Provide clearer explanations - Improve clarity like: "${evidence.substring(0, 50)}..."`);
                                } else {
                                  feedback.push('Provide clearer explanations - Some responses could be more clear and direct');
                                }
                              }
                              
                              return feedback.length > 0 ? (
                                feedback.map((item, idx) => (
                                  <li key={idx} className="text-sm text-gray-800 flex items-start leading-relaxed">
                                    <span className="text-teal-500 mr-2 font-bold">•</span>
                                    <span>{item}</span>
                                  </li>
                                ))
                              ) : (
                                <li className="text-sm text-gray-600 font-medium">Excellent performance - No specific feedback needed for this call</li>
                              );
                            })()}
                          </ul>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Right Column - BIAS SCORE */}
              <div className="flex flex-col">
                <div className="bg-white rounded-lg shadow-sm p-4 border border-gray-200 flex-1 flex flex-col overflow-hidden">
                  <h3 className="text-xl font-bold text-gray-800 mb-2">BIAS SCORE</h3>
                  
                  {/* Circular Gauge for Overall Bias Score */}
                  <div className="mb-6 flex justify-center flex-shrink-0">
                    {(() => {
                      const biasRisk = analysis.bias_scorecard.overall_bias_risk;
                      const riskValue = biasRisk === 'Low' ? 20 : biasRisk === 'Medium' ? 50 : 80;
                      return (
                        <CircularGauge value={riskValue} size={140} color="#40e0d0" />
                      );
                    })()}
                  </div>

                  {/* Spider Graph for Bias */}
                  <div className="mb-6 flex justify-center flex-shrink-0 bg-gray-50 rounded-lg border border-gray-200 p-3">
                    <SpiderChart
                      data={Object.entries(analysis.bias_scorecard.dimensions).map(([key, dim]) => ({
                        label: key.replace(/_/g, ' '),
                        value: dim.score,
                        max: 3,
                      }))}
                      size={150}
                      color="#40e0d0"
                      labelFontSize={12}
                    />
                  </div>

                  {/* Bias Components with Progress Bars */}
                  <div className="flex-1 overflow-y-auto space-y-2">
                    {Object.entries(analysis.bias_scorecard.dimensions).map(([key, dimension]) => {
                      // Convert 0-3 scale to 0-100 for display
                      const score100 = (dimension.score / 3) * 100;
                      return (
                        <details key={key} className="group">
                          <summary className="flex items-center justify-between cursor-pointer list-none mb-1">
                            <span className="text-base font-semibold text-gray-700 capitalize">
                              {key.replace(/_/g, ' ')}
                            </span>
                            <div className="flex items-center space-x-2">
                              <span className="text-base font-bold text-gray-800">{dimension.score}/3</span>
                              <span className="text-xs text-gray-400 group-open:rotate-180 transition-transform">▼</span>
                            </div>
                          </summary>
                          <div className="mb-1">
                            <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-teal-500 rounded-full"
                                style={{ width: `${score100}%` }}
                              />
                            </div>
                            <div className="mt-1 p-2 bg-gray-50 rounded text-xs text-gray-600">
                              <div className="font-semibold mb-1">Reasoning:</div>
                              <p className="mb-2">{dimension.reasoning}</p>
                              <div className="font-semibold mb-1">Evidence:</div>
                              <p className="italic">"{dimension.evidence}"</p>
                            </div>
                          </div>
                        </details>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex items-center justify-center bg-gray-50">
          <div className="text-center max-w-md text-gray-700">
            <FileText className="w-16 h-16 mx-auto mb-4 opacity-50 text-gray-400" />
            <p className="text-xl font-semibold mb-2 text-gray-800">No analysis available</p>
            <p className="text-base mb-4 text-gray-600">
              {transcript.length === 0
                ? 'To analyze a call, you can:'
                : 'Click "Analyze Call" to generate insights'}
            </p>
            {transcript.length === 0 && (
              <div className="text-left text-base space-y-2 p-4 rounded-lg bg-white border border-gray-200 text-gray-600">
                <p>• Record a conversation in the "Live Assist" screen</p>
                <p>• Use the "Echo Analysis" screen to analyze past calls</p>
                <p>• Upload a transcript file using the "Upload File" button above</p>
                <p>• Paste transcript text using the "Paste Text" button above</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Transcript Page */}
      {showTranscriptPage && analysis && (
        <TranscriptPage
          transcript={analysis.transcript}
          onClose={() => setShowTranscriptPage(false)}
        />
      )}
    </div>
  );
};

