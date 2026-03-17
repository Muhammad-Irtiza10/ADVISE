```mermaid
sequenceDiagram
    actor Student
    participant TranscriptPage as Frontend
    participant DjangoAPI as Backend
    participant Database

    Student->>TranscriptPage: Navigates to the Transcript page

    activate TranscriptPage
    par
        TranscriptPage->>DjangoAPI: GET /api/transcript/
        activate DjangoAPI
        DjangoAPI->>Database: Query for user's completed/in-progress courses
        Database-->>DjangoAPI: Return course data
        DjangoAPI-->>TranscriptPage: Respond with course list
        deactivate DjangoAPI
    and
        TranscriptPage->>DjangoAPI: GET /api/flowchart/
        activate DjangoAPI
        DjangoAPI->>Database: Query for user's program and all related courses
        DjangoAPI->>Database: Query for user's taken courses
        DjangoAPI->>DjangoAPI: Determine which courses are "Pending"
        DjangoAPI-->>TranscriptPage: Respond with full flowchart data
        deactivate DjangoAPI
    end
    
    TranscriptPage->>TranscriptPage: Consolidate data and render Completed, In-Progress, and Pending sections
    TranscriptPage-->>Student: Display full transcript view
    deactivate TranscriptPage
```