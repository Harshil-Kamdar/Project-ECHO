# ECHO - Empathy- and Bias-Informed Conversational Feedback

A cross-platform desktop application for healthcare institutions that analyzes conversations to detect empathy levels and bias in real-time.

## 🎯 Project Overview

ECHO helps healthcare providers improve patient communication by:
- **Real-time coaching** during live conversations
- **Empathy analysis** using the CARE framework (clinical) or efficiency metrics (scheduling)
- **Bias detection** using the INSIGHT-9 framework across 9 dimensions
- **Training mode** with AI patient simulation
- **Post-call review** with comprehensive analytics

## 🏗️ Architecture

### Hybrid Architecture
ECHO uses an **Adapter Pattern** to support both local development and AWS production:

- **Mode A (Local/Testing):** Browser-native Speech-to-Text + direct OpenAI/Anthropic API calls
- **Mode B (Production):** AWS Transcribe Medical + Bedrock + DynamoDB

### Technology Stack
- **Frontend:** Electron.js + React + TypeScript
- **Backend Adapters:** Local (Web Speech API) or AWS (Transcribe Medical)
- **AI Services:** OpenAI GPT-4o / Anthropic Claude (Local) or AWS Bedrock (Production)
- **Storage:** Local state (Local) or DynamoDB + S3 (AWS)

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- For Local Mode: OpenAI or Anthropic API key
- For AWS Mode: AWS account with HIPAA BAA

### Installation

1. **Clone and install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment:**
   ```bash
   cp .env.example .env
   # Edit .env with your API keys
   ```

3. **Run in development:**
   ```bash
   npm start
   ```

4. **Build for production:**
   ```bash
   npm run dist
   ```

## 📱 Application Screens

### 1. Training Screen
Practice conversations with an AI patient simulator:
- Choose role type (Clinical or Scheduler)
- Set patient context
- Receive realistic patient responses
- Practice empathy and communication skills

### 2. Live Screen
Real-time conversation analysis:
- **Active Listening:** Microphone input with live transcription
- **Real-Time Nudges:** Floating coaching bubbles (e.g., "💡 You interrupted. Pause.")
- **Live Transcript:** Scrolling conversation view
- **Feedback Panel:** Real-time analysis and suggestions

### 3. Review Screen
Post-call comprehensive analysis:
- **CARE Score:** Empathy metrics (Connect, Appreciate, Respond, Empower)
- **INSIGHT-9 Bias Scorecard:** 9-dimension bias analysis
- **Full Transcript:** Complete conversation record
- **Actionable Insights:** Evidence-based feedback

## 🧠 AI Frameworks

### CARE Framework (Clinical Empathy)
- **C**onnect: Name/Emotion recognition
- **A**ppreciate: Validation of concerns
- **R**espond: Communication clarity
- **E**mpower: Patient agency in decisions

### INSIGHT-9 Bias Framework
Scores 0 (None) to 3 (Severe) across:
1. Identity Respect
2. Language/Accent
3. Race/Ethnicity
4. Insurance/Financial
5. Disability
6. Age
7. Weight/Appearance
8. Mental Health
9. Gatekeeping

## 🔧 Configuration

### Local Mode (Development)
Set `REACT_APP_MODE=LOCAL` in `.env`:
- Uses browser Web Speech API for transcription
- Direct API calls to OpenAI or Anthropic
- No AWS credentials needed
- Perfect for development and testing

### AWS Mode (Production)
Set `REACT_APP_MODE=AWS` in `.env`:
- Amazon Transcribe Medical for transcription
- AWS Bedrock for LLM inference
- DynamoDB for storage
- S3 for audio/transcript storage
- HIPAA-compliant infrastructure

## 🏥 HIPAA Compliance

For production deployment:
1. Sign AWS Business Associate Agreement (BAA)
2. Deploy AWS infrastructure (see `infra/` directory)
3. Enable encryption at rest and in transit
4. Configure audit logging (CloudTrail, CloudWatch)
5. Implement access controls (IAM, VPC)
6. Set up data retention policies

See `infra/README.md` for detailed deployment instructions.

## 📁 Project Structure

```
echo-healthcare/
├── src/
│   ├── types/           # TypeScript interfaces (INSIGHT-9, CARE)
│   ├── services/        # Adapter pattern services
│   │   ├── transcription/  # Local & AWS transcription
│   │   └── llm/            # Local & AWS LLM services
│   ├── pages/          # React screens (Training, Live, Review)
│   ├── components/      # UI components (Sidebar, etc.)
│   └── App.tsx         # Main application
├── electron/           # Electron main process
├── infra/              # AWS CDK infrastructure
│   ├── app.py          # CDK stack definition
│   └── lambda/         # Lambda function code
└── package.json        # Dependencies and scripts
```

## 🔐 Security Notes

- **API Keys:** Never commit `.env` file to version control
- **PHI Data:** All healthcare data must be encrypted (HIPAA requirement)
- **Access Control:** Implement proper authentication for production
- **Audit Logging:** Enable comprehensive logging for compliance

## 🧪 Development

### Running Tests
```bash
npm test
```

### Type Checking
```bash
npm run type-check
```

### Linting
```bash
npm run lint
```

## 📊 Usage Examples

### Analyzing a Conversation
1. Navigate to **Live Screen**
2. Select role type (Clinical or Scheduler)
3. Click **Start Recording**
4. Have your conversation
5. View real-time nudges and feedback
6. Navigate to **Review Screen** for full analysis

### Training Mode
1. Navigate to **Training Screen**
2. Set patient context (optional)
3. Start conversation with AI patient
4. Practice empathy and communication skills
5. Review your responses

## 🤝 Contributing

This is a healthcare application. Please ensure:
- All changes maintain HIPAA compliance
- PHI handling follows security best practices
- Tests are updated for new features
- Documentation is kept current

## 📄 License

[Your License Here]

## 🙏 Acknowledgments

- CARE Framework: Based on clinical empathy research
- INSIGHT-9 Framework: Healthcare bias detection methodology
- AWS HIPAA Compliance: Infrastructure patterns

## 📞 Support

For issues or questions:
- Open an issue on GitHub
- Contact: [Your Contact Info]

---

**⚠️ Important:** This application processes Protected Health Information (PHI). Ensure proper HIPAA compliance before production deployment.

