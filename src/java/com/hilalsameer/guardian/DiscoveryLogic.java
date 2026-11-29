package com.hilalsameer.guardian;

import java.util.HashSet;
import java.util.Set;

/** 1.209: background first-signal / new-cell discovery — the pure state
    machine (no Android imports, host-testable). Adapted from Hilal's
    CellHunterPro review: honest states, no invented data.

    Rules:
    - Only a tick IN_SERVICE can produce an event, and only when an
      OUT_OF_SERVICE stretch was seen since the last in-service stretch
      (booting straight into service is not a discovery).
    - A return whose VALID fingerprint is not yet known is NEW_CELL
      (and the fingerprint joins the known set); a return with a known
      fingerprint, or with a partial/absent identity, is SIGNAL_RETURN.
    - EMERGENCY_ONLY is not usable service and RADIO_OFF is not a
      discovery: neither tick produces an event. They end any in-service
      stretch but neither create nor erase an outage.
    - One continuous in-service stretch fires at most one event. */
public class DiscoveryLogic {
    public enum State { IN_SERVICE, OUT_OF_SERVICE, EMERGENCY_ONLY, RADIO_OFF, UNKNOWN }
    public enum Event { NONE, SIGNAL_RETURN, NEW_CELL }

    private final Set<String> known;
    private boolean inStretch;
    private boolean sawOutage;

    public DiscoveryLogic(Set<String> known, boolean inStretch, boolean sawOutage) {
        this.known = known == null ? new HashSet<String>() : known;
        this.inStretch = inStretch;
        this.sawOutage = sawOutage;
    }

    public Event tick(State state, String fingerprint, boolean identityValid) {
        if (state == null) state = State.UNKNOWN;
        switch (state) {
            case OUT_OF_SERVICE:
                inStretch = false;
                sawOutage = true;
                return Event.NONE;
            case EMERGENCY_ONLY:
            case RADIO_OFF:
                inStretch = false;
                return Event.NONE;
            case IN_SERVICE:
                if (inStretch) return Event.NONE;
                inStretch = true;
                if (!sawOutage) return Event.NONE;
                sawOutage = false;
                if (identityValid && fingerprint != null && !fingerprint.isEmpty()
                        && !known.contains(fingerprint)) {
                    known.add(fingerprint);
                    return Event.NEW_CELL;
                }
                return Event.SIGNAL_RETURN;
            default: // UNKNOWN: no claim, no state change
                return Event.NONE;
        }
    }

    /** Sync the stretch flag without firing (used while the toggle is
        off, so re-enabling never manufactures a transition). */
    public void prime(State state) {
        if (state == State.IN_SERVICE) inStretch = true;
        else if (state != null && state != State.UNKNOWN) inStretch = false;
        if (state == State.OUT_OF_SERVICE) sawOutage = true;
    }

    public Set<String> known() { return known; }
    public boolean inStretch() { return inStretch; }
    public boolean sawOutage() { return sawOutage; }
}
