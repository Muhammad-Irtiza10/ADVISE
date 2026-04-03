# Architecture Diagram Update Instructions

Here is a detailed breakdown of the required updates for the project architecture diagram. The goal is to make the diagram more technically accurate by showing *how* the system is built, in addition to *what* it does.

---

### **Change 1: Explicitly Show the Frontend/Backend Architecture**

**What is Missing:**
The diagram currently groups all features into a single "ADVISE Platform" box. This hides the fact that the project is a modern, decoupled **Full-Stack Application** with a separate frontend and backend.

**Why it's Important:**
This change highlights a key professional software architecture pattern, separating the user interface (client-side) from the business logic (server-side).

**Instructions for the Design Team:**
1.  Inside the main "ADVISE Platform" box, create two distinct vertical sections or columns.
2.  **Label the left section "Frontend (Client-Side)"**.
    *   Add the logos for **React** and **TypeScript** in this section.
    *   Include a brief description: "Handles all user interface components, interactions, and visual presentation."
3.  **Label the right section "Backend (Server-Side)"**.
    *   Add the logos for **Django** and **Python** in this section.
    *   Include a brief description: "Manages business logic, API requests, and data processing."
4.  The existing feature icons (Smart Schedule, Degree Audit, etc.) should be placed within the "Frontend" section.
5.  Draw arrows from these feature icons pointing towards the "Backend" section to visually represent that the frontend relies on the backend to perform its functions.

---

### **Change 2: Add Specific Technologies to the "Services" Layer**

**What is Missing:**
The "Services" box uses generic terms like "Database" and "Notification System." Specifying the actual technologies used will demonstrate the depth of the implementation.

**Why it's Important:**
It shows the specific tools chosen to build the backend infrastructure, which is crucial for a technical architecture diagram.

**Instructions for the Design Team:**
Within the "Services" box, update the existing items as follows:

1.  **Rename "Database" to "PostgreSQL Database"**.
    *   **Icon:** The current database icon is suitable.
    *   **Reason:** This specifies the exact type of powerful, relational database being used.

2.  **Rename "Notification System" to "Background Job Service (APScheduler)"**.
    *   **Icon:** The current bell icon is perfect.
    *   **Reason:** This more accurately describes the service's function. "APScheduler" is the specific library that powers the "Seat Availability Alerts" by running scheduled tasks.

3.  **Rename "Email / Calendar Integration" to "API & Integration Layer (DRF)"**.
    *   **Icon:** An API icon (e.g., `< >`) would be more appropriate than the email icon.
    *   **Reason:** The core component enabling communication is the **Django REST Framework (DRF)**, which creates the API that the frontend uses for *all* its needs. This is a more fundamental architectural component.

---

### **Change 3: Add the Deployment & Hosting Platforms**

**What is Missing:**
The diagram does not show where the application is hosted. The dual-platform cloud deployment is a sophisticated and important part of the project's lifecycle.

**Why it's Important:**
It illustrates that the project is a fully deployed, production-ready web application and showcases knowledge of modern CI/CD and cloud hosting.

**Instructions for the Design Team:**
1.  Create a new layer at the very bottom of the diagram. Name it **"Deployment & Hosting"**.
2.  Inside this new layer, add two components:
    *   **Vercel:**
        *   Add the Vercel logo.
        *   Draw a line/arrow from the "Frontend" section to this logo.
        *   Add the descriptive text: **"Frontend Hosting & CI/CD"**.
    *   **Render:**
        *   Add the Render logo.
        *   Draw a line/arrow from the "Backend" section to this logo.
        *   Add the descriptive text: **"Backend & Database Hosting & CI/CD"**.
