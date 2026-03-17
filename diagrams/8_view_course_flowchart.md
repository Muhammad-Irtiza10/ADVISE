```mermaid
sequenceDiagram
    actor Student
    participant FlowchartPage as Frontend
    participant DjangoAPI as Backend
    participant Database

    Student->>FlowchartPage: Navigates to the Course Flowchart page

    activate FlowchartPage
    FlowchartPage->>DjangoAPI: GET /api/flowchart/
    deactivate FlowchartPage

    activate DjangoAPI
    DjangoAPI->>Database: Get student's program and all its courses
    DjangoAPI->>Database: Get all courses the student has taken/is taking
    DjangoAPI->>DjangoAPI: Compare lists to determine course status (Taken, In-Progress, Pending)
    DjangoAPI-->>FlowchartPage: Respond 200 OK with structured flowchart data
    deactivate DjangoAPI

    activate FlowchartPage
    FlowchartPage->>FlowchartPage: Render flowchart, color-coding courses by status
    FlowchartPage-->>Student: Display interactive course flowchart
    deactivate FlowchartPage
```