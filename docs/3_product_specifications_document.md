# Product Specifications Document

## Glossary

- **Subject:** a general theme category that a resource belongs to such as Technology, Chemistry, Physics, etc.
- **Content Types**
    - **Resource:** a single link to a content that exists on the internet (a video, article, playlist, etc).
    - **Guide:** a single resource that is extended and enhanced by extra notes, exercises, and supplemental materials.
    - **Path:** an ordered sequence of resources and/or guides, grouped into sections, curated by an author on one subject.
- **Resource Types:** is the nature of the resource, including and limited to: course, article, playlist, podcast, panel talk, tutorial, and exercise.
- **Course Level Scale:** a set of 5 levels that is used to determine which level the user should be to start a course and what level will reach after finishing the course.
    - **entry level:** 0: Newcomer, 1: Beginner, 2: Intermediate, 3: Competent, 4: Expert
    - **exit level:** 1: Beginner, 2: Intermediate, 3: Competent, 4: Expert
- **Prerequisites:** It states the topics needed to be master before start learning a resource, guide, or path. It is in the format of: Topic, min exit level, recommended resource/guide/path.
- **Vote & Review:** an up-vote or down-vote cast by a reviewer on a resource, guide, or a path with an optional review comment.
- **Ranking score:** the computed score for a resource, guide, or a path based on the votes received and other factors (vote weights, recency, etc)
- **Contributions:** Is any kind of content the users publish to community, including and limited to: resources, guides, paths, votes, and reviews.
- **Reputation score:** a per-user score reflecting the quality of a user's contributions and voting history; it weights their votes.
- **Host:** the external platform that hosts a resource (YouTube, Coursera, edX, a blog). The system retrieves the metadata of a resource from its host: through the host's API when one exists (e.g., YouTube Data API), otherwise through the oEmbed or Open Graph data of the resource's page.
- **Provider:** an organization or entity that provided and published the resource (Meta, Google, MIT, freeCodeCamp, etc)
- **Dead link:** a resource URL that no longer resolves, was removed or made private, or is no longer free.
- **Identity Providers:** Google and social media platforms used for sign-in (OAuth 2.0 / OpenID Connect).
- **URL Reputation Service:** classifies URLs as safe, malicious or phishing (e.g., Google Safe Browsing).
- **Actors Types** people and things that will act on the platform
    - **Visitor:** unauthenticated user who browses and searches public content.
    - **User:** authenticated user; inherits all Visitor capabilities. In addition, they can creates and maintains learning paths and resources, as well as voting and reviewing them
    - **Moderator:** trusted user who enforces the content policy and handles reports and suspected manipulation.
    - **Administrator:** manages roles and oversees moderators actions.
    - **System:** background processes for metadata retrieval, ranking, link health checks, manipulation detection and notifications.

## Functional Requirements

### 1 Visitor

These requirements apply as well to every other users.

When visiting the site unauthenticated, the unregistered user (i.e., visitor) shall have the following actions:

- **Browsing and search**
    - _FR-BRS-01_ Display the interface in their preferred language (e.g., English, French, Arabic, Chinese, etc)
    - _FR-BRS-02_ Display the interface in their preferred theme: dark or light
    - _FR-BRS-03_ Browse available resources, guides, and paths.
    - _FR-BRS-04_ View top-ranked resources, guides, and paths for each subject.
    - _FR-BRS-05_ Search for resources, guides, and paths by keywords.
    - _FR-BRS-06_ Filter search results by contents details.
    - _FR-BRS-07_ Sort search results by:
        - highest ranking;
        - newest created
        - newest published
        - longest duration
- **Content**
    - _FR-CNT-01_ View a resource, guide, or path's details and metadata.
    - _FR-CNT-02_ Display an author's public profile with the following information:
        - display name
        - avatar
        - username
        - short bio
        - social Media Links
        - joining date
        - reputation score
        - contributions
    - _FR-CNT-03_ Visitor shall be able to share any page through its public URL or social media share buttons.
- **Authentication**
    - _FR-OTH-01_ Visitors shall be prompted to sign in or sing up when they attempt an action that requires an account (vote, review, create).
    - _FR-OTH-02_ Visitor shall be allowed to sign in or sign up with their Google account (i.e., "Sign in with Google") or via email-based authentication

### 2 User

These requirements apply to every authenticated user, including authors, reviewers, moderators and administrators.

When the user is authenticate, they shall have the following actions:

- **Account & Profile**
    - _FR-ACP-01_ Manage their profile:
        - modify display name,
        - modify Avatar,
        - modify Username,
        - modify Short bio,
        - modify social media links
        - modify preferred interface's language.
        - modify preferred interface's theme
        - change their linked Google account or email with another.
    - _FR-ACP-02_ Sign out.
    - _FR-ACP-03_ Delete their account information, but can't **_batch delete_** their entire contributions, such as created content, review, etc.
- **Resource**
    - _FR-RES-01_ Create a resource via entering a link and confirming metadata. The resource is community-owned only.
        - Creator given metadata
            - contributor
            - subject
            - prerequisites
            - entry level
            - exit level
            - material purpose: breath and depth (comprehensive, all aspects included), breath (crash course), depth
        - Fetched metadata
            - title
            - description
            - thumbnail
            - instructors
            - host (platform)
            - provider
            - estimated duration
            - language
            - subtitles
            - resource type
            - last update date
            - link status
    - _FR-RES-02_ Submit a correction request to moderators to correct resource metadata.
- **Guide**
    - _FR-GUD-01_ Create a guide based on existing resources with all properties and added elements, otherwise a new identified resources is created automatically.
        - Specific ones
            - title
            - description
            - thumbnail
            - contributor
            - prerequisites
            - entry level
            - exit level
            - material purpose: breath and depth (comprehensive, all aspects included), breath (crash course), depth
            - created at
            - updated at
        - Aggregated ones
            - instructors
            - host (platform)
            - Provider
            - estimated duration
            - language
            - subtitles
            - resource type
            - oldest resource last updated at
            - newest resource last updated at
        - Quick pick of essential resources metadata;
    - _FR-GUD-02_ Fork an existing guide as starting bases to create a modified version of it, with original creator attribution.
    - _FR-GUD-03_ Propose a modification to a guide upon moderator approval, unless it was created in less than 24 hours.
    - _FR-GUD-04_ Deleting a guide upon moderator approval, unless it was created in less than 24 hours.
- **Path**
    - _FR-PTH-01_ Create a path with all properties.
        - Specific ones
            - fixed URL
            - title
            - description
            - thumbnail
            - contributors
            - subject
            - ranking score
            - reviews
            - prerequisites
            - entry level
            - exit level
            - material purpose: breath and depth (comprehensive, all aspects included), breath (crash course), depth
            - created at
            - updated at
        - Aggregated ones
            - instructors
            - hosts
            - providers
            - total estimated duration
            - languages
            - subtitles
            - resources types
            - oldest resource last updated at
            - newest resource last updated at
        - Quick pick of essential resources metadata;
    - _FR-PTH-02_ Fork another contributor published path as a starting bases to create a modified version of it, with original creator attribution.
    - _FR-PTH-03_ Add a resource or guide by pasting its URL (either external or internal URL), with metadata filled in automatically. No embedded paths are allowed.
    - _FR-PTH-04_ Confirm the automatically retrieved metadata of a resource if it is new to the platform.
    - _FR-PTH-05_ Organize resources into ordered sections, reorder them, and add elements (text, time range, alternative or supplementary resources, etc) to each resource.
    - _FR-PTH-06_ Propose a modification to a path upon moderator approval, unless it was created in less than 24 hours.
    - _FR-PTH-07_ Deleting a path upon moderator approval, unless it was created in less than 24 hours.
- **Voting and reviewing**
    - _FR-REV-01_ Up-vote or down-vote a resource, guide, or path once with an optional written review. Both can be changed or withdrawn.
    - _FR-REV-02_ Mark other users' reviews as helpful.
    - _FR-REV-03_ Can't vote or review their own contributions.
    - _FR-REV-04_ The system shall only grant voting and rating rights to accounts that meet configurable eligibility rules:
        - verified email;
        - minimum account age;
        - minimum activity on the platform.
- **Reporting**
    - _FR-RPT-01_ Report a resource, guide, or path by selecting one of these reasons:
        - inappropriate content;
        - no longer free;
        - misleading or incorrect content.
        - malicious or phishing link;
        - broken link;
    - _FR-RPT-02_ Report a review or vote by selecting one of these reasons:
        - inappropriate language;
        - bot or inhuman
    - _FR-RPT-03_ Report another user by selecting one of these reasons:
        - bot or inhuman
        - malicious actor
        - low-quality contributions
        - inappropriate behavior
        - misleading or malicious contributions

### 5. Moderator

When the user is authenticate and has a moderator role, they shall have the following actions:

- **Moderation queue**
    - _FR-MOD-01_ The system shall provide moderators with two queues: one for user and system reports and another for contributors requests, sorted by date.
    - _FR-MOD-02_ The system shall show each queued item with its context: report reasons, number of reports, and the information of the reporter and the author.
    - _FR-MOD-03_ The system shall allow a moderator to ban an account recording the reason.
    - _FR-MOD-04_ The system shall notify affected users of moderation decisions with the reason, and allow one appeal per decision.
- **Content actions**
    - _FR-MOD-05_ The system shall allow a moderator to act on a report item by one of the following with accompanied reason:
        - dismiss the report;
        - remove the reported contribution (resource, guide, path, review)
        - edit the reported resource;
        - ask changes from the author.
        - blacklist a resource
        - strike the contributor
        - strike the reporter
        - ban the contributor
        - ban the reporter
    - _FR-MOD-06_ The system shall allow a moderator to approve or reject proposed subjects, and to merge duplicate subjects.
    - _FR-MOD-07_ The system shall allow a moderator to manage resources (add, modify, delete, blacklist).
    - _FR-MOD-08_ The system shall allow a moderator to add and delete blacklisted hosts.

### 6 Administrator

- _FR-ADM-01_ The system shall allow an administrator to manage user accounts and assign or revoke the Moderator and Administrator roles.
- _FR-ADM-02_ The system shall allow an administrator to manage the subjects taxonomy.
- _FR-ADM-03_ The system shall provide an administrator dashboard showing:
    - total and active users;
    - daily contributions count
    - daily voting count
    - daily issued reports count
    - daily resolved reports count

### 7 System (Automated)

- **Resource intake**
    - _FR-SYS-01_ When a URL is submitted, the system shall identify its host and retrieve its metadata:
        1. through the host's API when available;
        2. otherwise through oEmbed or Open Graph data.
    - _FR-SYS-02_ The system shall normalize submitted URLs, detect duplicates, and reuse a single resource record across all paths that reference it.
    - _FR-SYS-03_ The system shall verify that a submitted resource is freely accessible, and reject malicious resources or ones from blacklisted domains or detected as pay-walled.
- **Ranking and reputation**
    - _FR-SYS-04_ The system shall compute a ranking score for each content type from reputation-weighted votes, recency, and update rankings asynchronously as new votes arrive.
    - _FR-SYS-05_ The system shall compute and maintain each user's reputation from how their contributions are received and how reliable their voting history is.
    - _FR-SYS-06_ The system shall detect likely vote manipulation and respond to it.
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
    - _FR-SYS-07_ The system shall check periodically (time-based) the retrieved resources (in requests' response time) for accessibleness and against the URL reputation service. If found, report to moderators.
    - _FR-SYS-08_ The system shall periodically (time-based) refresh metadata of the retrieved resources (in requests' response time).
- **Auditing**
    - _FR-SYS-09_ The system shall record security-relevant events and all moderator and administrator actions in an audit log.

---

## Non-Functional Requirements

### 1 Security

- **Authentication and access control**
    - _NFR-SEC-01_ An actor shall only be able to perform the actions granted to their role (visitor, user, moderator, administrator).
    - _NFR-SEC-02_ A user shall only be able to modify their own account and profile; actions on other accounts are restricted to moderators and administrators (FR-MOD-03, FR-ADM-01).
    - _NFR-SEC-03_ The system shall never receive or store the credentials users hold with identity providers.
- **Data protection**
    - _NFR-SEC-04_ The confidentiality and integrity of all data traffic shall be protected.
    - _NFR-SEC-05_ The confidentiality of stored personal data, such as emails, shall be protected, including in backups.
    - _NFR-SEC-06_ The confidentiality of the system's own secrets (API keys, credentials) shall be protected, even though its source code is public.
    - _NFR-SEC-07_ The system shall comply with the Moroccan Law 09-08 and the GDPR regarding personal data.
- **Content and vote integrity**
    - _NFR-SEC-08_ The system shall be protected against the OWASP Top 10 risks.
    - _NFR-SEC-09_ The integrity of ranking scores shall be protected against vote manipulation by bots, fake accounts, and voting rings (FR-REV-01, FR-REV-04, FR-SYS-06).
    - _NFR-SEC-10_ Users shall be protected against malicious or phishing links (FR-SYS-03, FR-SYS-07).
- **Accountability**
    - _NFR-SEC-11_ The audit log (FR-SYS-09) shall make every recorded action traceable to its actor, be tamper-evident, and be retained for at least 12 months.
- **Availability**
    - _NFR-SEC-12_ The system shall be available at least 99.999% of the time each month, with no single point of failure (SPoF).
    - _NFR-SEC-13_ The system shall remain available to legitimate users under denial-of-service attacks and automated abuse (mass sign-ups, votes, reports, or content creation).
    - _NFR-SEC-14_ After a failure, the system shall be recoverable with:
        - at most 24 hours of data lost (recovery point objective, RPO)
        - the service restored within 4 hours (recovery time objective, RTO)

### 2 Performance

Response times are measured at the 95th percentile, under nominal load.

- **Server response times**
    - _NFR-PRF-01_ The system shall respond to browsing requests (FR-BRS-03, FR-CNT-01) within 300 ms.
    - _NFR-PRF-02_ The system shall return the top-ranked resources, guides, and paths of a subject with their metadata (FR-BRS-04) within 200 ms, even while new votes keep changing the rankings.
    - _NFR-PRF-03_ The system shall respond to search requests, including filters and sorting (FR-BRS-05, FR-BRS-06, FR-BRS-07), within 500 ms.
- **Page load**
    - _NFR-PRF-04_ The web client shall score at least 80 out of 100 on the Google Lighthouse performance test, on both mobile and desktop.
    - _NFR-PRF-05_ Pages shall reach their Largest Contentful Paint within 2.5 s for 75% of page loads, in every served region (Africa, Europe, the Americas, and Asia).
- **Interactive operations**
    - _NFR-PRF-06_ The fetched metadata of a submitted link (FR-SYS-01) shall be displayed within 3 s.
    - _NFR-PRF-07_ A vote shall be acknowledged to the user within 200 ms and reflected in the ranking score within 5 minutes (FR-SYS-04).

### 3 Scalability

- _NFR-SCL-01_ The system shall scale from 1,000 to over 1,000,000 users, with 10,000 concurrent users, while still meeting the performance requirements and without code changes.
- _NFR-SCL-02_ The cost of running the system shall grow at most proportionally to its load.
- _NFR-SCL-03_ The system shall absorb traffic spikes of 10× the nominal load for at least one hour (e.g., when a subject or technology trends), without manual intervention.
- _NFR-SCL-04_ Bursts of votes shall be absorbed without losing any vote.
- _NFR-SCL-05_ Background processing (metadata retrieval, ranking, link checks) shall not degrade user-facing response times.
- _NFR-SCL-06_ Calls to hosts' APIs shall stay within their quotas as the catalogue grows.

### 4 Extensibility

- _NFR-EXT-01_ Integrating a new host's API shall not require any change to the existing integrations or to the rest of the system.
- _NFR-EXT-02_ The ranking algorithm shall be tunable and replaceable without affecting the other features.
- _NFR-EXT-03_ The system shall allow future features to be added with minimal impact on the existing ones, for example:
    - a recommendation engine
    - learner progress tracking
    - a library of saved content
    - private spaces for universities and companies
- _NFR-EXT-04_ Adding a new interface language (FR-BRS-01) shall not require any code change.

### 5 Accessibility

- _NFR-ACC-01_ The interface shall be responsive on desktop and mobile, for screens from 320 px to 2560 px wide.
- _NFR-ACC-02_ The interface shall support the latest two versions of Chrome, Firefox, Safari, and Edge.
- _NFR-ACC-03_ The interface shall be multilingual (FR-BRS-01), starting with English, French, and Arabic, with:
    - a full right-to-left layout for Arabic
    - locale-aware formatting of dates and numbers
- _NFR-ACC-04_ The interface shall conform to WCAG 2.2 level AA in both the light and dark themes (FR-BRS-02), including:
    - full keyboard navigation
    - screen-reader labels
    - a minimum text contrast ratio of 4.5:1
    - alternative text for images
- _NFR-ACC-05_ Pages shall remain usable on low-bandwidth (3G) connections.

### 6 Interoperability

- **External integrations**
    - _NFR-INT-01_ The system shall integrate with hosts to retrieve the metadata of resources automatically (FR-SYS-01).
    - _NFR-INT-02_ The system shall integrate with identity providers, so users can sign in with their existing accounts (FR-OTH-02).
    - _NFR-INT-03_ The system shall integrate with a URL reputation service to detect malicious or phishing links (FR-SYS-03, FR-SYS-07).
    - _NFR-INT-04_ The unavailability of an external service (host, identity provider, or URL reputation service) shall only affect the features that depend on it.
- **Openness and standards**
    - _NFR-INT-05_ Public pages shall be indexable by search engines, and their shared links (FR-CNT-03) shall show a rich preview on social media platforms.
    - _NFR-INT-06_ Data shall use standard formats: UTF-8 text, ISO 8601 dates, and ISO 639 language codes.

### 7 Maintainability

- **Catalogue reliability**
    - _NFR-MNT-01_ Dead links (FR-SYS-07) shall represent less than 1% of the resources in top-ranked guides and paths.
- **Code and configuration**
    - _NFR-MNT-02_ Each part of the system shall be understandable, changeable, and testable independently of the others.
    - _NFR-MNT-03_ A change in a host's API shall only impact the retrieval of metadata from that host.
    - _NFR-MNT-04_ Operational settings (ranking weights, voting eligibility rules, check frequencies) shall be changeable without changing code or redeploying.
- **Delivery and operations**
    - _NFR-MNT-05_ Releasing a new version shall not interrupt the service, and a faulty release shall be reversible within 15 minutes.
    - _NFR-MNT-06_ The system shall allow its maintainers to detect and diagnose failures, slow responses, and exhausted quotas of hosts' APIs.
