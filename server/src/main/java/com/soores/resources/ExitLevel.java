package com.soores.resources;

// Where a learner ends up after finishing (1 to 4: never Newcomer).
// Public, like EntryLevel.
public enum ExitLevel {
    BEGINNER(1), INTERMEDIATE(2), COMPETENT(3), EXPERT(4);

    private final int rank;

    ExitLevel(int rank) { this.rank = rank; }

    public int rank() { return rank; }
}
