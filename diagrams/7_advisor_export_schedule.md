```mermaid
sequenceDiagram
    actor Advisor
    participant ScheduleResultsPage as Frontend
    participant DjangoAPI as Backend

    Advisor->>ScheduleResultsPage: Clicks "Export as PDF" or "Export as CSV"

    activate ScheduleResultsPage
    ScheduleResultsPage->>ScheduleResultsPage: Read student info (ID, Name) from localStorage
    ScheduleResultsPage->>ScheduleResultsPage: Generate file content using jspdf/autotable or CSV logic
    ScheduleResultsPage->>Advisor: Trigger browser file download
    deactivate ScheduleResultsPage
```