package com.soores.resources.internal;

// What a resource says about its link, once the contributor has checked what the draft fetched (FR-RES-01):
// each value is the fetched one, corrected, or removed.
record ConfirmedMetadata(String title, String description, String instructors, Language language, Provider provider,
                         ResourceType resourceType, Integer estimatedDurationMinutes) {}
