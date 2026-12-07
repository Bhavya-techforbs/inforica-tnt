import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import prisma from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ filename: string[] }> }
) {
  try {
    const { filename } = await params;
    
    if (!filename || filename.length === 0) {
      return new NextResponse("Bad Request", { status: 400 });
    }

    // Prevent directory traversal attacks on each segment
    const sanitizedSegments = filename.map((seg) => path.basename(seg));
    const relativePath = path.join(...sanitizedSegments);
    const baseFilename = sanitizedSegments[sanitizedSegments.length - 1];

    const { searchParams } = new URL(req.url);
    const taskIdStr = searchParams.get("taskId");
    if (taskIdStr) {
      try {
        const taskId = parseInt(taskIdStr, 10);
        if (!isNaN(taskId)) {
          const { getCurrentUserAction, logTaskActivityAction } = await import("@/app/actions");
          const user = await getCurrentUserAction();
          const userName = user?.name || "Someone";
          await logTaskActivityAction(
            taskId,
            userName,
            "DOWNLOADED",
            `Downloaded file attachment: ${baseFilename}`
          );
        }
      } catch (logErr) {
        console.error("Failed to log file download activity:", logErr);
      }
    }
    
    const uploadDir = process.env.UPLOAD_DIR 
      ? path.resolve(process.env.UPLOAD_DIR) 
      : path.join(process.cwd(), "public", "uploads");
    const filePath = path.join(uploadDir, relativePath);
    
    if (!fs.existsSync(filePath)) {
      return new NextResponse("File Not Found", { status: 404 });
    }
    
    const fileBuffer = await fs.promises.readFile(filePath);
    const contentType = getContentType(baseFilename);
    
    return new NextResponse(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `inline; filename="${baseFilename}"`,
      },
    });
  } catch (error: any) {
    console.error("Download error:", error);
    return new NextResponse("Internal Server Error", { status: 500 });
  }
}

function getContentType(filename: string): string {
  const ext = path.extname(filename).toLowerCase();
  switch (ext) {
    case ".png": return "image/png";
    case ".jpg":
    case ".jpeg": return "image/jpeg";
    case ".gif": return "image/gif";
    case ".webp": return "image/webp";
    case ".svg": return "image/svg+xml";
    case ".pdf": return "application/pdf";
    case ".htm":
    case ".html": return "text/html";
    case ".txt": return "text/plain";
    case ".json": return "application/json";
    case ".zip": return "application/zip";
    case ".csv": return "text/csv";
    case ".mp4": return "video/mp4";
    case ".mp3": return "audio/mpeg";
    default: return "application/octet-stream";
  }
}
