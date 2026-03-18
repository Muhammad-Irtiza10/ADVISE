```plantuml
@startuml
skinparam activityShape roundRectangle
title Activity Diagram: Advising Appointment Workflow

start
:Student clicks "Book Appointment";
:System Identifies Pre-assigned Advisor\n(Based on Student's Major);
:System Displays Assigned Advisor's Available Time Slots;
:Student Submits Appointment Request;

:System Marks Appointment Status as "Pending";
:System Notifies Advisor (Email/Dashboard Alert);

:Advisor Reviews Request;
if (Accept Request?) then (yes)
    :Update Status to "Confirmed";
    :Generate Video Link / Set Office Location;
    :Send Calendar Invites to Student & Advisor;
    
    :Wait until Meeting Time;
    :Advising Session Occurs;
    
    :Advisor Writes Meeting Notes;
    :Save Notes to Student Record Database;
    :Update Status to "Completed";
    
else (no)
    :Update Status to "Rejected / Canceled";
    :Notify Student to Reschedule;
endif

stop
@enduml
```