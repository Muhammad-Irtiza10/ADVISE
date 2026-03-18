```plantuml
@startuml
skinparam node {
    BackgroundColor #E8F8F5
    BorderColor #2C3E50
}

left to right direction

node "Client Device" as Client {
    node "Web Browser" {
        artifact "React SPA (Frontend)" as React
    }
}

node "Frontend Hosting\n(e.g., Vercel / Netlify)" as CDN {
    artifact "Compiled Static Assets\n(HTML, CSS, JS)" as Static
}

node "Backend App Server\n(e.g., AWS EC2 / Render / LocalHost)" as BackendServer {
    component "Django REST Framework\n(ADVISE API)" as Django
    component "Python Environment" as VENV
    Django -[hidden]- VENV
}

node "Database Server" as DBServer {
    database "PostgreSQL Database\n(Relational Data)" as Postgres
}

node "External Services" as External {
    port "SMTP Service" as Email
}

React ..> Static : "1. Fetches UI (HTTPS)"
React ===> Django : "2. API Requests (HTTPS / JSON)"

Django ===> Postgres : "3. Read/Write Models (TCP/IP)"
Django ---> Email : "4. Transmit Alerts (SMTP)"

@enduml
```