package com.soores.shared;

import java.util.List;
import java.util.function.Function;

// One page of results + the cursor to ask for the next page (null = this was the last page).
public record CursorPage<T>(List<T> items, String nextCursor) {

    public <R> CursorPage<R> map(Function<T, R> converter) {
        return new CursorPage<>(items.stream().map(converter).toList(), nextCursor);
    }
}
