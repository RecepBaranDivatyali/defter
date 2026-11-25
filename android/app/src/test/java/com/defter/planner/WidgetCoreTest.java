package com.defter.planner;

import org.junit.Test;

import static org.junit.Assert.assertEquals;

public class WidgetCoreTest {

    @Test
    public void diffDaysHandlesSameDayFuturePastAndYearBoundary() {
        assertEquals(0, WidgetCore.diffDays("2026-11-19", "2026-11-19"));
        assertEquals(1, WidgetCore.diffDays("2026-11-20", "2026-11-19"));
        assertEquals(-1, WidgetCore.diffDays("2026-11-18", "2026-11-19"));
        assertEquals(1, WidgetCore.diffDays("2027-01-01", "2026-12-31"));
        assertEquals(29, WidgetCore.diffDays("2028-03-01", "2028-02-01")); // leap year
        assertEquals(0, WidgetCore.diffDays(null, "2026-11-19"));
        assertEquals(0, WidgetCore.diffDays("invalid", "2026-11-19"));
    }
}
