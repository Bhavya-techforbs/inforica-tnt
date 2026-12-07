import { NextResponse } from 'next/server';
import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs';

const execPromise = promisify(exec);

export async function GET() {
    try {
        console.log("Executing prisma migrate deploy programmatically...");
        
        const nodePath = process.execPath;
        const prismaBuildPath = path.join(process.cwd(), 'node_modules', 'prisma', 'build', 'index.js');
        
        let installOutput = '';
        
        const runCommand = async (cmd: string) => {
            try {
                return await execPromise(cmd, { cwd: process.cwd() });
            } catch (err: any) {
                // If a dependency is missing, trigger self-repair npm install
                if (err.message && (err.message.includes('Cannot find module') || err.message.includes('MODULE_NOT_FOUND'))) {
                    console.warn("Detected missing module in Prisma dependency tree. Attempting to repair node_modules via npm install...");
                    try {
                        const repairResult = await execPromise('npm install --no-audit --no-fund', {
                            cwd: process.cwd(),
                            timeout: 180000 // 3 minutes timeout limit
                        });
                        installOutput = `Repaired node_modules: ${repairResult.stdout}`;
                        console.log("npm install repair output:", repairResult.stdout);
                        console.log("Retrying Prisma command...");
                        return await execPromise(cmd, { cwd: process.cwd() });
                    } catch (installErr: any) {
                        console.error("Self-repair npm install failed:", installErr.message);
                        installOutput = `Self-repair npm install failed: ${installErr.message}`;
                    }
                }
                throw err;
            }
        };

        let stdout = '';
        let stderr = '';
        
        try {
            const result = await runCommand(`"${nodePath}" "${prismaBuildPath}" migrate deploy`);
            stdout = result.stdout;
            stderr = result.stderr;
        } catch (err: any) {
            console.warn("Prisma migrate deploy failed, trying fallback db push...", err.message);
            const result = await runCommand(`"${nodePath}" "${prismaBuildPath}" db push --accept-data-loss`);
            stdout = result.stdout;
            stderr = result.stderr;
        }

        console.log("Migration successful:", stdout);
        return NextResponse.json({ 
            success: true, 
            message: "Database schema synchronized successfully!",
            installOutput,
            stdout,
            stderr
        });
    } catch (error: any) {
        console.error("Prisma database sync failed completely:", error);
        return NextResponse.json({ 
            success: false, 
            message: "Database migration and synchronization failed.",
            error: error.message || error
        }, { status: 500 });
    }
}
