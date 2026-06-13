/**
 * Training Screen
 * Practice mode with AI patient simulation
 */

import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send, User, Bot } from 'lucide-react';
import { getLLMService } from '../services';
import { TranscriptEntry } from '../types/echo';
import { useTheme } from '../contexts/ThemeContext';

interface TrainingScreenProps {
  roleType: 'scheduler' | 'clinical';
}

export const TrainingScreen: React.FC<TrainingScreenProps> = ({ roleType }) => {
  const { theme } = useTheme();
  const [messages, setMessages] = useState<Array<{
    id: string;
    speaker: 'provider' | 'patient';
    text: string;
    timestamp: number;
  }>>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [patientContext, setPatientContext] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const llmService = getLLMService();

  useEffect(() => {
    // Initialize with a greeting from the patient
    const initialMessage = {
      id: 'init',
      speaker: 'patient' as const,
      text: roleType === 'clinical'
        ? "Hello, I've been experiencing some chest pain and I'm worried about it."
        : "Hi, I'd like to schedule an appointment with Dr. Smith, please.",
      timestamp: Date.now(),
    };
    setMessages([initialMessage]);
  }, [roleType]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSend = async () => {
    if (!inputText.trim() || isLoading) return;

    const providerMessage = {
      id: `provider_${Date.now()}`,
      speaker: 'provider' as const,
      text: inputText,
      timestamp: Date.now(),
    };

    setMessages((prev) => [...prev, providerMessage]);
    setInputText('');
    setIsLoading(true);

    try {
      const patientResponse = await llmService.simulatePatientResponse(
        inputText,
        patientContext || undefined
      );

      const patientMessage = {
        id: `patient_${Date.now()}`,
        speaker: 'patient' as const,
        text: patientResponse,
        timestamp: Date.now(),
      };

      setMessages((prev) => [...prev, patientMessage]);
    } catch (error: any) {
      console.error('Error generating patient response:', error);
      const errorMessage = {
        id: `error_${Date.now()}`,
        speaker: 'patient' as const,
        text: "I'm sorry, I didn't catch that. Could you repeat?",
        timestamp: Date.now(),
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 p-4">
        <h2 className="text-3xl font-bold text-gray-800">Training Mode</h2>
        <p className="text-base mt-1 text-gray-600">
          Practice your communication skills with an AI patient
        </p>
        <div className="mt-3">
          <label className="text-base font-semibold text-gray-700">Patient Context (optional):</label>
          <input
            type="text"
            value={patientContext}
            onChange={(e) => setPatientContext(e.target.value)}
            placeholder="e.g., Elderly patient, anxious about procedure"
            className="w-full mt-1 px-3 py-2 border border-gray-300 rounded-md text-base bg-white text-gray-800 placeholder-gray-400"
          />
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-gray-50">
        {messages.map((message) => (
          <div
            key={message.id}
            className={`flex items-start space-x-3 ${
              message.speaker === 'provider' ? 'justify-end' : 'justify-start'
            }`}
          >
            {message.speaker === 'patient' && (
              <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-teal-100 border border-teal-200">
                <Bot className="w-5 h-5 text-teal-700" />
              </div>
            )}
            <div
              className={`max-w-[70%] rounded-lg px-4 py-2 ${
                message.speaker === 'provider'
                  ? 'bg-teal-500 text-white border border-teal-600'
                  : 'bg-white text-gray-800 border border-gray-200'
              }`}
            >
              <p className="text-base">{message.text}</p>
              <span className="text-sm opacity-75 mt-1 block">
                {new Date(message.timestamp).toLocaleTimeString()}
              </span>
            </div>
            {message.speaker === 'provider' && (
              <div className="w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 bg-gray-200 border border-gray-300">
                <User className="w-5 h-5 text-gray-700" />
              </div>
            )}
          </div>
        ))}
        {isLoading && (
          <div className="flex items-start space-x-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center bg-teal-100 border border-teal-200">
              <Bot className="w-5 h-5 text-teal-700" />
            </div>
            <div className="border border-gray-200 rounded-lg px-4 py-2 bg-white">
              <div className="flex space-x-1">
                <div className="w-2 h-2 rounded-full animate-bounce bg-teal-500" />
                <div className="w-2 h-2 rounded-full animate-bounce bg-teal-500" style={{ animationDelay: '0.1s' }} />
                <div className="w-2 h-2 rounded-full animate-bounce bg-teal-500" style={{ animationDelay: '0.2s' }} />
              </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="bg-white border-t border-gray-200 p-4">
        <div className="flex space-x-2">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            onKeyPress={handleKeyPress}
            placeholder="Type your response..."
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white text-base text-gray-800 placeholder-gray-400"
            disabled={isLoading}
          />
          <button
            onClick={handleSend}
            disabled={!inputText.trim() || isLoading}
            className="px-6 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2 text-base font-semibold"
          >
            <Send className="w-5 h-5" />
            <span>Send</span>
          </button>
        </div>
      </div>
    </div>
  );
};

