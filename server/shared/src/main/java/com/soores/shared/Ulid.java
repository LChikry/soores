package com.soores.shared;

import com.github.f4b6a3.ulid.UlidCreator;

public final class Ulid {

    private Ulid() {
    }

    public static String next() {
        return UlidCreator.getMonotonicUlid().toString();
    }
}