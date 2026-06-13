/**
 * Sidebar Navigation Component
 * Provides navigation between Training, Live, and Review screens
 */

import React from 'react';
import { BookOpen, Radio, FileText, BarChart3 } from 'lucide-react';
import { useTheme } from '../contexts/ThemeContext';

export type ScreenType = 'training' | 'live' | 'review' | 'analysis';

interface SidebarProps {
  currentScreen: ScreenType;
  onScreenChange: (screen: ScreenType) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentScreen,
  onScreenChange,
}) => {
  const { theme } = useTheme();
  const menuItems = [
    {
      id: 'training' as ScreenType,
      label: 'Training',
      icon: BookOpen,
      description: 'Practice with AI patient',
    },
    {
      id: 'live' as ScreenType,
      label: 'Live Assist',
      icon: Radio,
      description: 'Real-time coaching',
    },
    {
      id: 'review' as ScreenType,
      label: 'Review',
      icon: FileText,
      description: 'Post-call analysis',
    },
    {
      id: 'analysis' as ScreenType,
      label: 'Echo Analysis',
      icon: BarChart3,
      description: 'Call log & analysis',
    },
  ];

  return (
    <div className="w-80 flex flex-col h-full bg-white text-gray-800 border-r border-gray-200">
      <div className="p-6 border-b border-gray-200">
        <h1 className="text-4xl font-bold text-gray-800">ECHO</h1>
        <p className="text-lg mt-2 text-gray-600">
          Empathy & Bias-Informed Feedback
        </p>
      </div>

      <nav className="flex-1 p-4 space-y-3">
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentScreen === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onScreenChange(item.id)}
              className={`w-full flex items-center space-x-4 px-5 py-4 rounded-lg transition-colors ${
                isActive
                  ? 'bg-teal-50 text-teal-700 border border-teal-200'
                  : 'text-gray-600 hover:bg-gray-50 hover:text-gray-800 border border-transparent'
              }`}
            >
              <Icon className="w-7 h-7" />
              <div className="flex flex-col items-start">
                <span className="text-xl font-bold">{item.label}</span>
                <span className="text-base opacity-75">{item.description}</span>
              </div>
            </button>
          );
        })}
      </nav>
    </div>
  );
};

