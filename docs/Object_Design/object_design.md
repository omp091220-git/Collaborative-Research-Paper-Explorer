# Object Design Document: Collaborative Research Paper Explorer

**Project:** Collaborative Research Paper Explorer (CRP)  
**Course:** DAIICT IT314-Software Engineering
**Version:** 1.0  
**Date:** December 2026  

---

## 1. Introduction

This document outlines the core logical objects, responsibilities, and interactions in **Collaborative Research Paper Explorer**. It complements the [System Design Document](CRP-system-design-document.md) by focusing on application and domain objects rather than system-wide architecture or deployment structure.

The backend is written mainly as JavaScript modules rather than classes, so "object" here also covers modules and components that hold a clear responsibility.

---

## 2. Object Design Overview

Application objects fall into five groups:

- **Frontend Objects:** Pages, components, shared context state, and API client modules.
- **Domain Data Objects:** Persistent records such as `User`, `Paper`, `Annotation`, `Extraction Job`, and `Paper Asset`.
- **Application Services:** Backend controllers, services, and repositories that handle papers, collaboration, discovery, and community features.
- **Processing Components:** Background workers for figure and table extraction and for AI summaries.
- **Infrastructure Components:** Database access, file storage drivers, event delivery, and connections to external services.

---

## 3. Main Objects and Responsibilities

| Object / Component | Represents | Main Responsibilities |
| :--- | :--- | :--- |
| **User** | Registered account | Holds identity, role (Student, Researcher, or System Admin), and profile details. |
| **Paper** | Research paper | Holds title, authors, file location, owner, and visibility. |
| **Collaborator** | Access granted on a paper | Records who can view, annotate, or edit a paper. |
| **Annotation** | Note on a paper | Stores a note linked to a region of a page. |
| **Discussion Thread** | Conversation about a paper | Groups messages, replies, and mentions. |
| **Extraction Job** | Background extraction task | Tracks status, attempts, and the worker currently holding the job. |
| **Paper Asset** | Extracted figure or table | Holds the image location, page number, and caption. |
| **Summary** | AI-generated paper summary | Holds the summary sections and the type of summary requested. |
| **Permission Service** | Access decision logic | Works out what a user may do on a paper. |
| **Storage Service** | Common file interface | Uploads, reads, and deletes files through a local, ImageKit, or S3 driver. |
| **Extraction Supervisor** | Job coordinator | Claims waiting jobs and starts their processing. |
| **Event Bus** | In-server messaging | Passes events used for live notifications. |

---

## 4. Object Relationships

The web interface communicates with backend services through the HTTP API instead of accessing the database or file storage directly:

- **Pages and Components** use API client modules to send requests to the backend.
- **Controllers and Routes** check the request and call **Services**.
- **Services** apply the rules of each feature and use **Repositories** to read and write data. Some routes query the database directly.
- **Paper Services** save the file through the **Storage Service** and create an **Extraction Job** together with the paper record.
- The **Extraction Supervisor** claims the job and runs a worker that produces **Paper Assets**.
- **Summary Services** record a summary job, call the Gemini API, and save the **Summary**.

### High-Level Object Relationship Diagram

```mermaid
flowchart LR
    UI["Web Pages and Components"]
    API["API Client Modules"]
    CT["Routes and Controllers"]
    SV["Services"]
    RP["Repositories"]
    DB[("PostgreSQL Database")]
    ST["Storage Service"]
    EX["Extraction Supervisor and Workers"]
    SW["Summary Worker"]
    GM["Gemini API"]

    UI --> API
    API --> CT
    CT --> SV
    SV --> RP
    RP --> DB
    SV --> ST
    EX --> RP
    EX --> ST
    SV --> SW
    SW --> RP
    SW --> GM
```

### Paper Upload and Extraction Flow

```mermaid
sequenceDiagram
    actor User
    participant Client as Web Application
    participant Service as Paper Service
    participant Store as Storage Service
    participant DB as Database
    participant Worker as Extraction Supervisor and Worker

    User->>Client: Upload PDF
    Client->>Service: Send file and details
    Service->>Service: Check permission and validate PDF
    Service->>Store: Save file
    Service->>DB: Save Paper and Extraction Job
    Service-->>Client: Return Paper and Job status
    Worker->>DB: Claim waiting job
    Worker->>Store: Read PDF
    Worker->>Worker: Detect figures and tables
    Worker->>Store: Save asset images
    Worker->>DB: Save Paper Assets and mark job completed
    loop While job is pending or processing
        Client->>Service: Check extraction status
        Service-->>Client: Return status
    end
    Client->>Service: Request assets
    Service-->>Client: Return figures and tables
```

*Note: The diagram shows the successful path on a long-running server. Failed jobs are retried, and a serverless deployment processes jobs during requests.*

---

## 5. Data Objects

The main records stored in the database are:

- **User and Session:** Account identity, role, and active sign-in sessions.
- **Paper:** Paper details, owner, visibility, and the location of its file.
- **Collaborator, Invitation, and Access Request:** Who has, or has asked for, access to a paper.
- **Annotation, Comment, Discussion Thread, and Message:** Notes and conversations about papers.
- **Extraction Job and Paper Asset:** Extraction progress and its results.
- **Summary Job and Summary:** Summary progress and the generated text.
- **Topic Tag and Tag Assignment:** Topic hierarchy and the tags applied to papers.
- **Post and Direct Message:** Community and private communication.
- **Notification:** Updates for a user.

PDF files and asset images are kept in file storage, while the database stores their details and locations. Library bookmarks and collections are stored only in the user's browser.

---

## 6. Feature-wise Object Design

| Feature | Execution | Main Objects Involved | Responsibility |
| :--- | :--- | :--- | :--- |
| **Authentication** | Backend | Login and Register Pages, Auth Context, Auth Service, Session Service, SSO Service | Registers and signs in users and manages sessions. |
| **Paper Upload and Import** | Backend | Upload Modal, Paper Controller, Paper Service, Storage Service | Validates and stores PDFs and creates extraction jobs. |
| **Paper Reading and Annotation** | Browser + Backend | Paper Details Page, Research Workspace, PDF Reader, Annotation Routes | Displays the PDF and saves notes on page regions. |
| **Collaboration** | Backend | Collaborators Modal, Collaborator Controller, Access Request Service, Permission Service | Manages invitations, requests, and permissions. |
| **Discussions** | Backend | Discussion Panel, Discussion Controller, Mention Service | Saves threads and replies and handles mentions. |
| **Figure and Table Extraction** | Background Worker | Extraction Supervisor, Job Processor, Worker Thread, Asset Section | Detects, saves, and displays figures and tables. |
| **AI Summaries** | Backend + Gemini | Summary Modal, Summary Controller, Summary Service, Summary Worker | Generates and saves paper summaries. |
| **Research Export** | Backend | Export Modal, Research Export Service | Produces BibTeX, Markdown, and PDF files. |
| **Tags and Recommendations** | Backend | Taxonomy Page, Tag Service, Tag Suggestion Service, Recommendation Service | Organizes papers and suggests related work. |
| **Citation Graph** | Backend + Browser | Citation Graph, Citation Service | Provides and draws links between papers. |
| **Researcher Profiles** | Backend + External Sources | Researcher Pages, Profile Service, Publication Discovery Service | Finds researchers and their publications. |
| **Posts, Messaging, and Notifications** | Backend | Post Services, Direct Messaging View, Notification Service, Event Bus | Handles community activity and user updates. |
| **Library and Collections** | Browser | Library Page, Collections Page, Library Context | Saves bookmarks and collections in the browser. |

---

## 7. Client-side Object Design

The client is a single React web application.

- **Pages:** Provide the main screens, such as Explore, Paper Details, Messages, and Admin Monitoring.
- **Components:** Reusable parts such as the PDF reader, discussion panel, asset section, and citation graph.
- **Context Objects:** Share authentication, library, theme, and toast message state across screens.
- **API Client Modules:** Send requests to the backend through a common HTTP client.
- **Route Guards:** Limit screens to signed-in users or administrators. The backend performs its own checks as well.

---

## 8. Object Design Principles

- **Encapsulation:** The storage service hides local and cloud storage behind one interface.
- **Separation of Responsibilities:** Request handling, business rules, data access, and background processing are mostly kept in separate modules.
- **High Cohesion:** Related operations for each feature are grouped together.
- **Low Coupling:** The client depends on the HTTP API, and background jobs keep long extraction work separate from user requests.

Some route files still contain business logic and database queries, and permission logic appears in more than one place. These are areas for future cleanup.

---

## 9. Conclusion

Structuring **Collaborative Research Paper Explorer** around clear data objects (`User`, `Paper`, `Annotation`, `Extraction Job`, `Paper Asset`), focused backend services, a common storage interface, and background workers makes responsibilities easier to understand and maintain.
