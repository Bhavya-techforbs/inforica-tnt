import TrashDashboard from "@/components/TrashDashboard";
import { Metadata } from "next";

export const metadata: Metadata = {
  title: "Trash | Coordinator",
  description: "View and recover deleted items.",
};

export default function CoordinatorTrashPage() {
  return <TrashDashboard />;
}
