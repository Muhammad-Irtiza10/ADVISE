```mermaid
flowchart TB
    %% Define Styles
    classDef frontend fill:#61DAFB,stroke:#333,stroke-width:2px,color:black;
    classDef proxy fill:#f9a826,stroke:#333,stroke-width:2px,color:black;
    classDef backend fill:#092E20,stroke:#333,stroke-width:2px,color:white;
    classDef database fill:#003B5C,stroke:#333,stroke-width:2px,color:white;
    classDef external fill:#D14836,stroke:#333,stroke-width:2px,color:white;
    classDef filler fill:none,stroke:none,color:none;

    %% Client / Frontend Layer
    subgraph ClientLayer ["Client Layer (Web Browser)"]
        ReactUI["React Frontend Application<br/>(Vite + Tailwind CSS + Components)"]:::frontend
    end

    %% API Gateway / Routing
    subgraph APIGateway ["Routing & Security"]
        Router["Django Core (advise_project)<br/>API Routing & Middleware"]:::proxy
    end

    %% Backend Layer (Django)
    subgraph BackendLayer ["Backend Services (Django REST Framework)"]
        %% Invisible spacer node to push all backend blocks down so they don't collide with the title
        spacer1[ ]:::filler
        
        AuthModule["Accounts App<br/>(Auth & Users)"]:::backend
        TranscriptModule["Transcript App<br/>(Parsing & Processing)"]:::backend
        ScheduleModule["Schedule App<br/>(Schedule & Study Plan)"]:::backend
        AdvisingModule["Advising App<br/>(Appointments)"]:::backend
        FlowchartModule["Flowchart App"]:::backend
        GradModule["Graduation App"]:::backend
        GPAModule["GPA Calculator"]:::backend
        FeedbackModule["Feedback App"]:::backend
        UtilsModule["Utils Library"]:::backend

        %% Force spacer to sit above the nodes
        spacer1 ~~~ AuthModule
        spacer1 ~~~ TranscriptModule
        spacer1 ~~~ ScheduleModule
    end

    %% Merged Infrastructure to prevent side-floating
    subgraph DataLayer ["Infrastructure, Data & External Layer"]
        %% Spacer to stop title collision in the data layer
        spacer2[ ]:::filler
        
        SQLiteDB[("SQLite Database<br/>(Relational)")]:::database
        StaticFiles[("Local File System<br/>(Media/Temp)")]:::database
        EmailService["SMTP Email Service<br/>(Notifications)"]:::external
        
        spacer2 ~~~ SQLiteDB
        spacer2 ~~~ StaticFiles
        spacer2 ~~~ EmailService
    end

    %% STRICT NODE-TO-NODE VERTICAL ALIGNMENT TO FORCE TOP-DOWN FLOW
    %% Connecting the elements directly ensures they never float to the side
    ReactUI ~~~ Router
    Router ~~~ spacer1
    
    %% Force the bottom-most Backend apps to sit strictly above the Data Layer spacer
    UtilsModule ~~~ spacer2
    FeedbackModule ~~~ spacer2
    GPAModule ~~~ spacer2

    %% Connections
    %% Frontend to Gateway
    ReactUI -- "HTTPS / REST API" --> Router

    %% Gateway to Apps
    Router --> AuthModule
    Router --> TranscriptModule
    Router --> ScheduleModule
    Router --> AdvisingModule
    Router --> FlowchartModule
    Router --> GradModule
    Router --> GPAModule
    Router --> FeedbackModule

    %% Cross-App communication
    TranscriptModule -. "Imports" .-> UtilsModule
    ScheduleModule -. "Imports" .-> UtilsModule

    %% Backend to Database
    %% Removed "Read/Write" text labels from these links to prevent them from rendering straight over the subgraph title!
    AuthModule -.-> SQLiteDB
    TranscriptModule -.-> SQLiteDB
    ScheduleModule -.-> SQLiteDB
    AdvisingModule -.-> SQLiteDB
    FlowchartModule -.-> SQLiteDB
    GradModule -.-> SQLiteDB
    GPAModule -.-> SQLiteDB
    FeedbackModule -.-> SQLiteDB

    %% Links to files and external services (Removed text to avoid overlap)
    TranscriptModule -.-> StaticFiles
    AdvisingModule -.-> StaticFiles

    %% Backend to External
    AuthModule -.-> EmailService
    AdvisingModule -.-> EmailService
```