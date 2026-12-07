import TrashDashboard from "@/components/TrashDashboard";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trash | Client",
  description: "View and recover deleted items.",
};

export default function ClientTrashPage() {
  return <TrashDashboard />;
}
