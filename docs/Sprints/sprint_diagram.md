# Collaborative Research Paper Explorer — Sequence and Class Diagrams per Sprint

**Course:** IT314 Software Engineering  
**Team:** Group-19 (ScholarSphere)

Diagrams are Mermaid. Paste any block into https://mermaid.live or render with `mmdc`.
Sprint grouping follows the Group-19 Team Contribution Document. Sprint 1 is a design-level (domain) model. Sprints 2–8 are drawn from the actual source (`backend/src`, `frontend/src`) as it is in the final code, so a diagram may include later fixes made after that sprint.
The backend is mostly JavaScript modules, so a "class" below is usually a module.

---

## Sprint 1 — Requirements Analysis

Done by the whole team. No pull requests.

### Class diagram (domain model)

```mermaid
classDiagram
    direction LR
    class User {
        +name
        +email
        +role
    }
    class Student
    class Researcher
    class SystemAdmin
    class Paper {
        +title
        +authors
        +visibility
        +file
    }
    class Annotation
    class Discussion
    class TopicTag
    class Summary
    class PaperAsset
    class Collaborator {
        +permission
    }
    class Notification
    User <|-- Student
    User <|-- Researcher
    User <|-- SystemAdmin
    User "1" --> "0..*" Paper : uploads
    Paper "1" --> "0..*" Annotation
    Paper "1" --> "0..*" Discussion
    Paper "0..*" --> "0..*" TopicTag
    Paper "1" --> "0..*" Summary
    Paper "1" *-- "0..*" PaperAsset
    Paper "1" --> "0..*" Collaborator
    Collaborator "0..*" --> "1" User
    User "1" --> "0..*" Notification
    TopicTag "0..1" --> "0..*" TopicTag : parent of
```

### Sequence diagram (core use case: add and study a paper)

```mermaid
sequenceDiagram
    autonumber
    actor Researcher
    participant UI as Web application
    participant API as Backend API
    participant Store as Database and file store
    participant AI as GenAI service
    Researcher->>UI: upload PDF
    UI->>API: send file and details
    API->>API: check role and file
    alt invalid
        API-->>UI: error message
    else valid
        API->>Store: save paper
        API-->>UI: paper saved
        Researcher->>UI: request summary
        UI->>API: summary request
        API->>AI: paper text
        AI-->>API: summary
        API->>Store: save summary
        API-->>UI: show summary
    end
```

---

## Sprint 2 — Foundation and Authentication

| Work | Members |
| :--- | :--- |
| Project setup, register / login / logout, Google SSO (PRs #1, #3, #8, #10) | Shyam Ramani |
| Authentication validation, forgot password (#4, #5) | Bhavi Rana |
| Initial database schema (#2) | Het Prajapati |

### Class diagram

```mermaid
classDiagram
    direction LR
    class auth_routes {
        <<module auth.routes.js>>
    }
    class rateLimiter {
        <<module middleware>>
        +loginRateLimiter
        +forgotPasswordRateLimiter
        +resetPasswordRateLimiter
    }
    class auth_controller {
        <<module auth.controller.js>>
        +register()
        +verifyEmail()
        +login()
        +logout()
        +getCurrentUser()
        +forgotPassword()
        +resetPassword()
        +initiateSso()
        +handleSsoCallback()
    }
    class auth_service {
        <<module auth.service.js>>
        +registerUser()
        +verifyEmail()
        +loginUser()
        +requestPasswordReset()
        +resetUserPassword()
    }
    class session_service {
        <<module session.service.js>>
        +createSession()
        +validateSession()
        +invalidateSession()
        +invalidateAllUserSessions()
    }
    class sso_service {
        <<module sso.service.js>>
        +generateSsoAuthorizationUrl()
        +verifyGoogleIdToken()
        +handleSsoCallback()
    }
    class emailService {
        <<module utils/emailService.js>>
        +sendEmailVerificationEmail()
        +sendPasswordResetEmail()
    }
    class users {
        <<table>>
        +id
        +email
        +password_hash
        +role
        +email_verified
    }
    class user_sessions {
        <<table>>
        +token_hash
        +expires_at
        +revoked_at
    }
    auth_routes ..> rateLimiter
    auth_routes ..> auth_controller
    auth_controller ..> auth_service
    auth_controller ..> session_service
    auth_controller ..> sso_service
    auth_service ..> session_service : on login
    auth_service ..> emailService
    auth_service ..> users
    session_service ..> user_sessions
    sso_service ..> users
```

### Sequence diagram (register, verify and log in)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Web application
    participant C as auth.controller
    participant S as auth.service
    participant Sess as session.service
    participant DB as PostgreSQL
    participant Mail as Email service
    User->>UI: fill registration form
    UI->>C: POST /api/auth/register
    C->>S: registerUser()
    alt invalid input or email already used
        C-->>UI: 400 / 403 / 409
    else accepted
        S->>DB: save user with hashed password
        S->>Mail: send verification link
        C-->>UI: 201
    end
    User->>UI: open verification link
    UI->>C: verify email
    C->>S: verifyEmail()
    S->>DB: mark email verified
    User->>UI: enter email and password
    UI->>C: POST /api/auth/login
    C->>S: loginUser()
    S->>DB: check password and verification
    S->>Sess: createSession()
    Sess->>DB: save session (token hash)
    C-->>UI: set HttpOnly cookie
```

### Sequence diagram (forgot and reset password)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Web application
    participant API as auth.controller
    participant S as auth.service
    participant DB as PostgreSQL
    participant Mail as Email service
    User->>UI: forgot password
    UI->>API: POST /api/auth/forgot-password
    API->>S: requestPasswordReset()
    S->>DB: save hashed reset token (15 minutes)
    S->>Mail: send reset link
    API-->>UI: same message whether or not the account exists
    User->>UI: open link and enter new password
    UI->>API: POST /api/auth/reset-password
    API->>S: resetUserPassword()
    S->>DB: update password, mark token used
    S->>DB: revoke active sessions
    API-->>UI: success
```

### Sequence diagram (Google sign-in)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Web application
    participant API as Backend
    participant SSO as sso.service
    participant G as Google
    participant DB as PostgreSQL
    User->>UI: continue with Google
    UI->>API: GET /api/auth/google
    API->>SSO: generateSsoAuthorizationUrl()
    API-->>UI: redirect with state and PKCE challenge
    UI->>G: sign in and consent
    G->>API: callback with code
    API->>SSO: handleSsoCallback()
    SSO->>G: exchange code
    G-->>SSO: ID token
    SSO->>SSO: verifyGoogleIdToken()
    SSO->>DB: find, link or create user
    API-->>UI: set session cookie
```

---

## Sprint 3 — Core Research Features

| Work | Members |
| :--- | :--- |
| FR-11 hierarchical tag assignments (#18, #22, #25, #31) | Shyam Ramani |
| FR-06 paper upload and arXiv import (#15) | Om Patel |
| FR-17 threaded discussions, FR-18 collaborator permissions (#20) | Bhavi Rana |
| Password reset with session revocation, FR-07 metadata and arXiv import (#14, #27) | Het Prajapati |
| Role-based access control, FR-16 citation graph (#13, #29) | Krishna Solanki |
| FR-14 literature recommendations (#26) | Kush Solanki |
| Notifications module (#30) | Muktik Patel |
| FR-12 tag deduplication, FR-13 hierarchical search (#28) | Vikas Soni |
| FR-08 first attempt (#21, closed unmerged, replaced in Sprint 5) | Dhruv Sodvadiya |

### Class diagram A (papers, access control, collaboration, notifications)

```mermaid
classDiagram
    direction LR
    class authorize {
        <<module middleware>>
        +authorizeRoles()
        +requirePermission()
    }
    class paper_controller {
        <<module paper.controller.js>>
        +uploadPaper()
        +importPaper()
        +listPapers()
    }
    class paper_service {
        <<module paper.service.js>>
        +parseArxivId()
        +fetchArxivMetadata()
        +downloadArxivPdf()
        +validateUploadMetadata()
    }
    class StorageService {
        +uploadFile()
        +getFileStream()
        +deleteFile()
    }
    class collaborator_controller {
        <<module>>
        +inviteCollaborator()
        +acceptInvitation()
        +updateCollaboratorRole()
        +removeCollaborator()
    }
    class discussion_controller {
        <<module>>
        +createDiscussionThread()
        +postDiscussionReply()
        +getPaperDiscussions()
    }
    class mention_service {
        <<module>>
        +extractMentions()
        +resolveMentionedUsers()
        +notifyMentionedUsers()
    }
    class notification_service {
        <<module>>
        +notifyMentions()
        +subscribeUserStream()
        +broadcastToUser()
        +getUserNotifications()
    }
    authorize ..> paper_controller : protects upload
    paper_controller ..> paper_service
    paper_controller ..> StorageService
    discussion_controller ..> mention_service
    mention_service ..> notification_service
    collaborator_controller ..> notification_service
```

### Class diagram B (tags, recommendations, citations)

```mermaid
classDiagram
    direction LR
    class paperTagAssignment_service {
        <<module>>
        +createAssignment()
        +listAssignmentsForPaper()
        +syncPaperTags()
        +deleteAssignment()
    }
    class tag_service {
        <<module>>
        +createTag()
        +getTagTree()
        +updateTag()
        +deleteTag()
    }
    class tagIntelligence_service {
        <<module>>
        +checkDuplicateTag()
        +consolidateTags()
        +searchPapersByHierarchicalTag()
    }
    class recommendation_service {
        <<module>>
        +getRecommendationsForPaper()
        +getRecommendationsForText()
        +calculateHierarchicalTagSimilarity()
        +calculateSemanticSimilarity()
    }
    class citation_service {
        <<module>>
        +getCitationGraph()
        +generateMockCitationGraph()
    }
    class tag_repository {
        <<module>>
    }
    class tagIntelligence_repository {
        <<module>>
    }
    class notification_service {
        <<module>>
    }
    tag_service ..> tag_repository
    recommendation_service ..> tag_repository : tag data
    tagIntelligence_service ..> tagIntelligence_repository
    paperTagAssignment_service ..> notification_service : tag changes
```

### Sequence diagram (upload a paper)

```mermaid
sequenceDiagram
    autonumber
    actor Researcher
    participant UI as Upload dialog
    participant API as paper routes
    participant C as paper.controller
    participant S as StorageService
    participant DB as PostgreSQL
    Researcher->>UI: choose PDF and enter details
    UI->>API: POST /api/papers/upload
    API->>API: authenticate and check upload permission
    API->>C: uploadPaper()
    alt not a PDF, too large or invalid details
        C-->>UI: 415 / 413 / 400
    else valid
        C->>S: uploadFile()
        C->>DB: save paper and pending extraction job
        C-->>UI: 201 paper and job
    end
```

### Sequence diagram (invite a collaborator)

```mermaid
sequenceDiagram
    autonumber
    actor Owner
    participant API as collaborator.controller
    participant DB as PostgreSQL
    participant N as notification.service
    actor Invitee
    Owner->>API: invite by email with permission
    API->>DB: save pending invitation
    API->>N: notify invitee if registered
    API-->>Owner: 201
    Invitee->>API: accept invitation
    API->>DB: check invited email and expiry
    API->>DB: add collaborator
    API-->>Invitee: 200 permission granted
```

### Sequence diagram (discussion with a mention)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant API as discussion.controller
    participant M as mention.service
    participant DB as PostgreSQL
    participant N as notification.service
    actor Mentioned
    User->>API: post message containing @name
    API->>M: resolve mentioned users
    API->>DB: save thread and message
    API->>M: notifyMentionedUsers()
    M->>N: create notification
    N->>DB: save notification
    N-->>Mentioned: live event if connected
    API-->>User: 201
```

### Sequence diagram (duplicate tag check)

```mermaid
sequenceDiagram
    autonumber
    actor Researcher
    participant API as tagIntelligence.controller
    participant S as tagIntelligence.service
    participant DB as PostgreSQL
    Researcher->>API: POST /api/tags/check-duplicate
    API->>S: checkDuplicateTag()
    S->>DB: look up cached result
    alt cached
        DB-->>S: earlier result
    else not cached
        S->>DB: load candidate tags
        S->>S: compare text similarity
        opt borderline score
            S->>S: extra word-overlap check
        end
    end
    S-->>API: duplicate decision and recommendation
    API-->>Researcher: reuse, merge or create tag
```

*Note: the code names the extra check a semantic AI evaluation, but it is a local word-overlap calculation. It does not call an external AI service.*

### Sequence diagram (recommendations and citation graph)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Web application
    participant R as recommendation.service
    participant C as citation.service
    participant DB as PostgreSQL
    User->>UI: view related work
    UI->>R: GET /api/recommendations/papers/:id
    R->>DB: paper, tags, sections and candidates
    R->>R: score tag similarity and text similarity
    R-->>UI: ranked papers
    User->>UI: open citation graph
    UI->>C: GET /api/papers/:id/citation-graph
    C->>DB: citation links
    alt citation data exists
        C-->>UI: real nodes and links
    else no citation data
        C-->>UI: sample graph flagged as mock
    end
```

---

## Sprint 4 — Monitoring and Asset Extraction Foundation

| Work | Members |
| :--- | :--- |
| Frontend and PDF viewer fixes (#33, #34, #35) | Shyam Ramani |
| System-administrator monitoring dashboard, frontend updates (#24, #32) | Om Patel |
| FR-09 foundation: asset extraction pipeline (#36) | Het Prajapati |

### Class diagram

```mermaid
classDiagram
    direction LR
    class adminMonitoring_controller {
        <<module>>
        +getOverview()
        +getStorage()
        +getRedis()
        +getGenAI()
    }
    class storageMonitor_service {
        <<module>>
        +getStorageMetrics()
    }
    class redisMonitor_service {
        <<module>>
        +probeRedisServer()
        +getRedisQueueMetrics()
    }
    class genaiUsage_service {
        <<module>>
        +recordUsage()
        +getGenAIMetrics()
    }
    class ExtractionSupervisor {
        +start()
        +stop()
        -_runPollLoop()
        -_executeJob(job)
    }
    class extractionJobProcessor {
        <<module>>
        +processExtractionJob()
    }
    class extractionJob_repository {
        <<module>>
        +createExtractionJob()
        +claimNextJob()
        +renewLease()
        +completeJob()
        +failJob()
    }
    class LeaseHeartbeat {
        +start()
        +pulse()
        +stop()
    }
    class extractionWorkerThread {
        <<worker thread>>
        +executeExtraction()
    }
    adminMonitoring_controller ..> storageMonitor_service
    adminMonitoring_controller ..> redisMonitor_service
    adminMonitoring_controller ..> genaiUsage_service
    ExtractionSupervisor ..> extractionJob_repository : claims
    ExtractionSupervisor ..> extractionJobProcessor : runs
    extractionJobProcessor *-- LeaseHeartbeat
    extractionJobProcessor ..> extractionWorkerThread : starts
```

### Sequence diagram (administrator monitoring)

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant UI as Monitoring dashboard
    participant API as adminMonitoring.controller
    participant S as Monitoring services
    participant DB as PostgreSQL
    Admin->>UI: open dashboard
    UI->>API: GET /api/admin/monitoring/overview
    alt not a system administrator
        API-->>UI: 403
    else administrator
        API->>S: storage, Redis and AI usage
        S->>DB: aggregate queries
        S-->>API: metrics
        API-->>UI: overview
    end
```

### Sequence diagram (claim and start an extraction job)

```mermaid
sequenceDiagram
    autonumber
    participant Sup as ExtractionSupervisor
    participant Repo as extractionJob.repository
    participant P as extractionJobProcessor
    participant HB as LeaseHeartbeat
    participant W as Worker thread
    loop while running
        Sup->>Repo: claimNextJob()
        alt job available
            Repo-->>Sup: job with lease token
            Sup->>P: processExtractionJob()
            P->>HB: start()
            P->>W: start with PDF path
        else no job
            Sup->>Sup: wait and poll again
        end
    end
```

---

## Sprint 5 — Reader, Summaries, Messaging and Researchers

| Work | Members |
| :--- | :--- |
| Explorer stabilisation, PDF.js worker fix (#47, #57) | Shyam Ramani |
| FR-31 direct messaging, FR-32 messaging groups (#37, #41) | Bhavi Rana |
| FR-08 summary integration, FR-20 research exports (#53, #56) | Dhruv Sodvadiya |
| FR-33, FR-34 group discovery, join rules, group messaging (#40) | Krishna Solanki |
| FR-15 split-pane reader, FR-37, FR-38 researcher search and profile (#54, #58, #59) | Kush Solanki |
| FR-36, FR-39 summary PDF and publications, FR-21 admin monitoring (#39, #55) | Vikas Soni |

### Class diagram A (reader, summaries, export)

```mermaid
classDiagram
    direction LR
    class ResearchWorkspace {
        <<React component>>
    }
    class PdfReader {
        <<React component>>
    }
    class MarkdownMathRenderer {
        <<React component>>
    }
    class summary_controller {
        <<module>>
        +getSummary()
        +requestSummary()
    }
    class summaryWorker {
        <<module>>
        +reserveSummarySlot()
        +dispatchRequestedSummary()
        +createSummaryWorker()
    }
    class summary_service {
        <<module>>
        +readPaperPdf()
        +extractSources()
        +generateSummary()
        +validateSummary()
        +processSummaryJob()
    }
    class researchExport_service {
        <<module>>
        +createResearchExport()
        +toMarkdown()
        +toBibtex()
    }
    class RightSidebar {
        <<React component>>
    }
    class PaperDetailsPage {
        <<React page>>
    }
    class PaperSummaryModal {
        <<React component>>
    }
    class PaperExportModal {
        <<React component>>
    }
    ResearchWorkspace *-- PdfReader
    ResearchWorkspace *-- RightSidebar
    RightSidebar ..> MarkdownMathRenderer : notes
    PaperDetailsPage *-- PaperSummaryModal
    PaperDetailsPage *-- PaperExportModal
    PaperSummaryModal ..> summary_controller : HTTP
    PaperExportModal ..> researchExport_service : HTTP
    summary_controller ..> summaryWorker
    summaryWorker ..> summary_service
```

### Class diagram B (messaging, groups, researchers)

```mermaid
classDiagram
    direction LR
    class chatRequest_service {
        <<module>>
        +sendChatRequestService()
        +acceptChatRequestService()
        +declineChatRequestService()
    }
    class directMessage_service {
        <<module>>
        +initiateOrGetDirectConversation()
        +listUserConversations()
        +getConversationHistory()
        +sendMessage()
    }
    class group_service {
        <<module>>
        +createMessagingGroup()
        +joinGroup()
        +reviewJoinRequest()
        +leaveGroup()
        +sendGroupMessage()
    }
    class researcherProfile_service {
        <<module>>
        +searchResearchersByName()
        +getResearcherPublicProfile()
    }
    class publicationDiscovery_service {
        <<module>>
        +discoverResearcherPublications()
        +getResearcherPublications()
    }
    chatRequest_service ..> directMessage_service : opens conversation
    class publicationDiscovery_repository {
        <<module>>
    }
    researcherProfile_service ..> publicationDiscovery_repository : publication data
    publicationDiscovery_service ..> publicationDiscovery_repository
```

### Sequence diagram (AI summary)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant UI as Summary dialog
    participant C as summary.controller
    participant W as summaryWorker
    participant S as summary.service
    participant DB as PostgreSQL
    participant AI as Gemini API
    User->>UI: choose summary type
    UI->>C: POST /api/papers/:paperId/summaries
    C->>DB: look for existing job
    alt already completed or processing
        C-->>UI: existing summary state
    else not configured or both slots busy
        C-->>UI: 503
    else new request
        C->>W: reserve slot
        C->>DB: reserve job
        C->>W: dispatchRequestedSummary()
        C-->>UI: 202
        W->>S: processSummaryJob()
        S->>S: read PDF and extract passages
        S->>AI: generate structured sections
        AI-->>S: result
        S->>S: validateSummary()
        S->>DB: save summary
    end
    loop until completed or failed
        UI->>C: GET summary state
        C-->>UI: status and sections
    end
```

### Sequence diagram (chat request and direct message)

```mermaid
sequenceDiagram
    autonumber
    actor Sender
    participant API as Direct message API
    participant DB as PostgreSQL
    actor Recipient
    Sender->>API: send chat request
    API->>DB: save pending request
    Recipient->>API: accept request
    API->>DB: create direct conversation
    Sender->>API: send message
    API->>DB: check participant and save message
    Recipient->>API: fetch messages (polling)
    API-->>Recipient: conversation history
```

### Sequence diagram (join a group, backend only)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant API as group.controller
    participant S as group.service
    participant DB as PostgreSQL
    actor Admin as Group admin
    User->>API: POST /api/groups/:id/join
    API->>S: joinGroup()
    alt public group
        S->>DB: add as member
        API-->>User: joined
    else private group
        S->>DB: save pending request
        API-->>User: waiting for approval
        Admin->>API: approve or reject
        API->>S: reviewJoinRequest()
        S->>DB: update membership
    end
```

*Note: group messaging is implemented in the backend. No screen reachable from the current web application leads to it.*

---

## Sprint 6 — Access Control, Extraction Completion, Visibility and Sharing

| Work | Members |
| :--- | :--- |
| Ownership authorisation, research workspace, student read-only view, notification workflows (#63, #64) | Shyam Ramani |
| FR-09 completion: PDF asset extraction (#69) | Het Prajapati |
| FR-26 public feed, FR-30 private-post permissions, docs (#62, #66, #67, #68) | Dhruv Sodvadiya |
| FR-23 suggest new tags, FR-29 post sharing, FR-41 publication verification (#65, #70, #71) | Muktik Patel |
| FR-25 account and post visibility (#61) | Vikas Soni |

### Class diagram A (access control and extraction)

```mermaid
classDiagram
    direction LR
    class paperAccess {
        <<module middleware>>
        +requirePaperView
        +requirePaperAnnotate
        +requirePaperEdit
        +requirePaperOwner
    }
    class paperPermission_service {
        <<module>>
        +resolveEffectivePaperPermission()
        +checkPaperAccess()
    }
    class paperAsset_service {
        <<module>>
        +getExtractionStatus()
        +requestExtraction()
        +getActiveAssets()
        +getAssetBinary()
    }
    class atomicPersistence {
        <<module>>
        +commitExtractionJobTransaction()
        +promoteStagedAsset()
        +rollbackPromotedFiles()
    }
    class orphanRecoveryManager {
        <<module>>
        +runOrphanRecoverySweep()
    }
    class AssetSection {
        <<React component>>
    }
    AssetSection ..> paperAsset_service : HTTP
    paperAccess ..> paperAsset_service : protects
    paperPermission_service ..> paperAccess : same permission levels
    orphanRecoveryManager ..> atomicPersistence : cleans leftovers
```

### Class diagram B (posts, visibility, tag suggestions, publication review)

```mermaid
classDiagram
    direction LR
    class publicFeed_service {
        <<module>>
        +createPublicFeedService()
        +validatePublicFeedQuery()
        +toPublicPost()
    }
    class privatePost_controller {
        <<module>>
        +listAccessiblePosts()
        +editAccessiblePost()
        +grantPostPermission()
        +revokePostPermission()
    }
    class postShare_controller {
        <<module>>
        +getShareLink()
        +resolveShareLink()
        +shareToPlatform()
        +getPostPreview()
    }
    class post_service {
        <<module>>
        +createPostService()
        +updatePostService()
        +updateUserAccountTypeService()
    }
    class tagSuggestion_service {
        <<module>>
        +generateSuggestionsForPaper()
        +acceptSuggestion()
        +rejectSuggestion()
    }
    class publicationDiscovery_service {
        <<module>>
        +reviewResearcherPublication()
    }
    class privatePost_service {
        <<module>>
        +createPrivatePostService()
    }
    class postShare_service {
        <<module>>
        +createPostShareService()
    }
    privatePost_controller ..> privatePost_service
    postShare_controller ..> postShare_service
```

### Sequence diagram (extract and view figures and tables)

```mermaid
sequenceDiagram
    autonumber
    participant P as extractionJobProcessor
    participant W as Worker thread
    participant A as atomicPersistence
    participant DB as PostgreSQL
    participant API as paperAsset API
    participant UI as AssetSection
    P->>W: analyse PDF
    W->>W: detect captions, crop figures and tables
    W-->>P: staged images
    P->>A: commitExtractionJobTransaction()
    A->>DB: save assets and mark job completed
    loop while pending or processing
        UI->>API: extraction status
        API-->>UI: status
    end
    UI->>API: list assets
    API->>API: require VIEW permission
    API-->>UI: figures and tables
```

### Sequence diagram (share a post by link)

```mermaid
sequenceDiagram
    autonumber
    actor Owner
    participant API as postShare.controller
    participant DB as PostgreSQL
    actor Viewer
    Owner->>API: get share link
    API->>DB: check post and access
    API-->>Owner: link with share token
    Viewer->>API: open link
    API->>DB: find post by token
    alt public post
        API-->>Viewer: post
    else private and viewer permitted
        API-->>Viewer: post
    else not permitted
        API-->>Viewer: 401 or 403
    end
```

### Sequence diagram (suggest and approve new tags)

```mermaid
sequenceDiagram
    autonumber
    actor Researcher
    participant API as tagSuggestion.controller
    participant S as tagSuggestion.service
    participant DB as PostgreSQL
    Researcher->>API: generate suggestions for a paper
    API->>S: generateSuggestionsForPaper()
    S->>DB: save pending suggestions
    API-->>Researcher: list of suggestions
    alt accept
        Researcher->>API: accept with visibility
        API->>S: acceptSuggestion()
        S->>DB: create or reuse tag and assign
    else reject
        Researcher->>API: reject
        API->>S: rejectSuggestion()
        S->>DB: mark rejected
    end
```

---

## Sprint 7 — Sign-in Update, AI Tags, Interactions and Publications

| Work | Members |
| :--- | :--- |
| Google OAuth login and registration (#72) | Bhavi Rana |
| FR-22 AI hierarchical tag suggestions (#73) | Bhavi Rana |
| FR-27 likes, FR-28 comments (#74, #75) | Bhavi Rana |
| FR-35 summary PDF export, FR-40 publication deduplication (#76, #77) | Bhavi Rana |

*The Google sign-in sequence is shown under Sprint 2.*

### Class diagram

```mermaid
classDiagram
    direction LR
    class aiTagSuggestion_service {
        <<module>>
        +suggestTagsForPaper()
        +scoreTagsDeterministically()
        +validateAndEnrichSuggestions()
    }
    class postLike_service {
        <<module>>
        +likePostService()
        +unlikePostService()
        +getPostLikeStatusService()
    }
    class postComment_service {
        <<module>>
        +listPostCommentsService()
        +createPostCommentService()
        +deletePostCommentService()
    }
    class summaryExport_controller {
        <<module>>
        +exportSummaryPdf()
    }
    class summaryPdfExport_service {
        <<module>>
        +exportPaperSummaryPdf()
    }
    class publicationDeduplication_service {
        <<module>>
        +checkPublicationDuplicates()
        +classifyPublicationPair()
        +normalizeDoi()
        +normalizeTitle()
    }
    summaryExport_controller ..> summaryPdfExport_service
```

### Sequence diagram (AI tag suggestions)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant API as paper-tags API
    participant S as aiTagSuggestion.service
    participant DB as PostgreSQL
    participant AI as Gemini API
    User->>API: POST /api/paper-tags/paper/:paperId/suggest
    API->>S: suggestTagsForPaper()
    S->>DB: paper text and existing tags
    alt AI available
        S->>AI: suggest tags
        AI-->>S: suggestions
    else AI not available
        S->>S: keyword scoring
    end
    S->>S: validate and add hierarchy
    API-->>User: suggested tags
```

### Sequence diagram (like and comment on a post)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant API as posts API
    participant DB as PostgreSQL
    User->>API: POST /api/posts/:postId/like
    API->>DB: check access and save like
    API-->>User: like state
    User->>API: POST /api/posts/:postId/comments
    alt no access or invalid content
        API-->>User: 400 / 403 / 404
    else allowed
        API->>DB: save comment and update count
        API-->>User: 201 comment
    end
```

### Sequence diagram (summary PDF export and duplicate check)

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant API as Backend
    participant PDF as summaryPdfExport.service
    participant Dup as publicationDeduplication.service
    participant DB as PostgreSQL
    User->>API: GET /api/papers/:id/export/summary-pdf
    API->>API: require VIEW permission
    API->>PDF: exportPaperSummaryPdf()
    PDF->>DB: paper and saved summary
    PDF-->>User: PDF file
    User->>API: POST /api/papers/check-duplicates
    API->>Dup: checkPublicationDuplicates()
    Dup->>DB: accessible papers and external publications
    Dup->>Dup: compare DOI, arXiv ID, title and authors
    Dup-->>User: classification and matches
```

---

## Sprint 8 — CI/CD, Deployment and Final Fixes

| Work | Members |
| :--- | :--- |
| CI/CD pipeline; Cloudflare R2 storage, later reverted (#79, #80, #84, #86) | Shyam Ramani |
| Gmail API, ImageKit storage, Vercel deployment, fixes and refactors (#81–#83, #85, #87–#100) | Om Patel, assisted by Het Prajapati |

### Class diagram (email and storage)

```mermaid
classDiagram
    direction LR
    class emailService {
        <<module utils/emailService.js>>
        +getGmailAccessToken()
        +sendEmail()
        +sendEmailVerificationEmail()
        +sendPasswordResetEmail()
    }
    class StorageService {
        +init()
        +uploadFile()
        +getFileStream()
        +getSignedDownloadUrl()
        +deleteFile()
    }
    class LocalStorageDriver
    class ImageKitStorageDriver
    class S3StorageDriver
    class GmailAPI {
        <<external>>
    }
    class ImageKit {
        <<external>>
    }
    StorageService o-- LocalStorageDriver
    StorageService o-- ImageKitStorageDriver
    StorageService o-- S3StorageDriver
    emailService --> GmailAPI : HTTPS
    ImageKitStorageDriver --> ImageKit : HTTPS
```

### Sequence diagram (CI and CD pipeline)

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Developer
    participant GH as GitHub
    participant CI as CI workflow
    participant CD as CD workflow
    participant Host as Hosting and database
    Dev->>GH: pull request or push
    GH->>CI: start
    CI->>CI: lint, build, syntax checks, migrations, backend tests
    alt CI fails
        CI-->>Dev: failed
    else CI succeeds on main
        CI->>CD: trigger
        CD->>CD: build artifacts
        CD->>Host: deploy staging, migrate, deploy production
        CD->>Host: health check
        Note over CD,Host: steps are skipped when their secrets are not configured
    end
```

### Deployment diagram (Vercel, root `vercel.json`)

```mermaid
flowchart LR
    Browser["Web browser"]
    subgraph Vercel["Vercel project"]
        FE["frontend service<br/>React build"]
        BE["backend service<br/>Express app (serverless)"]
    end
    DB[("PostgreSQL")]
    IK["ImageKit<br/>PDF storage"]
    Gmail["Gmail API"]
    Google["Google OAuth"]
    Gemini["Gemini API"]
    Ext["arXiv and Crossref"]
    Browser -->|HTTPS| FE
    Browser -->|"/api and /health"| BE
    BE --> DB
    BE --> IK
    BE --> Gmail
    BE --> Google
    BE --> Gemini
    BE --> Ext
```

Notes for the report:
- In the serverless deployment the long-running extraction supervisor and summary worker are not started. Jobs are processed during requests.
- The repository's CD workflow also targets Render for the backend. State the arrangement that your live site actually uses.
