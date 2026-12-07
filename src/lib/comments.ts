import prisma from "./db";
import type { TaskComment } from "@/types";

export async function getTaskComments(taskId: number): Promise<TaskComment[]> {
  const task = await prisma.task.findUnique({
    where: { id: taskId },
    select: { projectId: true, name: true },
  });

  let taskIds = [taskId];
  if (task) {
    const matching = await prisma.task.findMany({
      where: {
        projectId: task.projectId,
        name: task.name,
      },
      select: { id: true },
    });
    taskIds = matching.map((t) => t.id);
  }

  const comments = await prisma.taskComment.findMany({
    where: {
      taskId: { in: taskIds },
    },
    include: {
      author: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
    },
    orderBy: {
      createdAt: "asc",
    },
  });

  return comments.map((c) => ({
    id: c.id,
    taskId: c.taskId,
    authorId: c.authorId,
    authorName: `${c.author.firstName} ${c.author.lastName}`,
    content: c.content,
    attachmentFileNames: (c.attachmentFileNames as string[]) || [],
    replyToId: c.replyToId,
    reactions: (c.reactions as any) || [],
    seenBy: (c.seenBy as any) || [],
    createdAt: c.createdAt.toISOString(),
    updatedAt: c.updatedAt.toISOString(),
  }));
}

export async function createTaskComment(
  taskId: number,
  authorId: number,
  content: string,
  attachmentFileNames: string[],
  replyToId?: number | null
): Promise<TaskComment> {
  const comment = await prisma.taskComment.create({
    data: {
      taskId,
      authorId,
      content,
      attachmentFileNames,
      replyToId: replyToId || null,
    },
    include: {
      author: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  return {
    id: comment.id,
    taskId: comment.taskId,
    authorId: comment.authorId,
    authorName: `${comment.author.firstName} ${comment.author.lastName}`,
    content: comment.content,
    attachmentFileNames: (comment.attachmentFileNames as string[]) || [],
    replyToId: comment.replyToId,
    reactions: (comment.reactions as any) || [],
    seenBy: (comment.seenBy as any) || [],
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}

export async function updateTaskComment(
  commentId: number,
  content: string
): Promise<TaskComment> {
  const comment = await prisma.taskComment.update({
    where: { id: commentId },
    data: {
      content,
    },
    include: {
      author: {
        select: {
          firstName: true,
          lastName: true,
        },
      },
    },
  });

  return {
    id: comment.id,
    taskId: comment.taskId,
    authorId: comment.authorId,
    authorName: `${comment.author.firstName} ${comment.author.lastName}`,
    content: comment.content,
    attachmentFileNames: (comment.attachmentFileNames as string[]) || [],
    replyToId: comment.replyToId,
    reactions: (comment.reactions as any) || [],
    seenBy: (comment.seenBy as any) || [],
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
  };
}
