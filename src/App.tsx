/**
 * ECHO - Main Application Component
 * Healthcare conversation analysis application
 */

import React, { useState, useRef, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from 'react-query';
import { Moon, Sun } from 'lucide-react';
import { Sidebar, ScreenType } from './components/Sidebar';
import { TrainingScreen } from './pages/TrainingScreen';
import { LiveScreen } from './pages/LiveScreen';
import { ReviewScreen } from './pages/ReviewScreen';
import { EchoAnalysisScreen } from './pages/EchoAnalysisScreen';
import { UserRole } from './types/echo';
import { ThemeProvider, useTheme } from './contexts/ThemeContext';
// Electron API types are defined in src/types/electron.d.ts

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: Infinity,
      cacheTime: Infinity,
    },
  },
});

const AppContent: React.FC = () => {
  const { theme, toggleTheme } = useTheme();
  const [currentScreen, setCurrentScreen] = useState<ScreenType>('training');
  const [roleType, setRoleType] = useState<UserRole>('clinical');
  const [reviewTranscript, setReviewTranscript] = useState<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Listen for navigation events from LiveScreen
  useEffect(() => {
    const handleNavigateReview = () => {
      // Load transcript from localStorage
      const savedTranscript = localStorage.getItem('echo_live_transcript');
      const savedRoleType = localStorage.getItem('echo_live_roleType');
      if (savedTranscript) {
        setReviewTranscript(JSON.parse(savedTranscript));
        if (savedRoleType) {
          setRoleType(savedRoleType as UserRole);
        }
        setCurrentScreen('review');
      }
    };

    window.addEventListener('echo-navigate-review', handleNavigateReview);
    return () => {
      window.removeEventListener('echo-navigate-review', handleNavigateReview);
    };
  }, []);

  // Effect for height monitoring (for Electron window sizing)
  useEffect(() => {
    if (!containerRef.current) return;

    const updateHeight = () => {
      if (!containerRef.current) return;
      const height = containerRef.current.scrollHeight;
      const width = containerRef.current.scrollWidth;
      window.electronAPI?.updateContentDimensions({ width, height });
    };

    const resizeObserver = new ResizeObserver(() => {
      updateHeight();
    });

    updateHeight();
    resizeObserver.observe(containerRef.current);

    const mutationObserver = new MutationObserver(() => {
      updateHeight();
    });

    mutationObserver.observe(containerRef.current, {
      childList: true,
      subtree: true,
      attributes: true,
      characterData: true,
    });

    return () => {
      resizeObserver.disconnect();
      mutationObserver.disconnect();
    };
  }, [currentScreen]);

  const renderScreen = () => {
    switch (currentScreen) {
      case 'training':
        return <TrainingScreen roleType={roleType} />;
      case 'live':
        return <LiveScreen roleType={roleType} />;
      case 'review':
        return <ReviewScreen roleType={roleType} transcript={reviewTranscript} />;
      case 'analysis':
        return <EchoAnalysisScreen />;
      default:
        return <TrainingScreen roleType={roleType} />;
    }
  };

  return (
    <div ref={containerRef} className="h-screen w-screen flex overflow-hidden bg-gray-50">
      <QueryClientProvider client={queryClient}>
        <Sidebar
          currentScreen={currentScreen}
          onScreenChange={setCurrentScreen}
        />
        <div className="flex-1 flex flex-col bg-gray-50">
          {/* Role Selector */}
          <div className="bg-white border-b border-gray-200 px-4 py-2 flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <label className="text-sm font-medium text-gray-700">
                Role Type:
              </label>
              <select
                value={roleType}
                onChange={(e) => setRoleType(e.target.value as UserRole)}
                className="px-3 py-1 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 bg-white text-gray-800"
              >
                <option value="clinical">Clinical (Doctor-Patient)</option>
                <option value="scheduler">Front Desk/Scheduling</option>
              </select>
              <button
                onClick={toggleTheme}
                className="p-2 rounded-lg transition-colors text-gray-600 hover:bg-gray-100"
                title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {theme === 'dark' ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </button>
            </div>
            <div className="text-xs text-gray-600">
              {currentScreen === 'training' && 'Practice with AI patient'}
              {currentScreen === 'live' && 'Real-time conversation analysis'}
              {currentScreen === 'review' && 'Post-call review and insights'}
              {currentScreen === 'analysis' && 'Call log and Echo Analysis'}
            </div>
          </div>
          {renderScreen()}
        </div>
      </QueryClientProvider>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
};

export default App;
