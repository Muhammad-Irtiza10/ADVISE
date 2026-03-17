```mermaid
sequenceDiagram
    actor Advisor
    participant AdvisorDashboard as Frontend
    
    Advisor->>AdvisorDashboard: Searches for a student by name or ID
    Advisor->>AdvisorDashboard: Selects a student from the results

    activate AdvisorDashboard
    AdvisorDashboard->>AdvisorDashboard: Store selected student's ID and name in localStorage
    note right of AdvisorDashboard: Sets the context for future actions like generating schedules or viewing transcripts.
    AdvisorDashboard->>AdvisorDashboard: Display a "Viewing for: [Student Name]" badge
    AdvisorDashboard-->>Advisor: UI updates to reflect student context
    deactivate AdvisorDashboard
```