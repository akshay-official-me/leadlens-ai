import { Suspense } from "react";
import { QueuePage } from "@/components/app/pages/queue";
export const metadata = { title: "Lead queue · LeadLens AI demo" };
export default function Page() {
  return <Suspense><QueuePage /></Suspense>;
}
