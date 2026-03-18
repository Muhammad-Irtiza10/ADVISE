```mermaid
stateDiagram-v2
    %% Lifecycle of a Generated Schedule
    
    [*] --> Draft : System generates schedule\n(Based on max credits)
    
    Draft --> Customized : Student manually adds/removes courses
    Customized --> Draft : Student reverts changes
    
    Draft --> Saved : Student clicks "Save Schedule"
    Customized --> Saved : Student clicks "Save Schedule"
    
    Saved --> Exported : Student downloads as PDF/calendar
    
    Saved --> [*] : Term begins (Schedule becomes finalized historic data)
    Exported --> [*] : Term begins
```