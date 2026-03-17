```mermaid
sequenceDiagram
    actor Student
    participant ScheduleResultsPage as Frontend
    participant DjangoAPI as Backend
    participant Database

    Student->>ScheduleResultsPage: Clicks "Save Schedule" for a specific generated schedule

    activate ScheduleResultsPage
    ScheduleResultsPage->>DjangoAPI: POST /api/schedule/save with schedule data
    deactivate ScheduleResultsPage

    activate DjangoAPI
    DjangoAPI->>Database: Create SavedSchedule record for the user
    loop for each course in schedule
        DjangoAPI->>Database: Create associated CourseSchedule record
    end
    Database-->>DjangoAPI: Confirm creation
    DjangoAPI-->>ScheduleResultsPage: Respond 201 Created
    deactivate DjangoAPI

    activate ScheduleResultsPage
    ScheduleResultsPage-->>Student: Display "Schedule Saved!" confirmation
    deactivate ScheduleResultsPage
```