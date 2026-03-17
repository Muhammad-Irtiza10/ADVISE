```mermaid
sequenceDiagram
    actor Student
    participant AppointmentPage as Frontend
    participant DjangoAPI as Backend
    participant Database
    participant EmailService

    Student->>AppointmentPage: Selects an advisor and a time slot
    Student->>AppointmentPage: Clicks "Book Appointment"

    activate AppointmentPage
    AppointmentPage->>DjangoAPI: POST /api/appointments/book with advisor_id and slot
    deactivate AppointmentPage

    activate DjangoAPI
    DjangoAPI->>Database: Check if slot is still available
    alt Slot is available
        DjangoAPI->>Database: Create Appointment record (status: 'Booked')
        Database-->>DjangoAPI: Confirm creation
        DjangoAPI->>EmailService: Trigger confirmation email to Student and Advisor
        DjangoAPI-->>AppointmentPage: Respond 201 Created
        
        activate AppointmentPage
        AppointmentPage-->>Student: Display "Appointment Confirmed!"
        deactivate AppointmentPage
    else Slot is not available
        DjangoAPI-->>AppointmentPage: Respond 409 Conflict with error
        
        activate AppointmentPage
        AppointmentPage-->>Student: Display "Slot no longer available"
        deactivate AppointmentPage
    end
    deactivate DjangoAPI
```