```mermaid
sequenceDiagram
    actor User
    participant LoginPage as Frontend
    participant DjangoAPI as Backend
    participant Database

    User->>LoginPage: Enters email and password
    User->>LoginPage: Clicks "Login" button

    activate LoginPage
    LoginPage->>DjangoAPI: POST /api/token/ with credentials
    deactivate LoginPage

    activate DjangoAPI
    DjangoAPI->>Database: Query for user with matching email
    Database-->>DjangoAPI: Return user record (if found)

    DjangoAPI->>DjangoAPI: Verify password hash
    
    alt Credentials are valid
        DjangoAPI->>DjangoAPI: Generate Access & Refresh JWT Tokens
        DjangoAPI-->>LoginPage: Respond 200 OK with tokens and user_type
        
        activate LoginPage
        LoginPage->>LoginPage: Store tokens and user_type in localStorage
        LoginPage-->>User: Redirect to appropriate dashboard (e.g., /transcript, /advisor)
        deactivate LoginPage
    else Credentials are invalid
        DjangoAPI-->>LoginPage: Respond 401 Unauthorized with error
        
        activate LoginPage
        LoginPage-->>User: Display "Invalid credentials" error message
        deactivate LoginPage
    end
    deactivate DjangoAPI
```