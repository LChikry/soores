package com.soores.community.internal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import org.junit.jupiter.api.Test;

// The score is the Wilson lower bound (95%) of up / (up + down): confidence matters, not only the ratio.
class ScoreTests {

    @Test
    void noVotesScoresZero() {
        assertThat(ScoreService.wilson(0, 0)).isZero();
    }

    @Test
    void manyVotesBeatAFewPerfectOnes() {
        assertThat(ScoreService.wilson(480, 20)).isGreaterThan(ScoreService.wilson(5, 0));
        assertThat(ScoreService.wilson(5, 0)).isCloseTo(0.566, within(0.001));
        assertThat(ScoreService.wilson(480, 20)).isCloseTo(0.939, within(0.001));
    }

    @Test
    void downVotesLowerTheScore() {
        assertThat(ScoreService.wilson(10, 10)).isLessThan(ScoreService.wilson(10, 0));
    }
}
