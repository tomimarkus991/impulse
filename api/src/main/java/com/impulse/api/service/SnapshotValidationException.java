package com.impulse.api.service;

/** A snapshot body that parsed as JSON but isn't a valid snapshot. Answers 400. */
public class SnapshotValidationException extends RuntimeException {
    public SnapshotValidationException(String message) {
        super(message);
    }
}
