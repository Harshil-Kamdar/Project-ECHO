# ECHO AWS Infrastructure

This directory contains the AWS CDK infrastructure code for deploying ECHO to production.

## Prerequisites

1. **AWS Account with HIPAA BAA**
   - Sign Business Associate Agreement (BAA) with AWS
   - Enable HIPAA-eligible services in your account

2. **AWS CLI & CDK CLI**
   ```bash
   npm install -g aws-cdk
   pip install -r requirements.txt
   ```

3. **AWS Credentials**
   ```bash
   aws configure
   ```

## Deployment

### Initial Setup

```bash
cd infra
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
pip install -r requirements.txt
cdk bootstrap
```

### Deploy Stack

```bash
cdk deploy
```

### Destroy Stack

```bash
cdk destroy
```

## HIPAA Compliance Checklist

Before deploying to production:

- [ ] Signed AWS BAA
- [ ] Enabled AWS Config for compliance monitoring
- [ ] Set up CloudTrail for audit logging
- [ ] Configured VPC with private subnets
- [ ] Implemented MFA for admin access
- [ ] Set up CloudWatch alarms for security events
- [ ] Documented incident response procedures
- [ ] Tested backup and recovery procedures
- [ ] Reviewed IAM policies for least privilege
- [ ] Enabled encryption for all PHI storage

## Architecture

- **S3**: Raw audio files and transcripts (encrypted with KMS)
- **DynamoDB**: Call analysis results (encrypted, point-in-time recovery)
- **Lambda**: Batch processing and real-time analysis
- **API Gateway**: REST API and WebSocket API
- **Transcribe Medical**: Speech-to-text for healthcare conversations
- **Bedrock**: LLM inference for empathy and bias analysis
- **Comprehend Medical**: PHI detection and de-identification
- **KMS**: Encryption keys for HIPAA compliance

## Environment Variables

Set these in your CDK context or as environment variables:

- `AWS_REGION`: AWS region for deployment
- `ACCOUNT_ID`: AWS account ID

## Cost Estimation

Approximate monthly costs (varies by usage):
- S3 Storage: ~$0.023/GB
- DynamoDB: Pay-per-request pricing
- Lambda: $0.20 per 1M requests
- Transcribe Medical: $0.00025 per second
- Bedrock: Varies by model
- API Gateway: $3.50 per million requests

## Monitoring

- CloudWatch Logs: All Lambda functions
- CloudTrail: API audit logs
- AWS Config: Compliance monitoring
- CloudWatch Alarms: Security and performance

