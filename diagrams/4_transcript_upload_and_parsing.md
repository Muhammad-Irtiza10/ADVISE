```mermaid
sequenceDiagram
    actor Student
    participant TranscriptPage as Frontend
    participant DjangoAPI as Backend
    participant Celery as Async Task Queue
    participant TranscriptParser
    participant Database

    Student->>TranscriptPage: Selects transcript PDF file
    Student->>TranscriptPage: Clicks "Upload"

    activate TranscriptPage
    TranscriptPage->>DjangoAPI: POST /api/transcript/upload with PDF file
    deactivate TranscriptPage

    activate DjangoAPI
    DjangoAPI->>Database: Create initial Transcript record with "PENDING" status
    Database-->>DjangoAPI: Return new Transcript record ID
    
    DjangoAPI->>Celery: Enqueue parse_transcript_task(transcript_id)
    DjangoAPI-->>TranscriptPage: Respond 202 Accepted
    deactivate DjangoAPI

    activate TranscriptPage
    TranscriptPage-->>Student: Display "Upload successful, processing..."
    deactivate TranscriptPage

    activate Celery
    Celery->>TranscriptParser: Execute parse_transcript_task
    
    activate TranscriptParser
    TranscriptParser->>Database: Fetch Transcript record and file
    TranscriptParser->>TranscriptParser: Parse PDF to extract courses, grades, credits
    
    loop for each extracted course
        TranscriptParser->>Database: Create Course record linked to Transcript
    end
    
    TranscriptParser->>Database: Update Transcript record status to "COMPLETED"
    Database-->>TranscriptParser: Confirm update
    deactivate TranscriptParser
    deactivate Celery
```