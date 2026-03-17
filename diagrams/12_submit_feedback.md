```mermaid
sequenceDiagram
    actor User
    participant FeedbackForm as Frontend
    participant DjangoAPI as Backend
    participant Database

    User->>FeedbackForm: Fills out the feedback form
    User->>FeedbackForm: Clicks "Submit"

    activate FeedbackForm
    FeedbackForm->>DjangoAPI: POST /api/feedback/ with feedback content
    deactivate FeedbackForm

    activate DjangoAPI
    DjangoAPI->>Database: Create Feedback record
    Database-->>DjangoAPI: Confirm creation
    DjangoAPI-->>FeedbackForm: Respond 201 Created
    deactivate DjangoAPI

    activate FeedbackForm
    FeedbackForm-->>User: Display "Thank you for your feedback!"
    deactivate FeedbackForm
```