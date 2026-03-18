```mermaid
stateDiagram-v2
    %% Lifecycle of a Transcript document in the system
    
    [*] --> Uploaded : Student uploads CSV/PDF
    
    Uploaded --> Parsing : System begins extracting text
    Parsing --> Error : File format invalid or corrupted
    Error --> [*] : User prompted to re-upload
    
    Parsing --> Processed : File successfully parsed\ninto DB records
    
    Processed --> Overwritten : Student uploads a newer transcript
    Processed --> Temporary : Advisor uploads transcript for a session
    
    Temporary --> [*] : Session ends 
    Overwritten --> [*] : Replaced by new active transcript
```