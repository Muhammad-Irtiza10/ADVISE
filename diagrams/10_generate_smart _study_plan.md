```mermaid
sequenceDiagram
    actor Student
    participant StudyPlanPage as Frontend
    participant DjangoAPI as Backend
    participant StudyPlanAlgorithm

    Student->>StudyPlanPage: Clicks "Generate Smart Study Plan"

    activate StudyPlanPage
    StudyPlanPage->>DjangoAPI: POST /api/study-plan/generate
    deactivate StudyPlanPage

    activate DjangoAPI
    DjangoAPI->>StudyPlanAlgorithm: Invoke generate_plan(student_id)
    activate StudyPlanAlgorithm
    StudyPlanAlgorithm->>StudyPlanAlgorithm: Analyze pending courses, prerequisites, and constraints
    StudyPlanAlgorithm-->>DjangoAPI: Return a structured, semester-by-semester plan
    deactivate StudyPlanAlgorithm
    
    DjangoAPI-->>StudyPlanPage: Respond 200 OK with the generated plan
    deactivate DjangoAPI

    activate StudyPlanPage
    StudyPlanPage->>StudyPlanPage: Render the study plan
    StudyPlanPage-->>Student: Display the generated Smart Study Plan
    deactivate StudyPlanPage
```