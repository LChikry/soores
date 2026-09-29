# Project Requirement Document

## 1. Functional Requirements

### 1.1 Visitor

- **Browsing and search**
  - **FR-VIS-01 [M]** The system shall allow visitors to browse topics and view the top-ranked learning paths of each topic without an account.
  - **FR-VIS-02 [M]** The system shall allow visitors to search learning paths and resources by keyword.
  - **FR-VIS-03 [M]** The system shall allow visitors to filter results by:
    - topic;
    - level (beginner, intermediate, advanced);
    - content language;
    - estimated duration;
    - content type;
    - provider.
  - **FR-VIS-04 [S]** The system shall allow visitors to sort results by ranking score, average rating, newest and most saved.
- **Viewing content**
  - **FR-VIS-05 [M]** The system shall display a learning path's details:
    - title, description, author, topic, level and language;
    - estimated total duration;
    - ordered sections and resources;
    - ranking score, rating and reviews.
  - **FR-VIS-06 [M]** The system shall display each resource's metadata (title, provider, thumbnail, duration, language, link status), and open the resource on the provider's site, or in an embedded player where the provider allows it.
  - **FR-VIS-07 [S]** The system shall display an author's public profile with their published paths and reputation.
- **General**
  - **FR-VIS-08 [M]** The system shall allow visitors to switch the interface language between English, French and Arabic.
  - **FR-VIS-09 [M]** The system shall prompt visitors to sign in or register when they attempt an action that requires an account (vote, rate, save, create).
  - **FR-VIS-10 [S]** The system shall allow visitors to share a learning path through its public URL or social media share buttons.

### 1.2 Registered User

These requirements apply to every authenticated user, including authors, reviewers, moderators and administrators.

- **Account and authentication**
  - **FR-USR-01 [M]** The system shall allow a visitor to register with an email address and password, with email verification.
  - **FR-USR-02 [M]** The system shall allow a visitor to register and sign in with a Google or social media account.
  - **FR-USR-03 [M]** The system shall allow a user to sign out, and to sign out of all devices.
  - **FR-USR-04 [M]** The system shall allow a user to reset a forgotten password through a time-limited email link.
  - **FR-USR-05 [S]** The system shall allow a user to enable two-factor authentication.
- **Profile and personal space**
  - **FR-USR-06 [M]** The system shall allow a user to manage their profile: display name, avatar, short bio, preferred content languages and topics of interest.
  - **FR-USR-07 [M]** The system shall allow a user to save learning paths to a personal library and view the library.
  - **FR-USR-08 [S]** The system shall allow a user to follow topics and authors.
- **Reporting and notifications**
  - **FR-USR-09 [M]** The system shall allow a user to report a learning path, resource, review or user, selecting one of these reasons:
    - inappropriate content;
    - broken link;
    - no longer free;
    - malicious or phishing link;
    - spam;
    - misleading information.
  - **FR-USR-10 [S]** The system shall notify users (in-app and by email) about activity relevant to them, and let them configure notification preferences. Notifications cover:
    - new paths from followed topics or authors;
    - updates to saved paths;
    - the outcome of their reports.
- **Personal data rights**
  - **FR-USR-11 [M]** The system shall allow a user to download their personal data and to delete their account.

### 1.3 Author

- **Creating a learning path**
  - **FR-AUT-01 [M]** The system shall allow an author to create a learning path with a title, description, topic, tags, level, language, learning objectives and prerequisites.
  - **FR-AUT-02 [M]** The system shall allow an author to add a resource or course by pasting its URL, with metadata filled in automatically (see FR-SYS-01).
  - **FR-AUT-03 [M]** The system shall allow an author to organize resources into ordered sections, reorder them, and add a short note to each resource explaining why it is included.
  - **FR-AUT-04 [S]** The system shall allow an author to edit the automatically retrieved title and description of a resource within their path.
  - **FR-AUT-05 [C]** The system shall allow an author to fork another author's published path as a starting point, with visible attribution to the original.
  - **FR-AUT-06 [S]** The system shall allow an author to propose a new topic or tag, subject to moderator approval.
- **Publishing**
  - **FR-AUT-07 [M]** The system shall allow an author to save a path as a draft and publish it when ready.
  - **FR-AUT-08 [M]** The system shall only publish a path that:
    1. contains at least three resources; and
    2. has all its resources validated (free access and safety checks).
- **Maintaining published paths**
  - **FR-AUT-09 [S]** The system shall allow an author to edit a published path, keep a version history, and notify users who saved the path of significant changes.
  - **FR-AUT-10 [M]** The system shall allow an author to unpublish, archive or delete their own paths.
  - **FR-AUT-11 [M]** The system shall notify an author when a resource in their path is flagged as broken, no longer free or unsafe, and allow them to replace it.
- **Feedback and statistics**
  - **FR-AUT-12 [S]** The system shall show an author statistics for each of their paths: views, saves, votes, average rating and rank within its topic.
  - **FR-AUT-13 [C]** The system shall allow an author to reply publicly to reviews of their paths.

### 1.4 Reviewer

- **Voting and rating**
  - **FR-REV-01 [M]** The system shall allow a reviewer to upvote or downvote a learning path, limited to one vote per path, which they can change or withdraw.
  - **FR-REV-02 [M]** The system shall allow a reviewer to rate a learning path from 1 to 5 stars with an optional written review, limited to one editable review per path.
  - **FR-REV-03 [S]** The system shall allow a reviewer to mark an individual resource within a path as helpful or not helpful.
  - **FR-REV-04 [C]** The system shall allow a reviewer to indicate, when writing a review, whether they completed the path, and display this on the review.
  - **FR-REV-05 [C]** The system shall allow a reviewer to mark other users' reviews as helpful.
- **Restrictions**
  - **FR-REV-06 [M]** The system shall prevent a reviewer from voting on or rating their own paths.
  - **FR-REV-07 [M]** The system shall only grant voting and rating rights to accounts that meet configurable eligibility rules:
    - verified email;
    - minimum account age;
    - minimum activity on the platform.

### 1.5 Moderator

- **Moderation queue**
  - **FR-MOD-01 [M]** The system shall provide moderators with a queue of user reports and automatically flagged items, sorted by severity and age. Flagged items include:
    - unsafe links;
    - suspected vote manipulation;
    - dead links.
  - **FR-MOD-02 [M]** The system shall show each queued item with its context: report reasons, number of reports, and the history of the reporter and the author.
- **Content actions**
  - **FR-MOD-03 [M]** The system shall allow a moderator to act on an item by one of the following:
    - dismiss the report;
    - edit the metadata;
    - hide the item;
    - remove the item;
    - request changes from the author.
  - **FR-MOD-04 [S]** The system shall allow a moderator to approve or reject proposed topics and tags, and to merge duplicate topics or resources.
- **Vote integrity and user actions**
  - **FR-MOD-05 [M]** The system shall allow a moderator to review suspected vote manipulation, invalidate fraudulent votes, and trigger a recalculation of the affected rankings.
  - **FR-MOD-06 [M]** The system shall allow a moderator to warn a user, suspend specific rights (e.g., voting) for a set period, or ban an account, recording the reason.
  - **FR-MOD-07 [S]** The system shall notify affected users of moderation decisions with the reason, and allow one appeal per decision.

### 1.6 Administrator

- **Users and roles**
  - **FR-ADM-01 [M]** The system shall allow an administrator to manage user accounts and assign or revoke the Moderator and Administrator roles.
- **Platform configuration**
  - **FR-ADM-02 [M]** The system shall allow an administrator to configure, without redeployment:
    - ranking parameters (vote weights, reputation weighting, time decay);
    - voting eligibility rules.
  - **FR-ADM-03 [M]** The system shall allow an administrator to manage supported content providers:
    - enable or disable a provider;
    - set API credentials and quotas;
    - maintain allowlists and blocklists of domains.
  - **FR-ADM-04 [M]** The system shall allow an administrator to manage the topic taxonomy.
  - **FR-ADM-05 [S]** The system shall allow an administrator to manage interface languages and translations.
  - **FR-ADM-06 [C]** The system shall allow an administrator to publish platform-wide announcements.
- **Monitoring and auditing**
  - **FR-ADM-07 [S]** The system shall provide an administrator dashboard showing:
    - total and active users;
    - contributions;
    - reports and moderation throughput;
    - link health;
    - external API quota usage.
  - **FR-ADM-08 [M]** The system shall allow an administrator to view and export the audit log of moderator and administrator actions.

### 1.7 System (Automated)

- **Resource intake**
  - **FR-SYS-01 [M]** When a URL is submitted, the system shall identify its provider and retrieve its metadata (title, thumbnail, duration, language, channel or author, publication date):
    1. through the provider's API when available;
    2. otherwise through oEmbed or Open Graph data.
  - **FR-SYS-02 [M]** The system shall normalize submitted URLs, detect duplicates, and reuse a single resource record across all paths that reference it.
  - **FR-SYS-03 [M]** The system shall verify that a submitted resource is freely accessible, and reject or flag resources from blocklisted domains or detected as paywalled.
  - **FR-SYS-04 [M]** The system shall check every submitted URL against the URL reputation service before accepting it, block malicious or phishing links, and re-check published links periodically.
- **Ranking and reputation**
  - **FR-SYS-05 [M]** The system shall compute a ranking score for each learning path within its topic from reputation-weighted votes, ratings and recency, and update rankings asynchronously as new votes arrive.
  - **FR-SYS-06 [M]** The system shall compute and maintain each user's reputation from how their contributions are received and how reliable their voting history is.
  - **FR-SYS-07 [M]** The system shall detect likely vote manipulation and respond to it.
    - Signals to detect:
      - bot-like behavior;
      - fake or newly created accounts;
      - coordinated voting rings;
      - abnormal bursts of votes.
    - Responses:
      - reduce the weight of suspicious votes;
      - challenge suspicious activity with a CAPTCHA;
      - flag the case to moderators.
- **Catalogue health**
  - **FR-SYS-08 [M]** The system shall periodically check the health of every resource link.
    - Frequency: daily for top-ranked paths; at least weekly for all others.
    - Detects: broken, removed, private or no-longer-free resources.
    - Actions: notify the author, then hide the resource after a configurable grace period.
  - **FR-SYS-09 [S]** The system shall periodically refresh resource metadata (thumbnail, title, duration).
  - **FR-SYS-10 [S]** The system shall compute the estimated total duration of each learning path from its resources.
- **Supporting services**
  - **FR-SYS-11 [M]** The system shall index paths and resources for full-text search in all supported languages, including Arabic.
  - **FR-SYS-12 [S]** The system shall deliver in-app and email notifications.
  - **FR-SYS-13 [M]** The system shall record security-relevant events and all moderator and administrator actions in an audit log.

---

## 2. Non-Functional Requirements

### 2.1 Security

- **Access control and authentication**
  - **NFR-SEC-01 [M]** Every operation shall be authorized on the server against the user's role (role-based access control, least privilege).
  - **NFR-SEC-02 [M]** Passwords shall be stored only as salted hashes using a strong adaptive algorithm (Argon2id or bcrypt).
  - **NFR-SEC-03 [M]** Third-party sign-in shall use OAuth 2.0 / OpenID Connect; the platform shall never receive or store third-party passwords.
  - **NFR-SEC-04 [M]** Two-factor authentication shall be mandatory for moderators and administrators.
  - **NFR-SEC-05 [M]** Rate limiting shall apply to sign-in, registration, voting, reporting and content submission; an account shall be temporarily locked after 5 consecutive failed sign-in attempts.
- **Data protection**
  - **NFR-SEC-06 [M]** All communication shall use HTTPS (TLS 1.2 or higher) with HSTS enabled.
  - **NFR-SEC-07 [M]** Personal data and backups shall be encrypted at rest.
  - **NFR-SEC-08 [M]** API keys and secrets shall be kept in a secrets manager, never in source code.
  - **NFR-SEC-09 [M]** The platform shall comply with Law 09-08 and the GDPR:
    - explicit consent;
    - a published privacy policy;
    - personal-data export on request;
    - account deletion within 30 days of a request.
- **Application and content integrity**
  - **NFR-SEC-10 [M]** The platform shall be protected against the OWASP Top 10 risks (injection, XSS, CSRF, broken access control, etc.), and all user-generated text shall be sanitized.
  - **NFR-SEC-11 [M]** Each account shall count at most once per vote; votes shall be kept in an append-only log so fraudulent votes can be invalidated retroactively without losing data.
  - **NFR-SEC-12 [M]** No URL shall be published before passing the safety check; outbound links shall open with `rel="noopener noreferrer"`.
  - **NFR-SEC-13 [S]** Audit logs shall be tamper-evident and retained for at least 12 months.
- **Availability and recovery**
  - **NFR-SEC-14 [S]** The platform shall reach 99.9% monthly uptime, have no single point of failure in production, and be protected against DDoS attacks at the network edge.
  - **NFR-SEC-15 [S]** Data shall be backed up daily:
    - recovery point objective (RPO): 24 hours;
    - recovery time objective (RTO): 4 hours.

### 2.2 Performance

- **Server response times** (95th percentile, nominal load)
  - **NFR-PRF-01 [M]** Browsing requests: ≤ 300 ms.
  - **NFR-PRF-02 [M]** Top-ranked paths of a topic, with their metadata: ≤ 200 ms.
  - **NFR-PRF-03 [M]** Search requests, including filters: ≤ 500 ms.
- **Worldwide delivery**
  - **NFR-PRF-04 [S]** Pages shall reach Largest Contentful Paint in ≤ 2.5 s on a 4G mobile connection for 75% of page loads, in every served region.
  - **NFR-PRF-05 [S]** Static assets and thumbnails shall be served through a CDN with edge locations covering Africa, Europe, the Americas and Asia.
- **Interactive operations**
  - **NFR-PRF-06 [S]** Metadata for a pasted URL shall be displayed within 3 s at the 95th percentile; if a provider is slower, the author can continue and the metadata is filled in asynchronously.
  - **NFR-PRF-07 [M]** A vote shall be acknowledged to the user within 200 ms and reflected in the rankings within 5 minutes.

### 2.3 Scalability

- **Growth and load**
  - **NFR-SCL-01 [M]** The platform shall scale from 1,000 to over 1,000,000 registered users and 10,000 concurrent users while meeting the performance targets, by adding nodes (horizontal scaling) rather than changing code.
  - **NFR-SCL-02 [S]** The platform shall absorb traffic spikes of 10× nominal load (e.g., a trending topic) for at least one hour, using automatic scaling.
- **Design constraints for scale**
  - **NFR-SCL-03 [M]** The application tier shall be stateless, so any instance can serve any request.
  - **NFR-SCL-04 [M]** The read-heavy workload shall be served from caches and database read replicas; write bursts (e.g., votes) shall be absorbed through a queue without data loss.
  - **NFR-SCL-05 [M]** Background jobs (link checks, metadata refresh, ranking) shall scale independently and shall not degrade user-facing response times.
  - **NFR-SCL-06 [M]** Calls to external APIs shall stay within provider quotas (e.g., the YouTube Data API daily quota) through caching and batching.

### 2.4 Extensibility

- **NFR-EXT-01 [M]** Adding a new content provider shall require only a new provider integration module and configuration, with no change to core modules.
- **NFR-EXT-02 [S]** The ranking algorithm shall be replaceable or tunable without affecting other features.
- **NFR-EXT-03 [M]** The system shall be modular so future features can be added as new modules with minimal impact on existing ones, for example:
  - a recommendation engine;
  - progress tracking;
  - certificates;
  - organization spaces.
- **NFR-EXT-04 [S]** Adding a new interface language shall require only translation files, with no code change.
- **NFR-EXT-05 [S]** All functionality shall be exposed through a versioned API, so new clients (e.g., native mobile apps) can be added later.

### 2.5 Accessibility

- **NFR-ACC-01 [M]** The interface shall be responsive from 320 px to 2560 px wide, and support the latest two versions of Chrome, Firefox, Safari and Edge on desktop and mobile.
- **NFR-ACC-02 [M]** The interface shall be available in English, French and Arabic, with:
  - a full right-to-left layout for Arabic;
  - locale-aware formatting of dates and numbers.
- **NFR-ACC-03 [S]** The interface shall conform to WCAG 2.1 level AA, including:
  - full keyboard navigation;
  - screen-reader labels;
  - a minimum 2.5:1 text contrast ratio;
  - alternative text for images.
- **NFR-ACC-04 [S]** Pages shall remain usable on low-bandwidth (3G) connections, with compressed, lazy-loaded images.

### 2.6 Interoperability

- **External integrations**
  - **NFR-INT-01 [M]** The platform shall integrate with the YouTube Data API, Coursera, and oEmbed / Open Graph endpoints to retrieve resource metadata.
  - **NFR-INT-02 [M]** When a provider API is unavailable or its quota is exhausted, submission shall still succeed using fallback metadata, and the system shall retry later.
  - **NFR-INT-03 [M]** Sign-in shall support Google and at least one social media identity provider via OAuth 2.0 / OpenID Connect.
- **Openness and standards**
  - **NFR-INT-04 [S]** The platform shall expose a documented RESTful JSON API (OpenAPI specification) giving read access to public paths and resources.
  - **NFR-INT-05 [S]** Public pages shall publish Open Graph and schema.org metadata, so shared links show rich previews and are indexed by search engines.
  - **NFR-INT-06 [M]** Data shall use standard formats: UTF-8 text, ISO 8601 dates and ISO 639 language codes.

### 2.7 Maintainability

- **Catalogue reliability**
  - **NFR-MNT-01 [M]** Automatic link health checks (FR-SYS-08) shall keep the share of broken links in top-ranked paths below 1%.
- **Code structure**
  - **NFR-MNT-02 [M]** The codebase shall be modular and loosely coupled; each module shall be testable and deployable independently.
  - **NFR-MNT-03 [M]** Changes to an external provider's API shall be confined to that provider's integration module.
  - **NFR-MNT-04 [S]** Operational settings (ranking weights, providers, thresholds) shall be changeable through configuration, without redeployment.
- **Delivery and operations**
  - **NFR-MNT-05 [S]** Automated tests shall cover at least 70% of core business logic and run on every change in a continuous integration pipeline.
  - **NFR-MNT-06 [S]** Deployments shall be automated with zero downtime and support rollback within 15 minutes.
  - **NFR-MNT-07 [M]** The platform shall provide centralized logging, monitoring and alerting on error rates, latency, queue backlog and external API quota usage.
  - **NFR-MNT-08 [S]** API and architecture documentation shall be kept up to date in the code repository.
