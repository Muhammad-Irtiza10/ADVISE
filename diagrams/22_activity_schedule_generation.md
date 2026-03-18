```plantuml
@startuml
skinparam activityShape roundRectangle
title Activity Diagram: Smart Schedule Generation

start
:User Requests New Schedule;
:Provide Max Credits Limit for Term;
:Fetch Student's Transcript & Program Requirements;

:Identify all Missing Required Courses;

:Initialize "Available Pool" = Empty;
while (More missing courses to check?) is (yes)
    :Pick next Missing Course;
    if (Are all Prerequisites completed?) then (yes)
        :Add Course to "Available Pool";
    else (no)
        :Skip Course;
    endif
endwhile (no)

:Sort "Available Pool" by Priority\n(e.g., Level 100 before 400, Core before Elective);

:Initialize "Draft Schedule" = Empty;
:Current Total Credits = 0;

while (Is Current Credits < Max Credits limit?) is (yes)
    if (Are there courses left in pool?) then (yes)
        :Take highest priority Course;
        
        if (Adding this course exceeds Max Credits?) then (no)
            :Add Course to "Draft Schedule";
            :Add Course Credits to Current Total Credits;
        else (yes)
            :Skip Course;
        endif
    else (no)
        break
    endif
endwhile (done)

:Save Generated Schedule to Database;
:Display Schedule & Study Plan to User;
stop
@enduml
```