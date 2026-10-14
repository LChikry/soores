# Product Launches Alignment: Release 1

## Specifications

- Browse existing resources
- Search for resources (no filters for now)
- View a particular resource details
- Sign up and Sign in with Email and Password (Google will be later)
- Adding resources
    - a single box to enter a URL
    - then Fetch automatically the possible metadata and register a draft resource
    - then ask the user for extra metadata and save a real resource on save

## API Design

Prefix: /api/v1

### By domain/modules

#### IAM

- Public
    - POST /users (sign up)
    - POST /sessions (sing in)
- Protected
    - GET /users/me (for frontend side)
    - DELETE /sessions/current (sign out)

#### Resources

- Public
    - GET /resources (Cursor based pagination)
    - GET /resources?q= (for search)
    - GET /resources/:id
    -
- Protected
    - POST /resources
    - POST /resources-drafts (get deleted after 24 hours or when being submitted to /resources)

#### Catalog

- Public:
    - GET /contents?search_query= (Cursor-based pagination)
- Protected
    - GET /subjects
    - POST /subjects

## Data Model

All Ids are in ULID format, not UUID

### Users

- user_id
- username (unique)
- first name
- middle name (optional)
- last name (optional)
- email (unique)
- password (hashed)
- created_at
- updated_at

### Resources Drafts

- draft_id
- normalized_url
- title
- description
- thumbnail_url
- instructors
- host_id (FK)
- provider_id (FK)
- estimated_duration
- language_id (FK languages)
- resource_type (FK)
- last_update_at
- url_checked_at
- is_url_valid (boolean)
- created_at
- updated_at

### Hosts

- host_id
- host_name
- created_at
- updated_at

### Providers

- provider_id
- provider_name
- created_at
- updated_at

### resource_subtitles

- resource_id
- language_id
- created_at
- updated_at

### languages

- language_id
- language_code
- language_name
- created_at
- updated_at

### resource_type

- resource_type_id
- resource_type_name
- created_at
- updated_at

### Resources

-> all resources drafts metadata +

- resource_id (new)
- contributor_id (FK: user_id)
- subject_id (FK: subject_id)
- entry_level_id (Enum)
- exit_level_id (Enum)
- material purpose: breath and depth (comprehensive, all aspects included), breath (crash course), depth

### Entry_Level Enum

- 0: Newcomer
- 1: Beginner
- 2: Intermediate
- 3: Competent
- 4: Expert

### Exit_Level Enum

- 1: Beginner
- 2: Intermediate
- 3: Competent
- 4: Expert

### Resource_prerequisites

- resource_id (FK)
- prerequisite_id (FK: resources)

### Subjects

- subject_id
- subject_name
- created_at
- updated_at
