```plantuml
@startuml
skinparam activityShape roundRectangle
title Activity Diagram: System Access & Role Routing

start
:User Navigates to Login Page;

repeat
    :User Submits Credentials\n(Email/Password);
    :Backend Validates Credentials;
repeat while (Are Credentials Valid?) is (no)
->yes;

:System Generates Auth Token (JWT / Session);
:System Queries User Role;

if (Role == Student?) then (yes)
    :Fetch Student Details & Enrolled Program;
    :Redirect to Student Dashboard\n(Transcript, Flowchart, Schedule views);
    
elseif (Role == Advisor?) then (yes)
    :Fetch Advisor Department & Assigned Students;
    :Redirect to Advisor Dashboard\n(Appointments, Search Student Transcripts);
    
elseif (Role == Manager?) then (yes)
    :Fetch Global Settings Data;
    :Redirect to Manager Dashboard\n(Manage Users, Course Prerequisites, Reports);
    
else (Unknown Role)
    :Display "Access Denied" Error;
    :Logout User;
    stop
endif

:Load User-Specific UI Elements inside React;
stop
@enduml
```