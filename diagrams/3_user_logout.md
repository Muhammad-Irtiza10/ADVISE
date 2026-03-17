```mermaid
sequenceDiagram
    actor User
    participant Dashboard as Frontend
    participant DjangoAPI as Backend

    User->>Dashboard: Clicks "Logout" button

    activate Dashboard
    Dashboard->>Dashboard: Clear authentication tokens from localStorage
    Dashboard-->>User: Redirect to Login Page
    deactivate Dashboard
```