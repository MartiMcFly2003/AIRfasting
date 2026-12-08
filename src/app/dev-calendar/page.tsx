import { notFound } from "next/navigation";
import { DevCalendarHarness } from "./DevCalendarHarness";

/**
 * A signed-out view of the month calendar, for development only.
 *
 * Every calendar screen in this app sits behind the login and behind a Supabase profile, which
 * means a change to a day cell cannot be looked at without logging in as a real person with
 * real data. That is a bad position to verify visual and interaction work from, so this page
 * renders MonthCalendar on its own with made-up days and no database underneath it. The
 * callbacks it is given report what they were called with instead of saving anything, so a tap
 * is observable rather than guessed at.
 *
 * It is not reachable in production: the guard below runs on the server, before the component
 * is loaded, and there is no way to reach the harness without it.
 */
export default function DevCalendarPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <DevCalendarHarness />;
}
