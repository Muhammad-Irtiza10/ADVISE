```plantuml
@startuml
skinparam activityShape roundRectangle

title Activity Diagram: Transcript Parsing & Processing

start
:Student Uploads Transcript File;

if (Is File Format Valid? (CSV/JSON)) then (yes)
    :System Parses File into Memory;
    :Initialize Total Credits = 0;
    :Initialize Total Grade Points = 0;
    
    while (Are there unread rows in file?) is (yes)
        :Read Next Course Row;
        
        if (Is it a Transfer Credit?) then (yes)
            :Log as "Transferred";
            :Add to Total Credits;
            note right: Transfer credits do not\naffect the GPA
        else (no)
            :Extract Course Code, Grade, and Credits;
            
            if (Did Student Pass?) then (yes)
                :Convert Grade to Points (A=4, B=3, etc.);
                :Add to Total Grade Points;
                :Add to Total Credits;
            else (no)
                :Log as "Failed/Retake Required";
            endif
            
        endif
        
        :Save Course Record to Database;
    endwhile (no)
    
    :Calculate Cumulative GPA\n(Total Grade Points / Total Credits);
    :Update Student Profile in Database;
    :Unlock Flowchart & Scheduling Features;
    :Display "Success" Message & Show Summary;

else (no)
    :Display Error: "Invalid File Format";
    :Prompt User to Retry;
endif

stop
@enduml
```