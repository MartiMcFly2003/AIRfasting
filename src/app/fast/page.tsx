import { redirect } from "next/navigation";
import { TabBar } from "@/components/shell/TabBar";
import { FastScreen } from "@/components/today/FastScreen";
import {
  ACTIVE_FAST_COLUMNS,
  rowToActiveFast,
} from "@/lib/calendar/persistence/active-fast";
import { createClient } from "@/lib/supabase/server";

/**
 * The fast itself, on its own screen rather than as a card among others.
 *
 * A fast in progress is the only thing happening for the hours it runs, and the old tracker was
 * a panel competing with a month grid for attention.
 */

export const dynamic = "force-dynamic";

export default async function FastPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/log-in");

  // Read once and handed to the client: the ring's dash offset is computed from it, and a
  // second reading a few milliseconds later is what a hydration mismatch is made of.
  const serverNow = new Date().getTime();

  const { data: profile } = await supabase
    .from("user_profiles")
    .select(ACTIVE_FAST_COLUMNS)
    .eq("user_id", user.id)
    .single();

  return (
    <>
      <FastScreen
        userId={user.id}
        initialActiveFast={rowToActiveFast(profile)}
        serverNow={serverNow}
      />
      <TabBar />
    </>
  );
}
