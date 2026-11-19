package com.soores.shared.content;

// What a learner must already know to keep up (course level scale, 0 to 4).
// Public: catalog's content cards show it too.
public enum EntryLevel {
    NEWCOMER(0), BEGINNER(1), INTERMEDIATE(2), COMPETENT(3), EXPERT(4);

    private final int rank;

    EntryLevel(int rank) { this.rank = rank; }

    public int rank() { return rank; }
}
