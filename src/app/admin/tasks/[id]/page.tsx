"use client";

import { use } from "react";
import TaskDetailsView from "@/components/TaskDetailsView";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default function AdminTaskDetailPage({ params }: PageProps) {
  const { id } = use(params);
  return <TaskDetailsView taskId={Number(id)} role="admin" />;
}
