```mermaid
sequenceDiagram
    actor Student
    participant SeatAvailPage as Frontend
    participant ScheduleResultsPage as Frontend
    participant DjangoAPI as Backend
    participant SchedulingAlgorithm

    Student->>SeatAvailPage: Selects desired courses from a list
    Student->>SeatAvailPage: Clicks "Generate Schedules"

    activate SeatAvailPage
    SeatAvailPage->>DjangoAPI: POST /api/schedule/generate with list of course codes
    deactivate SeatAvailPage

    activate DjangoAPI
    DjangoAPI->>SchedulingAlgorithm: Invoke generate(course_list)
    
    activate SchedulingAlgorithm
    SchedulingAlgorithm->>SchedulingAlgorithm: Perform combinatorial calculations to find valid, conflict-free schedules
    SchedulingAlgorithm-->>DjangoAPI: Return list of possible schedule objects
    deactivate SchedulingAlgorithm
    
    DjangoAPI-->>ScheduleResultsPage: Respond 200 OK with generated schedules
    deactivate DjangoAPI

    activate ScheduleResultsPage
    ScheduleResultsPage->>ScheduleResultsPage: Render schedules in a table/grid view
    ScheduleResultsPage-->>Student: Display potential schedules
    deactivate ScheduleResultsPage
```