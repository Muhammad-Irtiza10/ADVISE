```mermaid
stateDiagram-v2
    %% Note: Mermaid State Diagrams show how a single entity changes statuses
    %% This shows the lifecycle of an "Advising Appointment"
    
    [*] --> Pending : Student submits appointment request
    
    Pending --> Confirmed : Advisor approves request
    Pending --> Canceled : Advisor rejects OR Student cancels early
    
    Confirmed --> Completed : Meeting occurs & Advisor submits notes
    Confirmed --> Canceled : Advisor or Student cancels before meeting occurs
    
    Canceled --> [*]
    Completed --> [*]
    
    %% Optional styling notes
    note left of Pending : Awaiting Advisor Action
    note right of Confirmed : Calendar Invites Sent
```