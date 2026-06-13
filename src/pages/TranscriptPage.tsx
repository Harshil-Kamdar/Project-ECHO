/**
 * Transcript Page
 * Separate page for viewing full transcript
 */

import React from 'react';
import { FileText, X } from 'lucide-react';
import { TranscriptEntry } from '../types/echo';

interface TranscriptPageProps {
  transcript: TranscriptEntry[];
  onClose: () => void;
}

export const TranscriptPage: React.FC<TranscriptPageProps> = ({
  transcript,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 bg-gray-50 z-50 flex flex-col">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <h2 className="text-xl font-semibold text-gray-800 flex items-center">
          <FileText className="w-5 h-5 mr-2 text-gray-600" />
          Full Transcript
        </h2>
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-gray-600"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Transcript Content */}
      <div className="flex-1 overflow-y-auto p-6">
        <div className="max-w-4xl mx-auto space-y-2">
          {transcript.map((entry) => (
            <div
              key={entry.id}
              className={`p-3 rounded-lg ${
                entry.speaker === 'provider'
                  ? 'bg-teal-50 border-l-4 border-teal-500'
                  : 'bg-gray-50 border-l-4 border-gray-300'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-semibold uppercase text-gray-700">
                  {entry.speaker}
                </span>
                <span className="text-xs text-gray-500">
                  {new Date(entry.timestamp).toLocaleTimeString()}
                </span>
              </div>
              <p className="text-sm text-gray-800">{entry.text}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
