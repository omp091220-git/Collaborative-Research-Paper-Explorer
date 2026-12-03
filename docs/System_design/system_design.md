# System Design Document: Collaborative Research Paper Explorer

**Project:** Collaborative Research Paper Explorer (CRP)  
**Course:** DAIICT IT314-Software Engineering
**Version:** 1.0  
**Date:** December 2026  


---

## 1. Introduction and Project Purpose

Collaborative Research Paper Explorer is a web platform that helps students and researchers store, read, discuss, and organize research papers.

The application brings a paper library, an in-browser PDF reader, collaboration tools, and research assistance features together in one place.

### Design Goals

- **Accessible:** Make it easy to find, open, and read research papers in the browser.
- **Modular:** Keep major features organized by responsibility.
- **Controlled Sharing:** Let paper owners decide who can view, annotate, or edit private papers.
- **Practical:** Use background processing for tasks that take longer.
- **Understandable:** Present extracted figures, tables, and summaries in a clear form that users can review.

---

## 2. System Overview and Main Features

The platform has three main groups of features.

### 2.1 Paper Management and Reading

- **Upload and Import:** Researchers can upload PDF files (up to 30 MiB) or import papers from arXiv.
- **Search and Browse:** Users can search and filter the papers they are permitted to see.
- **PDF Reader:** Displays papers in the browser and supports notes on selected page regions.
- **Figure and Table Extraction:** Detects figures and tables in a PDF and saves them as images with their captions.
- **AI Summaries:** Generates a summary of a paper using the Google Gemini API.
- **Export:** Exports research material as BibTeX, Markdown, or PDF.

### 2.2 Collaboration and Community

- **Access Control:** Supports public and private papers, invitations, and access requests.
- **Discussions and Annotations:** Users can discuss papers, reply to comments, and mention other users.
- **Notifications:** Informs users about relevant activity.
- **Posts and Messaging:** Users can publish research posts and exchange direct messages.

### 2.3 Discovery and Organization

- **Topic Tags:** Organizes papers using a hierarchy of topics, with tag suggestions.
- **Recommendations:** Suggests related papers using tag and text similarity.
- **Citation Graph:** Shows links between papers visually.
- **Researcher Profiles:** Helps users find researchers and their publications through arXiv and Crossref.
- **Library and Collections:** Lets users bookmark and group papers. This information is stored only in the user's browser.

---

## 3. Overall System Architecture

The project uses a **modular monolithic architecture**. Its features are separated into functional areas, but they operate as parts of one application rather than as many independently deployed services.

The system follows a client–server approach. The React web application sends requests to a Node.js backend, which manages data, files, and background processing.

### 3.1 High-Level System Workflow

The following diagram shows how the users, application components, processing services, and storage work together.

```mermaid
flowchart TD
    U[User] --> C[React Web Application]
    C --> G[Express Backend API]
    G --> A[Sign-in and Permission Checks]
    A --> F{Requested Feature}

    F --> PM[Paper Management]
    F --> CO[Collaboration and Community]
    F --> DO[Discovery and Organization]
    F --> AI[AI Summaries]

    PM --> S[(PDF and Asset Storage)]
    PM --> Q[(Extraction Job Queue in PostgreSQL)]
    Q --> W[Extraction Worker]
    W --> S
    W --> DB[(PostgreSQL Database)]

    AI --> SQ[(Summary Job Queue in PostgreSQL)]
    SQ --> SW[Summary Worker]
    SW --> GM[Google Gemini API]
    SW --> DB

    PM --> DB
    CO --> DB
    DO --> DB
    PM --> AX[arXiv]
    DO --> EX[arXiv and Crossref]

    G --> C
```

**How the workflow operates:**

1. The user accesses the platform through the web application.
2. The backend receives each request and checks sign-in and, where applied, permissions.
3. The request is directed to the relevant feature.
4. When a paper is uploaded or imported, the PDF is stored and an extraction job is saved in the database.
5. A background worker takes the job, detects figures and tables, and stores the results.
6. Summary requests are recorded as jobs and processed using the Gemini API.
7. Results are returned to the web application and displayed to the user.

*Note: The diagram presents the overall workflow at a conceptual level. It does not show individual API routes, function names, or internal processing steps. It describes the long-running server setup; in a serverless deployment, background jobs are processed during requests.*

### 3.2 Main Technology Stack

| Area | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React (JavaScript), Vite, Tailwind CSS | Builds the web interface and user interactions. |
| **Backend** | Node.js, Express | Receives requests and coordinates application features. |
| **Database** | PostgreSQL (Neon supported) | Stores users, papers, collaboration data, and job status. |
| **Background Tasks** | PostgreSQL job queues, Node.js workers | Runs longer tasks outside the main request flow. |
| **Authentication** | JWT with server-side sessions, Google OAuth | Signs users in and manages sessions. |
| **PDF Processing** | PDF.js, canvas libraries, pdf-lib | Reads, analyzes, displays, and exports PDF content. |
| **File Storage** | Local disk, ImageKit, or S3-compatible storage | Holds PDF files and extracted images. |
| **AI Service** | Google Gemini API | Supports summaries and tag suggestions. |
| **Testing and CI** | Node.js test runner, Playwright, GitHub Actions | Checks the application. Playwright tests are not part of CI. |

---

## 4. Software Layers

The system can be understood as four logical layers. Each layer has a distinct responsibility and works with the layer below it.

```mermaid
flowchart TD
    P["Presentation Layer<br/>React Web Application"]
    A["Application Layer<br/>Routes • Authentication • Request Handling"]
    D["Domain and Processing Layer<br/>Papers • Collaboration • Extraction • Summaries"]
    I["Infrastructure Layer<br/>PostgreSQL • File Storage • External Services"]

    P --> A
    A --> D
    D --> I
```

### Layer Responsibilities

- **Presentation Layer**
  - Provides the interface through which users access the system.
  - Handles file selection, paper reading, and display of progress and results.

- **Application Layer**
  - Receives requests and checks user identity and permissions.
  - Connects the user interface with the required services.

- **Domain and Processing Layer**
  - Contains the main paper, collaboration, discovery, and processing operations.
  - Produces the results for each feature.

- **Infrastructure Layer**
  - Provides data storage, job queues, and file storage.
  - Connects to external services such as Gemini, arXiv, Crossref, and email.

These are logical layers, not separate applications or deployment units. In some parts of the code, route files also query the database directly.

---

## 5. Subsystem Responsibilities

| Subsystem | Main Responsibility |
| :--- | :--- |
| **User Interface** | Accepts user input, displays papers, and shows results. |
| **Authentication** | Handles registration, sign-in, sessions, and user roles. |
| **Paper Management** | Handles upload, import, search, viewing, and deletion of papers. |
| **Collaboration** | Manages permissions, invitations, access requests, annotations, and discussions. |
| **Asset Extraction** | Extracts figures and tables in the background. |
| **Summaries and Export** | Generates AI summaries and exports research material. |
| **Discovery and Organization** | Handles tags, recommendations, citation graphs, and researcher profiles. |
| **Community** | Handles posts, comments, likes, messaging, and notifications. |
| **Administration** | Provides system, storage, and AI usage monitoring. |
| **Database and Storage** | Keeps application data and paper files. |

---

## 6. Design Principles

### 6.1 High Cohesion

- Each subsystem focuses on a related set of responsibilities.
- Paper management, collaboration, and discovery are organized as distinct functional areas.
- Related operations are kept together.

### 6.2 Low Coupling

- The user interface communicates with the backend through an HTTP API.
- Background workers handle longer tasks separately from the initial user request.
- A common storage service allows the file storage provider to be changed through configuration.

### 6.3 Information Hiding

- Each feature presents a clear workflow while keeping its internal processing details separate.
- Users see the results without needing to understand the underlying implementation.
- Services and repositories hide many of the details of storage and database access.

---

## 7. Basic Data and Object Design

The system works with a few main types of information:

- **User:** Account details, role, and profile.
- **Paper:** Title, authors, file location, owner, and visibility.
- **Collaboration Record:** Permissions, invitations, and access requests.
- **Annotation and Discussion:** Notes, comments, and replies linked to a paper.
- **Job Information:** The status of an extraction or summary task.
- **Paper Asset:** An extracted figure or table image with its page number and caption.
- **Summary:** The generated summary of a paper.

### Object Design Approach

- Related modules and components are grouped according to their responsibilities.
- The backend is mainly organized into routes, controllers, services, and repositories.
- Common functionality such as validation and permission checking is shared where appropriate.
- Clear boundaries help keep communication between components understandable.

Detailed class, object, sequence, and component diagrams are covered separately.

---

## 8. Important Design Decisions

| Decision | Approach | Reason |
| :--- | :--- | :--- |
| **Overall Architecture** | Modular monolith | Keeps the application organized without unnecessary deployment complexity. |
| **Paper Processing** | Background jobs for extraction and summaries | Prevents lengthy processing from holding up the initial request. |
| **Task Management** | Job queues stored in PostgreSQL | Avoids running a separate queue service. |
| **Authentication** | Token in an HTTP-only cookie with a server-side session record | Allows sessions to expire or be revoked. |
| **Access Control** | User roles together with paper-level permissions | Separates what a user can do generally from what they can do on a paper. |
| **File Storage** | Configurable storage provider | Allows local storage for development and cloud storage for deployment. |
| **Notifications** | Server-sent events with periodic checking | Delivers updates without a separate real-time server. |

---

## 9. Current Limitations

- **Access Checks Are Incomplete:** Some features, including AI summaries and paper comments, do not yet check paper-level permission.
- **No Chart Classification:** Only figures and tables are extracted; charts are not identified as a separate type.
- **Scanned PDFs:** Optical character recognition is not included.
- **AI Output Is Indicative:** Summaries should be checked against the original paper.
- **Sample Content:** A missing PDF or a citation graph without data can show generated placeholder content.
- **Browser-Only Library:** Bookmarks and collections are not saved to the server.
- **Group Messaging:** The backend supports it, but it cannot be reached from the web interface.
- **Single-Server Assumptions:** Rate limits and live notifications are kept in server memory.
