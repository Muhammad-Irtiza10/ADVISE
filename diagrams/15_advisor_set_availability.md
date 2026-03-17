```mermaid
sequenceDiagram
    actor Advisor
    participant AvailabilityPage as Frontend
    participant DjangoAPI as Backend
    participant Database

    Advisor->>AvailabilityPage: Defines weekly recurring schedule (e.g., Mon 9-5, Tue 10-4)
    Advisor->>AvailabilityPage: Clicks "Save Schedule"

    activate AvailabilityPage
    AvailabilityPage->>DjangoAPI: POST /api/advisor/availability with schedule data
    deactivate AvailabilityPage

    activate DjangoAPI
    DjangoAPI->>Database: Delete old availability records for the advisor
    loop for each new availability rule
        DjangoAPI->>Database: Create new AdvisorSchedule record
    end
    DjangoAPI-->>AvailabilityPage: Respond 200 OK
    deactivate DjangoAPI

    activate AvailabilityPage
    AvailabilityPage-->>Advisor: Display "Availability updated"
    deactivate AvailabilityPage
```