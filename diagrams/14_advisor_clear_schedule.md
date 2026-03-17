```mermaid
sequenceDiagram
    actor Advisor
    participant ScheduleResultsPage as Frontend
    
    Advisor->>ScheduleResultsPage: Clicks "Clear" button on My Schedules tab
    
    activate ScheduleResultsPage
    ScheduleResultsPage->>Advisor: Show confirmation dialog "Are you sure?"
    Advisor->>ScheduleResultsPage: Clicks "Confirm"
    
    ScheduleResultsPage->>ScheduleResultsPage: Remove schedule data from sessionStorage
    ScheduleResultsPage->>ScheduleResultsPage: Re-render the component to show it's empty
    ScheduleResultsPage-->>Advisor: UI updates to an empty state
    deactivate ScheduleResultsPage
```