```plantuml
@startuml
left to right direction
skinparam packageStyle rectangle

' Primary Actors on the Left
actor "Student" as S
actor "Advisor" as A
actor "Manager" as M

' Secondary/System Actors on the Right
actor "ADVISE Database" as DB
actor "Email System" as Email

rectangle "ADVISE System" {
    
    ' Accounts
    usecase "Register & Manage Account" as UC_Registration
    usecase "Login / Logout" as UC_Login
    
    ' Academics & Transcripts
    usecase "Upload Transcript" as UC_Transcript
    usecase "View Course Flowchart" as UC_Flowchart
    usecase "Calculate GPA" as UC_GPA
    usecase "View Graduation Timeline" as UC_GradTimeline
    
    ' Scheduling
    usecase "Generate & Save Schedule" as UC_Schedule
    usecase "Generate Smart Study Plan" as UC_StudyPlan
    usecase "Export Schedule" as UC_ExportSchedule
    
    ' Advising
    usecase "Book Advising Appointment" as UC_BookAppt
    usecase "Set Availability & Leaves" as UC_SetAvail
    usecase "Manage Appointments & Write Notes" as UC_ManageAppt
    usecase "View Student Transcripts" as UC_AdvViewTranscript
    
    ' System Administration & Feedback
    usecase "Submit Feedback" as UC_Feedback
    usecase "Manage System Users" as UC_ManageUsers
    usecase "Manage Course Data & Prerequisites" as UC_ManageCourses
    usecase "Manage Global System Settings (e.g. Holidays)" as UC_ManageSettings
    usecase "View System Reports" as UC_Reports
}

' Connections for Student
S --> UC_Registration
S --> UC_Login
S --> UC_Transcript
S --> UC_Flowchart
S --> UC_GPA
S --> UC_GradTimeline
S --> UC_Schedule
S --> UC_StudyPlan
S --> UC_ExportSchedule
S --> UC_BookAppt
S --> UC_Feedback

' Connections for Advisor
A --> UC_Login
A --> UC_AdvViewTranscript
A --> UC_Flowchart
A --> UC_SetAvail
A --> UC_ManageAppt
A --> UC_Schedule
A --> UC_StudyPlan

' Connections for Manager
M --> UC_Login
M --> UC_ManageUsers
M --> UC_ManageCourses
M --> UC_ManageSettings
M --> UC_Reports

' Connections to Output Systems (Database/Notifications)
UC_Registration --> DB
UC_Transcript --> DB
UC_Schedule --> DB
UC_StudyPlan --> DB
UC_ManageAppt --> DB
UC_ManageUsers --> DB
UC_ManageCourses --> DB
UC_Feedback --> DB
UC_ManageSettings --> DB

UC_BookAppt --> Email
UC_ManageAppt --> Email

@enduml
```