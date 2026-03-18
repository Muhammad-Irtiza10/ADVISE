```plantuml
@startuml
skinparam activityShape roundRectangle
title Activity Diagram: Flowchart Status Rendering Logic

start
:User Opens Course Flowchart View;
:System Fetches Program Curriculum Network (All Courses);
:System Fetches Student Transcript (Completed & Active Courses);

while (Are there more Course Nodes to process?) is (yes)
    :Select Next Course Node;
    
    if (Is Course in Transcript with Passing Grade?) then (yes)
        :Set Node Status = "Completed";
        :Apply GREEN Color scheme;
        
    elseif (Is Course Currently Enrolled?) then (yes)
        :Set Node Status = "In Progress";
        :Apply BLUE Color scheme;
        
    else (no)
        if (Are ALL Prerequisites for this course Completed?) then (yes)
            :Set Node Status = "Ready to Take";
            :Apply YELLOW Color scheme;
        else (no)
            :Set Node Status = "Locked";
            :Apply GRAY Color scheme;
        endif
    endif
    
endwhile (no)

:System Renders the Completed Interactive Network;
:Display Full UI to User;
stop
@enduml
```