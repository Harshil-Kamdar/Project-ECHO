#!/usr/bin/env python3
"""
ECHO - AWS CDK Infrastructure
Production deployment stack for healthcare conversation analysis
"""

from aws_cdk import (
    Stack,
    aws_s3 as s3,
    aws_s3_notifications as s3n,
    aws_dynamodb as dynamodb,
    aws_lambda as lambda_,
    aws_apigateway as apigateway,
    aws_apigatewayv2 as apigatewayv2,
    aws_apigatewayv2_integrations as apigatewayv2_integrations,
    aws_kms as kms,
    aws_iam as iam,
    aws_logs as logs,
    Duration,
    RemovalPolicy,
    CfnOutput,
)
from constructs import Construct


class EchoStack(Stack):
    """Main ECHO infrastructure stack"""

    def __init__(self, scope: Construct, construct_id: str, **kwargs) -> None:
        super().__init__(scope, construct_id, **kwargs)

        # ============================================
        # Security & Compliance (HIPAA)
        # ============================================
        
        # KMS Key for encryption at rest
        # NOTE: For HIPAA compliance, all PHI must be encrypted
        # This key should be used for S3, DynamoDB, and Lambda environment variables
        encryption_key = kms.Key(
            self,
            "EchoEncryptionKey",
            description="KMS key for ECHO PHI encryption (HIPAA compliant)",
            enable_key_rotation=True,
            removal_policy=RemovalPolicy.RETAIN,  # Never delete encryption keys
        )

        # Add alias for easier reference
        kms.Alias(
            self,
            "EchoEncryptionKeyAlias",
            alias_name="alias/echo-phi-encryption",
            target_key=encryption_key,
        )

        # ============================================
        # Storage Layer
        # ============================================

        # S3 Bucket for raw audio files
        # NOTE: Enable versioning and lifecycle policies for HIPAA compliance
        raw_audio_bucket = s3.Bucket(
            self,
            "EchoRawAudioBucket",
            bucket_name=f"echo-raw-audio-{self.account}",
            encryption=s3.BucketEncryption.KMS,
            encryption_key=encryption_key,
            versioned=True,  # Required for audit trails
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            removal_policy=RemovalPolicy.RETAIN,  # Retain for compliance
            lifecycle_rules=[
                s3.LifecycleRule(
                    id="ArchiveOldAudio",
                    enabled=True,
                    expiration=Duration.days(2555),  # ~7 years (HIPAA retention)
                    transitions=[
                        s3.Transition(
                            storage_class=s3.StorageClass.GLACIER,
                            transition_after=Duration.days(90),
                        ),
                        s3.Transition(
                            storage_class=s3.StorageClass.DEEP_ARCHIVE,
                            transition_after=Duration.days(365),
                        ),
                    ],
                )
            ],
        )

        # S3 Bucket for transcripts
        transcripts_bucket = s3.Bucket(
            self,
            "EchoTranscriptsBucket",
            bucket_name=f"echo-transcripts-{self.account}",
            encryption=s3.BucketEncryption.KMS,
            encryption_key=encryption_key,
            versioned=True,
            block_public_access=s3.BlockPublicAccess.BLOCK_ALL,
            removal_policy=RemovalPolicy.RETAIN,
        )

        # DynamoDB Table for call analysis results
        # NOTE: Enable point-in-time recovery for HIPAA compliance
        analysis_table = dynamodb.Table(
            self,
            "CallAnalysisTable",
            table_name="EchoCallAnalysis",
            partition_key=dynamodb.Attribute(
                name="call_id", type=dynamodb.AttributeType.STRING
            ),
            sort_key=dynamodb.Attribute(
                name="timestamp", type=dynamodb.AttributeType.NUMBER
            ),
            billing_mode=dynamodb.BillingMode.PAY_PER_REQUEST,
            encryption=dynamodb.TableEncryption.CUSTOMER_MANAGED,
            encryption_key=encryption_key,
            point_in_time_recovery=True,  # Required for HIPAA
            removal_policy=RemovalPolicy.RETAIN,
            stream=dynamodb.StreamViewType.NEW_AND_OLD_IMAGES,  # For real-time processing
        )

        # Add GSI for querying by role_type
        analysis_table.add_global_secondary_index(
            index_name="RoleTypeIndex",
            partition_key=dynamodb.Attribute(
                name="role_type", type=dynamodb.AttributeType.STRING
            ),
            sort_key=dynamodb.Attribute(
                name="timestamp", type=dynamodb.AttributeType.NUMBER
            ),
        )

        # ============================================
        # Compute Layer (Lambda Functions)
        # ============================================

        # IAM Role for Lambda functions
        lambda_role = iam.Role(
            self,
            "EchoLambdaRole",
            assumed_by=iam.ServicePrincipal("lambda.amazonaws.com"),
            managed_policies=[
                iam.ManagedPolicy.from_aws_managed_policy_name(
                    "service-role/AWSLambdaBasicExecutionRole"
                )
            ],
        )

        # Grant permissions
        raw_audio_bucket.grant_read_write(lambda_role)
        transcripts_bucket.grant_read_write(lambda_role)
        analysis_table.grant_read_write_data(lambda_role)
        encryption_key.grant_encrypt_decrypt(lambda_role)

        # Grant Bedrock access
        lambda_role.add_to_policy(
            iam.PolicyStatement(
                effect=iam.Effect.ALLOW,
                actions=[
                    "bedrock:InvokeModel",
                    "bedrock:InvokeModelWithResponseStream",
                ],
                resources=["*"],  # In production, specify model ARNs
            )
        )

        # Grant Transcribe Medical access
        lambda_role.add_to_policy(
            iam.PolicyStatement(
                effect=iam.Effect.ALLOW,
                actions=[
                    "transcribe:StartMedicalStreamTranscription",
                    "transcribe:StartMedicalTranscriptionJob",
                    "transcribe:GetMedicalTranscriptionJob",
                ],
                resources=["*"],
            )
        )

        # Grant Comprehend Medical access (for PHI de-identification)
        lambda_role.add_to_policy(
            iam.PolicyStatement(
                effect=iam.Effect.ALLOW,
                actions=[
                    "comprehendmedical:DetectPHI",
                    "comprehendmedical:DetectEntities",
                ],
                resources=["*"],
            )
        )

        # Ingest Handler Lambda (batch processing)
        ingest_handler = lambda_.Function(
            self,
            "IngestHandler",
            function_name="echo-ingest-handler",
            runtime=lambda_.Runtime.PYTHON_3_12,
            handler="index.handler",
            code=lambda_.Code.from_asset("lambda/ingest_handler"),
            role=lambda_role,
            timeout=Duration.minutes(15),
            memory_size=512,
            environment={
                "TRANSCRIPTS_BUCKET": transcripts_bucket.bucket_name,
                "ANALYSIS_TABLE": analysis_table.table_name,
                "ENCRYPTION_KEY_ID": encryption_key.key_id,
            },
            log_retention=logs.RetentionDays.ONE_YEAR,  # HIPAA audit requirement
        )

        # Real-time Processor Lambda (WebSocket handler)
        realtime_processor = lambda_.Function(
            self,
            "RealtimeProcessor",
            function_name="echo-realtime-processor",
            runtime=lambda_.Runtime.PYTHON_3_12,
            handler="index.handler",
            code=lambda_.Code.from_asset("lambda/realtime_processor"),
            role=lambda_role,
            timeout=Duration.minutes(5),
            memory_size=1024,  # More memory for real-time processing
            environment={
                "ANALYSIS_TABLE": analysis_table.table_name,
                "ENCRYPTION_KEY_ID": encryption_key.key_id,
            },
            log_retention=logs.RetentionDays.ONE_YEAR,
        )

        # Trigger: S3 upload -> Ingest Handler
        raw_audio_bucket.add_event_notification(
            s3.EventType.OBJECT_CREATED,
            s3n.LambdaDestination(ingest_handler),
        )

        # ============================================
        # API Layer
        # ============================================

        # REST API for batch operations
        api = apigateway.RestApi(
            self,
            "EchoApi",
            rest_api_name="ECHO API",
            description="ECHO Healthcare Conversation Analysis API",
            default_cors_preflight_options=apigateway.CorsOptions(
                allow_origins=["*"],  # Restrict in production
                allow_methods=["GET", "POST", "OPTIONS"],
                allow_headers=["Content-Type", "Authorization"],
            ),
        )

        # API Gateway authorizer (for HIPAA compliance)
        # NOTE: In production, use Cognito or API Keys with rate limiting
        # For now, we'll use API keys or IAM auth
        authorizer = None  # Configure based on your auth requirements

        # API Endpoints
        analyze_empathy_resource = api.root.add_resource("analyze-empathy")
        analyze_empathy_resource.add_method(
            "POST",
            apigateway.LambdaIntegration(realtime_processor),
        )

        detect_bias_resource = api.root.add_resource("detect-bias")
        detect_bias_resource.add_method(
            "POST",
            apigateway.LambdaIntegration(realtime_processor),
        )

        generate_nudge_resource = api.root.add_resource("generate-nudge")
        generate_nudge_resource.add_method(
            "POST",
            apigateway.LambdaIntegration(realtime_processor),
        )

        simulate_patient_resource = api.root.add_resource("simulate-patient")
        simulate_patient_resource.add_method(
            "POST",
            apigateway.LambdaIntegration(realtime_processor),
        )

        # File ingestion endpoint (vendor-agnostic)
        ingest_resource = api.root.add_resource("ingest")
        ingest_resource.add_method(
            "POST",
            apigateway.LambdaIntegration(ingest_handler),
        )

        # WebSocket API for real-time transcription
        websocket_api = apigatewayv2.WebSocketApi(
            self,
            "EchoWebSocketApi",
            api_name="ECHO WebSocket API",
            connect_route_options=apigatewayv2.WebSocketRouteOptions(
                integration=apigatewayv2_integrations.WebSocketLambdaIntegration(
                    "ConnectIntegration", realtime_processor
                )
            ),
            disconnect_route_options=apigatewayv2.WebSocketRouteOptions(
                integration=apigatewayv2_integrations.WebSocketLambdaIntegration(
                    "DisconnectIntegration", realtime_processor
                )
            ),
        )

        # WebSocket stage
        websocket_stage = apigatewayv2.WebSocketStage(
            self,
            "EchoWebSocketStage",
            web_socket_api=websocket_api,
            stage_name="prod",
            auto_deploy=True,
        )

        # Grant WebSocket API invoke permissions
        websocket_api.grant_manage_connections(realtime_processor)

        # ============================================
        # Outputs
        # ============================================

        CfnOutput(
            self,
            "ApiEndpoint",
            value=api.url,
            description="REST API endpoint for ECHO",
        )

        CfnOutput(
            self,
            "WebSocketEndpoint",
            value=websocket_stage.url,
            description="WebSocket endpoint for real-time transcription",
        )

        CfnOutput(
            self,
            "RawAudioBucket",
            value=raw_audio_bucket.bucket_name,
            description="S3 bucket for raw audio files",
        )

        CfnOutput(
            self,
            "TranscriptsBucket",
            value=transcripts_bucket.bucket_name,
            description="S3 bucket for transcripts",
        )

        CfnOutput(
            self,
            "AnalysisTable",
            value=analysis_table.table_name,
            description="DynamoDB table for call analysis",
        )

        CfnOutput(
            self,
            "EncryptionKeyId",
            value=encryption_key.key_id,
            description="KMS key ID for PHI encryption",
        )


# ============================================
# HIPAA Compliance Notes
# ============================================
"""
CRITICAL HIPAA COMPLIANCE REQUIREMENTS:

1. **Business Associate Agreement (BAA)**:
   - Must sign BAA with AWS before processing PHI
   - Enable AWS Config for compliance monitoring
   - Use AWS Health to track HIPAA eligibility

2. **Encryption**:
   - All PHI encrypted at rest (KMS keys)
   - All PHI encrypted in transit (TLS 1.2+)
   - Encryption keys never logged or exposed

3. **Access Controls**:
   - Implement least-privilege IAM policies
   - Enable MFA for all admin access
   - Use AWS CloudTrail for audit logging
   - Implement VPC endpoints to avoid internet exposure

4. **Data Retention**:
   - Minimum 6 years retention (HIPAA requirement)
   - Implement lifecycle policies (see S3 bucket config)
   - Secure deletion procedures

5. **Monitoring & Logging**:
   - CloudWatch Logs retention: 1 year minimum
   - CloudTrail enabled for all API calls
   - AWS Config for compliance monitoring
   - Set up alerts for unauthorized access

6. **Network Security**:
   - Use VPC with private subnets for Lambda
   - Implement VPC endpoints for AWS services
   - Use Security Groups and NACLs
   - Consider AWS PrivateLink for API Gateway

7. **Backup & Recovery**:
   - Enable DynamoDB point-in-time recovery
   - Regular S3 backups to separate region
   - Test disaster recovery procedures

8. **De-identification**:
   - Use Amazon Comprehend Medical for PHI detection
   - Implement de-identification before analysis
   - Store de-identified data separately

9. **Incident Response**:
   - Document breach notification procedures
   - Set up CloudWatch alarms for anomalies
   - Maintain incident response playbook

10. **Training & Documentation**:
    - Document all PHI handling procedures
    - Train staff on HIPAA requirements
    - Regular compliance audits
"""

