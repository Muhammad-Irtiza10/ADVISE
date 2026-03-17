```mermaid
sequenceDiagram
    actor Manager
    participant ReportsDashboard as Frontend
    participant DjangoAPI as Backend
    participant Database

    Manager->>ReportsDashboard: Navigates to the Reports page

    activate ReportsDashboard
    ReportsDashboard->>DjangoAPI: GET /api/reports/appointments
    deactivate ReportsDashboard

    activate DjangoAPI
    DjangoAPI->>Database: Query and aggregate appointment data
    Database-->>DjangoAPI: Return aggregated data
    DjangoAPI-->>ReportsDashboard: Respond 200 OK with report data
    deactivate DjangoAPI

    activate ReportsDashboard
    ReportsDashboard->>ReportsDashboard: Render charts and tables with the data
    ReportsDashboard-->>Manager: Display reports dashboard
    deactivate ReportsDashboard
```