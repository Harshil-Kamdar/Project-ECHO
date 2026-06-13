"""
ECHO Real-time Processor Lambda
Handles WebSocket connections and real-time analysis
"""

import json
import boto3
import os
from datetime import datetime

dynamodb = boto3.resource('dynamodb')
bedrock = boto3.client('bedrock-runtime')
apigateway = boto3.client('apigatewaymanagementapi')

ANALYSIS_TABLE = os.environ['ANALYSIS_TABLE']
table = dynamodb.Table(ANALYSIS_TABLE)


def handler(event, context):
    """
    Handle WebSocket events (connect, disconnect, message)
    """
    route = event.get('requestContext', {}).get('routeKey')
    connection_id = event.get('requestContext', {}).get('connectionId')
    
    if route == '$connect':
        return handle_connect(connection_id, event)
    elif route == '$disconnect':
        return handle_disconnect(connection_id, event)
    elif route == 'analyze-empathy':
        return handle_analyze_empathy(connection_id, event)
    elif route == 'detect-bias':
        return handle_detect_bias(connection_id, event)
    elif route == 'generate-nudge':
        return handle_generate_nudge(connection_id, event)
    elif route == 'simulate-patient':
        return handle_simulate_patient(connection_id, event)
    else:
        return {'statusCode': 404}


def handle_connect(connection_id, event):
    """Store WebSocket connection"""
    # Store connection in DynamoDB or cache
    return {'statusCode': 200}


def handle_disconnect(connection_id, event):
    """Clean up connection"""
    return {'statusCode': 200}


def handle_analyze_empathy(connection_id, event):
    """Analyze empathy using Bedrock"""
    body = json.loads(event.get('body', '{}'))
    transcript = body.get('transcript', [])
    role_type = body.get('role_type', 'clinical')
    
    # Call Bedrock model
    prompt = build_empathy_prompt(transcript, role_type)
    
    response = bedrock.invoke_model(
        modelId='anthropic.claude-3-opus-20240229-v1:0',
        body=json.dumps({
            'anthropic_version': 'bedrock-2023-05-31',
            'max_tokens': 2048,
            'messages': [
                {
                    'role': 'user',
                    'content': prompt
                }
            ]
        })
    )
    
    result = json.loads(response['body'].read())
    analysis = json.loads(result['content'][0]['text'])
    
    # Send back to client via WebSocket
    send_to_client(connection_id, {
        'type': 'empathy_analysis',
        'data': analysis
    })
    
    return {'statusCode': 200}


def handle_detect_bias(connection_id, event):
    """Detect bias using Bedrock"""
    body = json.loads(event.get('body', '{}'))
    transcript = body.get('transcript', [])
    
    prompt = build_bias_prompt(transcript)
    
    response = bedrock.invoke_model(
        modelId='anthropic.claude-3-opus-20240229-v1:0',
        body=json.dumps({
            'anthropic_version': 'bedrock-2023-05-31',
            'max_tokens': 2048,
            'messages': [
                {
                    'role': 'user',
                    'content': prompt
                }
            ]
        })
    )
    
    result = json.loads(response['body'].read())
    scorecard = json.loads(result['content'][0]['text'])
    
    send_to_client(connection_id, {
        'type': 'bias_scorecard',
        'data': scorecard
    })
    
    return {'statusCode': 200}


def handle_generate_nudge(connection_id, event):
    """Generate live coaching nudge"""
    body = json.loads(event.get('body', '{}'))
    partial_text = body.get('partial_text', [])
    
    if len(partial_text) < 3:
        return {'statusCode': 200, 'body': json.dumps({'text': None})}
    
    prompt = build_nudge_prompt(partial_text)
    
    response = bedrock.invoke_model(
        modelId='anthropic.claude-3-sonnet-20240229-v1:0',  # Faster model for real-time
        body=json.dumps({
            'anthropic_version': 'bedrock-2023-05-31',
            'max_tokens': 50,
            'messages': [
                {
                    'role': 'user',
                    'content': prompt
                }
            ]
        })
    )
    
    result = json.loads(response['body'].read())
    nudge = json.loads(result['content'][0]['text'])
    
    send_to_client(connection_id, {
        'type': 'live_nudge',
        'data': nudge
    })
    
    return {'statusCode': 200}


def handle_simulate_patient(connection_id, event):
    """Simulate patient response for training"""
    body = json.loads(event.get('body', '{}'))
    provider_message = body.get('provider_message', '')
    patient_context = body.get('patient_context', '')
    
    prompt = build_simulation_prompt(provider_message, patient_context)
    
    response = bedrock.invoke_model(
        modelId='anthropic.claude-3-opus-20240229-v1:0',
        body=json.dumps({
            'anthropic_version': 'bedrock-2023-05-31',
            'max_tokens': 150,
            'messages': [
                {
                    'role': 'user',
                    'content': prompt
                }
            ]
        })
    )
    
    result = json.loads(response['body'].read())
    response_text = result['content'][0]['text']
    
    send_to_client(connection_id, {
        'type': 'patient_response',
        'data': {'response': response_text}
    })
    
    return {'statusCode': 200}


def send_to_client(connection_id, message):
    """Send message to WebSocket client"""
    try:
        apigateway.post_to_connection(
            ConnectionId=connection_id,
            Data=json.dumps(message)
        )
    except Exception as e:
        print(f"Error sending to client: {str(e)}")


def build_empathy_prompt(transcript, role_type):
    """Build empathy analysis prompt (same as LocalLLMService)"""
    # Implementation matches LocalLLMService.buildEmpathyPrompt
    pass


def build_bias_prompt(transcript):
    """Build bias detection prompt (same as LocalLLMService)"""
    # Implementation matches LocalLLMService.buildBiasPrompt
    pass


def build_nudge_prompt(partial_text):
    """Build nudge generation prompt (same as LocalLLMService)"""
    # Implementation matches LocalLLMService.buildNudgePrompt
    pass


def build_simulation_prompt(provider_message, patient_context):
    """Build patient simulation prompt (same as LocalLLMService)"""
    # Implementation matches LocalLLMService.buildSimulationPrompt
    pass

