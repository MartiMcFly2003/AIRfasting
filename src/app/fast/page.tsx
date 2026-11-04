import { redirect } from "next/navigation";
import { TabBar } from "@/components/shell/TabBar";
import { FastScreen } from "@/components/today/FastScreen";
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

  return (
    <>
      <FastScreen userId={user.id} />
      <TabBar />
    </>
  );
}
