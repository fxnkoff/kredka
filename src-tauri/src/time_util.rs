//! Minimal date/time helpers. Zero external dependencies by design:
//! the database stores second-precision ISO 8601 UTC strings, and the
//! planner needs plain civil-date arithmetic (milestone M2). Timezone
//! handling stays a UI formatting concern; the core always stores UTC.

use std::time::{SystemTime, UNIX_EPOCH};

const SECS_PER_DAY: i64 = 86_400;

/// Current UTC time as a second-precision ISO 8601 string,
/// e.g. "2026-12-02T14:03:09Z".
pub fn now_utc() -> String {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .expect("system clock is set before the Unix epoch");
    format_utc(secs.as_secs() as i64)
}

/// Formats Unix seconds (since 1970-01-01T00:00:00Z) as ISO 8601 UTC.
/// Accepts negative values for pre-epoch times.
pub fn format_utc(unix_secs: i64) -> String {
    let (year, month, day) = civil_from_days(unix_secs.div_euclid(SECS_PER_DAY));
    let secs_of_day = unix_secs.rem_euclid(SECS_PER_DAY);
    let (hour, minute, second) = (
        secs_of_day / 3_600,
        (secs_of_day % 3_600) / 60,
        secs_of_day % 60,
    );
    format!("{year:04}-{month:02}-{day:02}T{hour:02}:{minute:02}:{second:02}Z")
}

/// Converts days since 1970-01-01 into a civil date.
/// Howard Hinnant's algorithm (public domain), valid across the
/// proleptic Gregorian calendar.
pub fn civil_from_days(days: i64) -> (i32, u32, u32) {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z.rem_euclid(146_097);
    let yoe = (doe - doe / 1_460 + doe / 36_524 - doe / 146_096) / 365;
    let year = yoe + era * 400;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = if month <= 2 { year + 1 } else { year };
    (year as i32, month as u32, day as u32)
}

/// Converts a civil date into days since 1970-01-01.
/// Inverse of `civil_from_days`.
pub fn days_from_civil(year: i32, month: u32, day: u32) -> i64 {
    let y = if month <= 2 {
        i64::from(year) - 1
    } else {
        i64::from(year)
    };
    let era = y.div_euclid(400);
    let yoe = y.rem_euclid(400);
    let month = i64::from(month);
    let doy = (153 * (if month > 2 { month - 3 } else { month + 9 }) + 2) / 5 + i64::from(day) - 1;
    let doe = yoe * 365 + yoe / 4 - yoe / 100 + doy;
    era * 146_097 + doe - 719_468
}

/// Parses a "YYYY-MM-DD" date into days since 1970-01-01. Accepts only
/// real calendar dates: the value is round-tripped through
/// `days_from_civil`, so "2026-02-30" or "2026-13-01" fail.
pub fn parse_date(date: &str) -> Option<i64> {
    let bytes = date.as_bytes();
    if bytes.len() != 10 || bytes[4] != b'-' || bytes[7] != b'-' {
        return None;
    }
    let year: i32 = date[0..4].parse().ok()?;
    let month: u32 = date[5..7].parse().ok()?;
    let day: u32 = date[8..10].parse().ok()?;
    if !(1..=12).contains(&month) || day == 0 {
        return None;
    }
    let days = days_from_civil(year, month, day);
    if civil_from_days(days) != (year, month, day) {
        return None;
    }
    Some(days)
}

/// Parses a 24-hour "HH:MM" time into minutes since midnight.
pub fn parse_time(time: &str) -> Option<i32> {
    let bytes = time.as_bytes();
    if bytes.len() != 5 || bytes[2] != b':' {
        return None;
    }
    let hour: i32 = time[0..2].parse().ok()?;
    let minute: i32 = time[3..5].parse().ok()?;
    if !(0..=23).contains(&hour) || !(0..=59).contains(&minute) {
        return None;
    }
    Some(hour * 60 + minute)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn formats_known_timestamps() {
        assert_eq!(format_utc(0), "1970-01-01T00:00:00Z");
        assert_eq!(format_utc(86_399), "1970-01-01T23:59:59Z");
        assert_eq!(format_utc(946_684_800), "2000-01-01T00:00:00Z");
        assert_eq!(format_utc(1_000_000_000), "2001-09-09T01:46:40Z");
        assert_eq!(format_utc(-1), "1969-12-31T23:59:59Z");
    }

    #[test]
    fn now_utc_is_wellformed_iso_utc() {
        let now = now_utc();
        assert_eq!(now.len(), 20);
        assert!(now.ends_with('Z'));
        let bytes = now.as_bytes();
        assert_eq!(bytes[4], b'-');
        assert_eq!(bytes[7], b'-');
        assert_eq!(bytes[10], b'T');
        assert_eq!(bytes[13], b':');
        assert_eq!(bytes[16], b':');
    }

    #[test]
    fn civil_roundtrip_covers_edge_dates() {
        let dates = [
            (1969, 12, 31),
            (1970, 1, 1),
            (2000, 2, 29),
            (2024, 12, 31),
            (2026, 12, 2),
            (1900, 3, 1), // 1900 is not a leap year
            (2100, 1, 1), // 2100 is not a leap year either
        ];
        for (year, month, day) in dates {
            let days = days_from_civil(year, month, day);
            assert_eq!(civil_from_days(days), (year, month, day));
        }
    }

    #[test]
    fn unix_epoch_is_day_zero() {
        assert_eq!(days_from_civil(1970, 1, 1), 0);
        assert_eq!(days_from_civil(1969, 12, 31), -1);
    }

    #[test]
    fn parse_date_accepts_real_dates_rejects_everything_else() {
        assert_eq!(parse_date("2026-12-07"), Some(days_from_civil(2026, 12, 7)));
        assert_eq!(parse_date("2028-02-29"), Some(days_from_civil(2028, 2, 29)));
        assert_eq!(parse_date("1970-01-01"), Some(0));

        for bad in [
            "2026-02-30",           // impossible day
            "2026-13-01",           // impossible month
            "2026-00-10",           // month zero
            "2026-1-01",            // not zero-padded
            "2026-12-7",            // not zero-padded
            "2026-12-07T00:00:00Z", // a timestamp, not a date
            "not-a-date",
            "",
        ] {
            assert_eq!(parse_date(bad), None, "unexpectedly accepted {bad}");
        }
    }

    #[test]
    fn parse_time_accepts_minutes_of_day_rejects_everything_else() {
        assert_eq!(parse_time("00:00"), Some(0));
        assert_eq!(parse_time("09:30"), Some(570));
        assert_eq!(parse_time("23:59"), Some(1_439));

        for bad in ["9:30", "24:00", "09:60", "0930", "", "09:3O"] {
            assert_eq!(parse_time(bad), None, "unexpectedly accepted {bad}");
        }
    }
}
