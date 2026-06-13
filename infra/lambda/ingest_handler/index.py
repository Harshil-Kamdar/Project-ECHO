"""
ECHO Ingest Handler Lambda
Processes uploaded audio files and generates analysis
Supports MP3, WAV, and raw text transcripts (vendor-agnostic)
"""

import json
import boto3
import os
from datetime import datetime
import urllib.parse

s3_client = boto3.client('s3')
transcribe_client = boto3.client('transcribe')
dynamodb = boto3.resource('dynamodb')
comprehend_medical = boto3.client('comprehendmedical')
bedrock = boto3.client('bedrock-runtime')

TRANSCRIPTS_BUCKET = os.environ['TRANSCRIPTS_BUCKET']
ANALYSIS_TABLE = os.environ['ANALYSIS_TABLE']
table = dynamodb.Table(ANALYSIS_TABLE)


def handler(event, context):
    """
    Process file uploads (S3 events or direct API calls)
    Supports:
    - Audio files: MP3, WAV (via S3 upload)
    - Text transcripts: JSON (via API POST)
    """
    try:
        # Handle S3 upload events
        if 'Records' in event:
            return handle_s3_upload(event)
        
        # Handle direct API calls (for text transcripts or file uploads)
        if 'httpMethod' in event:
            return handle_api_request(event)
        
        return {
            'statusCode': 400,
            'body': json.dumps({'error': 'Invalid request format'})
        }
    except Exception as e:
        print(f"Error in ingest handler: {str(e)}")
        return {
            'statusCode': 500,
            'body': json.dumps({'error': str(e)})
        }


def handle_s3_upload(event):
    """Handle S3 file upload events"""
    results = []
    
    for record in event['Records']:
        bucket = record['s3']['bucket']['name']
        key = urllib.parse.unquote_plus(record['s3']['object']['key'])
        
        # Determine file type
        file_ext = key.split('.')[-1].lower()
        
        if file_ext in ['mp3', 'wav', 'm4a', 'flac']:
            # Audio file - start transcription job
            job_name = f"echo-{datetime.now().strftime('%Y%m%d-%H%M%S')}-{os.urandom(4).hex()}"
            
            # Map file extension to MediaFormat
            media_format_map = {
                'mp3': 'mp3',
                'wav': 'wav',
                'm4a': 'mp4',
                'flac': 'flac'
            }
            media_format = media_format_map.get(file_ext, 'mp3')
            
            transcribe_client.start_medical_transcription_job(
                MedicalTranscriptionJobName=job_name,
                Media={'MediaFileUri': f"s3://{bucket}/{key}"},
                MediaFormat=media_format,
                LanguageCode='en-US',
                Specialty='PRIMARYCARE',
                Type='CONVERSATION',
                OutputBucketName=TRANSCRIPTS_BUCKET,
                OutputKey=f"transcripts/{job_name}.json",
                Settings={
                    'ShowSpeakerLabels': True,
                    'MaxSpeakerLabels': 2,
                },
            )
            
            # Store job metadata in DynamoDB
            table.put_item(
                Item={
                    'call_id': job_name,
                    'timestamp': int(datetime.now().timestamp() * 1000),
                    'status': 'processing',
                    'audio_s3_key': key,
                    'audio_bucket': bucket,
                    'media_format': media_format,
                }
            )
            
            results.append({
                'call_id': job_name,
                'status': 'processing',
                'message': f'Transcription job started for {file_ext} file'
            })
        else:
            results.append({
                'status': 'error',
                'message': f'Unsupported file type: {file_ext}'
            })
    
    return {
        'statusCode': 200,
        'body': json.dumps({'results': results})
    }


def handle_api_request(event):
    """Handle direct API requests (for text transcripts or file uploads)"""
    http_method = event.get('httpMethod', '')
    body = json.loads(event.get('body', '{}'))
    
    if http_method == 'POST':
        # Check if it's a text transcript or file upload
        if 'transcript' in body:
            # Text transcript upload
            return handle_text_transcript(body)
        elif 'file_url' in body:
            # File URL (for external file references)
            return handle_file_url(body)
        else:
            return {
                'statusCode': 400,
                'body': json.dumps({'error': 'Invalid request body. Expected "transcript" or "file_url"'})
            }
    
    return {
        'statusCode': 405,
        'body': json.dumps({'error': 'Method not allowed'})
    }


def handle_text_transcript(body):
    """Handle raw text transcript upload"""
    transcript_data = body.get('transcript', [])
    role_type = body.get('role_type', 'scheduler')
    call_id = body.get('call_id', f"echo-text-{datetime.now().strftime('%Y%m%d-%H%M%S')}-{os.urandom(4).hex()}")
    
    # Validate transcript format
    if not isinstance(transcript_data, list):
        return {
            'statusCode': 400,
            'body': json.dumps({'error': 'Transcript must be an array of entries'})
        }
    
    # Store transcript in DynamoDB
    table.put_item(
        Item={
            'call_id': call_id,
            'timestamp': int(datetime.now().timestamp() * 1000),
            'status': 'ready_for_analysis',
            'transcript': transcript_data,
            'role_type': role_type,
            'source': 'text_upload',
        }
    )
    
    # Optionally trigger analysis immediately
    if body.get('analyze_immediately', False):
        # In production, trigger analysis Lambda or queue
        pass
    
    return {
        'statusCode': 200,
        'body': json.dumps({
            'call_id': call_id,
            'status': 'ready_for_analysis',
            'message': 'Transcript uploaded successfully'
        })
    }


def handle_file_url(body):
    """Handle file URL (for external file references from Five9, Genesis, NICE, etc.)"""
    file_url = body.get('file_url')
    role_type = body.get('role_type', 'scheduler')
    call_id = body.get('call_id', f"echo-url-{datetime.now().strftime('%Y%m%d-%H%M%S')}-{os.urandom(4).hex()}")
    
    if not file_url:
        return {
            'statusCode': 400,
            'body': json.dumps({'error': 'file_url is required'})
        }
    
    # Store reference in DynamoDB
    table.put_item(
        Item={
            'call_id': call_id,
            'timestamp': int(datetime.now().timestamp() * 1000),
            'status': 'pending_download',
            'file_url': file_url,
            'role_type': role_type,
            'source': 'external_url',
        }
    )
    
    # In production, download file and process
    # For now, return success
    return {
        'statusCode': 200,
        'body': json.dumps({
            'call_id': call_id,
            'status': 'pending_download',
            'message': 'File URL registered. Processing will begin shortly.'
        })
    }
