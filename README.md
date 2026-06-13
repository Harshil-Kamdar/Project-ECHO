# Project ECHO - Empathy and Bias-Informed Conversational Feedback

**ECHO** (Empathy- and Bias-Informed Conversational Feedback) is an AI-powered healthcare conversation analysis platform that helps healthcare providers and schedulers improve patient communication through real-time empathy scoring and bias detection.

## 🎯 What ECHO Does

ECHO analyzes healthcare conversations (both live and recorded) to provide:

- **Real-time Empathy Scoring** using the validated CARE framework (Connect, Appreciate, Respond, Empower)
- **Bias Detection** across 9 dimensions using the INSIGHT-9 framework (referencing RIAS standards)
- **Live Coaching** with real-time nudges during conversations
- **Post-Call Analysis** with comprehensive scorecards and heat map visualizations
- **Call Log Management** for tracking and analyzing past conversations

## ✨ Key Features

### 1. **Live Assist Screen**
- Real-time transcription of conversations
- Live empathy and bias scoring as you speak
- Instant coaching nudges for improvement
- Visual score cards showing current performance
- Automatic transfer to Review screen for detailed analysis

### 2. **Review Screen**
- Comprehensive post-call analysis
- CARE framework empathy scores (1-5 scale)
- INSIGHT-9 bias scorecard (0-3 scale per dimension)
- Heat map visualization showing empathy-sentiment correlation over time
- Full transcript with speaker identification
- **Upload or paste transcripts** from external sources

### 3. **Echo Analysis Screen**
- Call log with search and filtering
- One-click analysis for any past call
- Mock call data for demonstration
- Integration with Review screen for detailed insights

### 4. **Training Screen**
- Practice conversations with AI patient simulation
- Role-based training (Clinical vs Scheduler)
- Real-time feedback during practice

## 🏗️ Architecture

### Scoring Frameworks

**CARE Framework** (Consultation and Relational Empathy):
- **Connect**: Name/emotion recognition
- **Appreciate**: Validation of concerns
- **Respond**: Communication clarity
- **Empower**: Patient agency in decisions

**INSIGHT-9 Bias Dimensions**:
1. Identity Respect
2. Language/Accent
3. Race/Ethnicity
4. Insurance/Financial
5. Disability
6. Age
7. Weight/Appearance
8. Mental Health
9. Gatekeeping

### Real-Time Scoring Engine

- **Incremental Analysis**: Analyzes recent transcript entries for efficiency
- **Dual Scoring System**:
  - Full LLM analysis every 10 seconds (accurate)
  - Quick heuristic scores every 3 seconds (responsive)
- **Automatic Updates**: Scores refresh as conversation progresses
- **Performance Optimized**: Throttled API calls to prevent overload

## 🚀 Quick Start

### Prerequisites

- Node.js (v16 or higher)
- npm or pnpm
- OpenAI API key OR Anthropic API key (for LLM services)

### Installation

1. **Clone the repository:**
```bash
git clone https://github.com/Harshil-Kamdar/Project-ECHO.git
cd Project-ECHO
```

2. **Install dependencies:**
```bash
npm install
```

3. **Set up environment variables:**
Create a `.env` file in the root directory:
```env
# Required: OpenAI or Anthropic API key
OPENAI_API_KEY=your_openai_api_key_here
# OR
ANTHROPIC_API_KEY=your_anthropic_api_key_here

# Optional: For OpenAI Whisper transcription
OPENAI_API_KEY=your_openai_api_key_here
```

4. **Run the application:**
```bash
npm start
```

This will:
- Start the Vite dev server on port 5180
- Compile Electron TypeScript code
- Launch the Electron application window

## 📖 Usage Guide

### Live Assist (Real-Time Analysis)

1. Navigate to **"Live Assist"** in the sidebar
2. Select your role type (Clinical or Scheduler)
3. Click **"Start Recording"** to begin transcription
4. Watch real-time scores update as you speak:
   - **Empathy Score**: Overall CARE score (1-5) with breakdown
   - **Bias Risk**: Overall risk level with highest dimension
5. Receive coaching nudges for improvement opportunities
6. Click **"Analyze in Review Screen →"** when done to see full analysis

### Review Screen (Post-Call Analysis)

1. Navigate to **"Review"** in the sidebar
2. Load a transcript via:
   - **Upload File**: JSON or text file with transcript
   - **Paste Text**: Copy-paste transcript directly
   - **From Live Assist**: Automatically transferred after recording
3. Click **"Analyze Call"** to generate:
   - CARE empathy scores
   - INSIGHT-9 bias scorecard
   - Heat map visualization
   - Full transcript with timestamps

### Echo Analysis (Call Log)

1. Navigate to **"Echo Analysis"** in the sidebar
2. Browse the call log (mock data included)
3. Use search and filters to find specific calls
4. Click **"Echo Analysis"** button on any call
5. View comprehensive analysis report

## 🔧 Technical Details

### Technology Stack

- **Frontend**: React + TypeScript + Tailwind CSS
- **Desktop**: Electron
- **Build Tool**: Vite
- **State Management**: React Query
- **AI Services**: OpenAI GPT-4 / Anthropic Claude

### Service Architecture

- **Transcription Services**:
  - OpenAI Whisper API (recommended)
  - AWS Transcribe Medical (production)
  - Web Speech API (fallback)

- **LLM Services**:
  - LocalLLMService: Direct API calls (OpenAI/Anthropic)
  - AWSLLMService: AWS Lambda + Bedrock integration

- **Scoring Engine**:
  - Real-time incremental analysis
  - Caching and throttling for performance
  - Quick heuristic fallbacks

### File Structure

```
src/
├── pages/
│   ├── LiveScreen.tsx          # Real-time analysis
│   ├── ReviewScreen.tsx        # Post-call analysis
│   ├── EchoAnalysisScreen.tsx  # Call log
│   └── TrainingScreen.tsx      # AI patient practice
├── services/
│   ├── llm/                    # LLM service implementations
│   ├── transcription/          # Transcription services
│   └── scoring/                # Real-time scoring engine
├── components/
│   ├── HeatMap.tsx             # Time-series visualization
│   └── Sidebar.tsx             # Navigation
└── types/
    └── echo.ts                 # Core domain types
```

## 🌐 AWS Infrastructure (Optional)

For production deployment with HIPAA compliance:

```bash
cd infra
pip install -r requirements.txt
cdk deploy
```

Infrastructure includes:
- S3 buckets for audio storage
- DynamoDB for analysis results
- Lambda functions for processing
- API Gateway for REST/WebSocket APIs
- KMS encryption for HIPAA compliance

## 📊 Scoring Details

### Empathy Scoring (CARE Framework)

- **Scale**: 1-5 (1 = Poor, 5 = Excellent)
- **Dimensions**: Connect, Appreciate, Respond, Empower
- **Updates**: Every 10 seconds during live calls
- **Analysis**: Based on last 10 transcript entries

### Bias Scoring (INSIGHT-9)

- **Scale**: 0-3 per dimension (0 = None, 3 = Severe)
- **Dimensions**: 9 bias categories
- **Overall Risk**: Low / Medium / High
- **Reference**: Roter Interaction Analysis System (RIAS)

## 🎨 Features in Detail

### Real-Time Scoring
- Scores update automatically as conversation progresses
- Visual indicators (color-coded cards)
- Loading states during calculation
- Fallback to quick heuristic scores for responsiveness

### Heat Map Visualization
- X-axis: Timeline of the call
- Y-axis: Empathy (top) and Sentiment (bottom)
- Colors: Green (positive) → Yellow → Red (negative)
- Shows correlation between empathy and patient sentiment

### Transcript Management
- Upload JSON files (TranscriptEntry[] format)
- Paste plain text with speaker labels
- Auto-detection of speaker roles
- Support for multiple formats

## 🔒 Privacy & Security

- **Local Processing**: All analysis can run locally with OpenAI/Anthropic APIs
- **No Data Storage**: Transcripts only stored locally (unless using AWS mode)
- **HIPAA Ready**: AWS infrastructure includes encryption and compliance features
- **API Keys**: Stored locally in `.env` file (never committed)

## 🤝 Contributing

Contributions are welcome! Areas for improvement:
- Additional transcription service integrations
- Enhanced bias detection algorithms
- More visualization options
- Performance optimizations
- Documentation improvements

## 📄 License

ISC License - Free for personal and commercial use.

## 🙏 Acknowledgments

- **CARE Framework**: Consultation and Relational Empathy measure
- **RIAS**: Roter Interaction Analysis System for bias reference
- **INSIGHT-9**: Custom bias detection framework

---

**⭐ Star this repo if ECHO helps improve healthcare communication!**

### 🏷️ Tags
`healthcare` `empathy-analysis` `bias-detection` `conversation-analysis` `real-time-scoring` `care-framework` `healthcare-ai` `patient-communication` `electron-app` `typescript` `react`
