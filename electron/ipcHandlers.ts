// ipcHandlers.ts

import { ipcMain, app } from "electron"
import { AppState } from "./main"

export function initializeIpcHandlers(appState: AppState): void {
  ipcMain.handle(
    "update-content-dimensions",
    async (event, { width, height }: { width: number; height: number }) => {
      if (width && height) {
        appState.setWindowDimensions(width, height)
      }
    }
  )

  ipcMain.handle("delete-screenshot", async (event, path: string) => {
    return appState.deleteScreenshot(path)
  })

  ipcMain.handle("take-screenshot", async () => {
    try {
      const screenshotPath = await appState.takeScreenshot()
      const preview = await appState.getImagePreview(screenshotPath)
      return { path: screenshotPath, preview }
    } catch (error) {
      console.error("Error taking screenshot:", error)
      throw error
    }
  })

  ipcMain.handle("get-screenshots", async () => {
    console.log({ view: appState.getView() })
    try {
      let previews = []
      if (appState.getView() === "queue") {
        previews = await Promise.all(
          appState.getScreenshotQueue().map(async (path) => ({
            path,
            preview: await appState.getImagePreview(path)
          }))
        )
      } else {
        previews = await Promise.all(
          appState.getExtraScreenshotQueue().map(async (path) => ({
            path,
            preview: await appState.getImagePreview(path)
          }))
        )
      }
      previews.forEach((preview: any) => console.log(preview.path))
      return previews
    } catch (error) {
      console.error("Error getting screenshots:", error)
      throw error
    }
  })

  ipcMain.handle("toggle-window", async () => {
    appState.toggleMainWindow()
  })

  ipcMain.handle("reset-queues", async () => {
    try {
      appState.clearQueues()
      console.log("Screenshot queues have been cleared.")
      return { success: true }
    } catch (error: any) {
      console.error("Error resetting queues:", error)
      return { success: false, error: error.message }
    }
  })

  // IPC handler for analyzing audio from base64 data
  ipcMain.handle("analyze-audio-base64", async (event, data: string, mimeType: string) => {
    try {
      const result = await appState.processingHelper.processAudioBase64(data, mimeType)
      return result
    } catch (error: any) {
      console.error("Error in analyze-audio-base64 handler:", error)
      throw error
    }
  })

  // IPC handler for analyzing audio from file path
  ipcMain.handle("analyze-audio-file", async (event, path: string) => {
    try {
      const result = await appState.processingHelper.processAudioFile(path)
      return result
    } catch (error: any) {
      console.error("Error in analyze-audio-file handler:", error)
      throw error
    }
  })

  // IPC handler for analyzing image from file path
  ipcMain.handle("analyze-image-file", async (event, path: string) => {
    try {
      const result = await appState.processingHelper.getLLMHelper().analyzeImageFile(path)
      return result
    } catch (error: any) {
      console.error("Error in analyze-image-file handler:", error)
      throw error
    }
  })

  ipcMain.handle("gemini-chat", async (event, message: string) => {
    try {
      const result = await appState.processingHelper.getLLMHelper().chatWithGemini(message);
      return result;
    } catch (error: any) {
      console.error("Error in gemini-chat handler:", error);
      throw error;
    }
  });

  ipcMain.handle("quit-app", () => {
    app.quit()
  })

  // Window movement handlers
  ipcMain.handle("move-window-left", async () => {
    appState.moveWindowLeft()
  })

  ipcMain.handle("move-window-right", async () => {
    appState.moveWindowRight()
  })

  ipcMain.handle("move-window-up", async () => {
    appState.moveWindowUp()
  })

  ipcMain.handle("move-window-down", async () => {
    appState.moveWindowDown()
  })

  ipcMain.handle("center-and-show-window", async () => {
    appState.centerAndShowWindow()
  })

  // LLM Model Management Handlers
  ipcMain.handle("get-current-llm-config", async () => {
    try {
      const llmHelper = appState.processingHelper.getLLMHelper();
      return {
        provider: llmHelper.getCurrentProvider(),
        model: llmHelper.getCurrentModel(),
        isOllama: llmHelper.isUsingOllama()
      };
    } catch (error: any) {
      console.error("Error getting current LLM config:", error);
      throw error;
    }
  });

  ipcMain.handle("get-available-ollama-models", async () => {
    try {
      const llmHelper = appState.processingHelper.getLLMHelper();
      const models = await llmHelper.getOllamaModels();
      return models;
    } catch (error: any) {
      console.error("Error getting Ollama models:", error);
      throw error;
    }
  });

  ipcMain.handle("switch-to-ollama", async (_, model?: string, url?: string) => {
    try {
      const llmHelper = appState.processingHelper.getLLMHelper();
      await llmHelper.switchToOllama(model, url);
      return { success: true };
    } catch (error: any) {
      console.error("Error switching to Ollama:", error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("switch-to-gemini", async (_, apiKey?: string) => {
    try {
      const llmHelper = appState.processingHelper.getLLMHelper();
      await llmHelper.switchToGemini(apiKey);
      return { success: true };
    } catch (error: any) {
      console.error("Error switching to Gemini:", error);
      return { success: false, error: error.message };
    }
  });

  ipcMain.handle("test-llm-connection", async () => {
    try {
      const llmHelper = appState.processingHelper.getLLMHelper();
      const result = await llmHelper.testConnection();
      return result;
    } catch (error: any) {
      console.error("Error testing LLM connection:", error);
      return { success: false, error: error.message };
    }
  });

  // Dataset loading handler for Scheduling Calls
  ipcMain.handle("load-scheduling-calls-dataset", async () => {
    try {
      const fs = require("fs");
      const path = require("path");
      
      const datasetDir = path.join(process.cwd(), "Redacted_Output_SchedulingCalls");
      
      if (!fs.existsSync(datasetDir)) {
        return { success: false, error: "Dataset directory not found", calls: [] };
      }

      const REMOVED_CALL_IDS = [
        "0015", "0016", "0035", "0038", "0044", "0046", "0051", "0056",
        "0063", "0067", "0072", "0075", "0082", "0087", "0093", "0095",
        "0105", "0106", "0109"
      ];

      const files = fs.readdirSync(datasetDir)
        .filter((file: string) => file.endsWith("_diarized.txt"))
        .sort();

      const calls: any[] = [];

      for (const file of files) {
        const callIdMatch = file.match(/CallID_(\d+)_diarized\.txt/);
        if (!callIdMatch) continue;

        const callId = callIdMatch[1];
        if (REMOVED_CALL_IDS.includes(callId)) continue;

        const filePath = path.join(datasetDir, file);
        const content = fs.readFileSync(filePath, "utf-8");
        
        // Parse diarized transcript
        const transcript: any[] = [];
        const lines = content.split("\n").filter((line: string) => line.trim());
        let baseTimestamp = Date.now() - 3600000;
        let entryIndex = 0;

        for (const line of lines) {
          const match = line.match(/\[(\d{2}):(\d{2}):(\d{2}),(\d{3})\s*-->\s*(\d{2}):(\d{2}):(\d{2}),(\d{3})\]\s*(Speaker\s+[AB]):\s*(.+)/);
          
          if (match) {
            const [, h1, m1, s1, ms1, , , , , speakerLabel, text] = match;
            const startTime = 
              parseInt(h1) * 3600000 + 
              parseInt(m1) * 60000 + 
              parseInt(s1) * 1000 + 
              parseInt(ms1);
            
            const speaker = speakerLabel.trim().toLowerCase().includes("speaker a")
              ? "provider"
              : "patient";
            
            transcript.push({
              id: `${callId}_${entryIndex++}`,
              speaker,
              text: text.trim(),
              timestamp: baseTimestamp + startTime,
            });
          }
        }

        if (transcript.length > 0) {
          calls.push({
            callId: `CallID_${callId}`,
            transcript,
            rawText: content,
          });
        }
      }

      return { success: true, calls, totalCalls: calls.length };
    } catch (error: any) {
      console.error("Error loading scheduling calls dataset:", error);
      return { success: false, error: error.message, calls: [] };
    }
  });
}
