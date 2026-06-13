import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  // Load env file based on `mode` in the current working directory.
  const env = loadEnv(mode, process.cwd(), '');
  
  return {
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  // Vite automatically exposes VITE_* env vars via import.meta.env
  // We'll also expose REACT_APP_* for compatibility
  envPrefix: ['VITE_', 'REACT_APP_'],
  define: {
    // Also expose as process.env for compatibility
    'process.env.REACT_APP_MODE': JSON.stringify(env.REACT_APP_MODE || env.VITE_MODE || 'LOCAL'),
    'process.env.REACT_APP_OPENAI_API_KEY': JSON.stringify(env.REACT_APP_OPENAI_API_KEY || env.VITE_OPENAI_API_KEY || ''),
    'process.env.REACT_APP_ANTHROPIC_API_KEY': JSON.stringify(env.REACT_APP_ANTHROPIC_API_KEY || env.VITE_ANTHROPIC_API_KEY || ''),
    'process.env.REACT_APP_AWS_REGION': JSON.stringify(env.REACT_APP_AWS_REGION || env.VITE_AWS_REGION || ''),
    'process.env.REACT_APP_API_GATEWAY_ENDPOINT': JSON.stringify(env.REACT_APP_API_GATEWAY_ENDPOINT || env.VITE_API_GATEWAY_ENDPOINT || ''),
    'process.env.REACT_APP_WEBSOCKET_ENDPOINT': JSON.stringify(env.REACT_APP_WEBSOCKET_ENDPOINT || env.VITE_WEBSOCKET_ENDPOINT || ''),
  },
  server: {
    port: 9999,
    strictPort: true,
    host: '127.0.0.1', // Bind to localhost specifically
    hmr: {
      port: 9999,
    },
  },
  };
});

