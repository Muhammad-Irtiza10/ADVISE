```mermaid
sequenceDiagram
    actor User
    participant RegisterPage as Frontend
    participant DjangoAPI as Backend
    participant Database

    User->>RegisterPage: Fills out registration form (name, email, password, user_type)
    User->>RegisterPage: Clicks "Register" button

    activate RegisterPage
    RegisterPage->>DjangoAPI: POST /api/register/ with user data
    deactivate RegisterPage

    activate DjangoAPI
    DjangoAPI->>DjangoAPI: Validate input data (e.g., password strength, valid email)
    
    alt Validation successful
        DjangoAPI->>Database: Check if email already exists
        Database-->>DjangoAPI: Returns non-existence
        
        DjangoAPI->>Database: Create new User record (with hashed password)
        Database-->>DjangoAPI: Confirm user creation
        
        DjangoAPI-->>RegisterPage: Respond 201 Created
        
        activate RegisterPage
        RegisterPage-->>User: Display "Registration successful!" and redirect to Login
        deactivate RegisterPage
    else Validation failed or User exists
        DjangoAPI-->>RegisterPage: Respond 400 Bad Request with error details
        
        activate RegisterPage
        RegisterPage-->>User: Display error message (e.g., "Email already in use")
        deactivate RegisterPage
    end
    deactivate DjangoAPI
```