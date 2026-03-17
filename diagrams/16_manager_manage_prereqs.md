```mermaid
sequenceDiagram
    actor Manager
    participant Terminal
    participant update_prereqs_coreqs.py as Python Script
    participant Database

    Manager->>Terminal: Executes `python manage.py update_prereqs_coreqs`
    
    activate Terminal
    Terminal->>update_prereqs_coreqs.py: Run script
    deactivate Terminal

    activate update_prereqs_coreqs.py
    update_prereqs_coreqs.py->>update_prereqs_coreqs.py: Read from PreCorequisites.json file
    loop for each course in JSON
        update_prereqs_coreqs.py->>Database: Find Course object
        update_prereqs_coreqs.py->>Database: Update its prerequisite/corequisite fields
    end
    update_prereqs_coreqs.py-->>Manager: Print "Update complete" to terminal
    deactivate update_prereqs_coreqs.py
```