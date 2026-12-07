import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const files = formData.getAll("files") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    const uploadDir = process.env.UPLOAD_DIR 
      ? path.resolve(process.env.UPLOAD_DIR) 
      : path.join(process.cwd(), "public", "uploads");

    // Get current YYYY-MM folder name
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const monthDirName = `${year}-${month}`;
    const targetDir = path.join(uploadDir, monthDirName);

    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    const savedFilenames: string[] = [];

    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      // sanitize filename and prepend timestamp
      const sanitizedName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const baseFilename = `${Date.now()}-${sanitizedName}`;
      const filePath = path.join(targetDir, baseFilename);
      
      await fs.promises.writeFile(filePath, buffer);
      // Save relative to uploads root folder (e.g. "2026-07/1715421512-image.png")
      savedFilenames.push(`${monthDirName}/${baseFilename}`);
    }

    return NextResponse.json({ filenames: savedFilenames });
  } catch (error: any) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: error.message || "Upload failed" }, { status: 500 });
  }
}
