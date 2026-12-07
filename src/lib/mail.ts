import nodemailer from "nodemailer";
import pool from "./db";

export type EmailNotificationType = 
    | 'general'
    | 'taskAssignment'
    | 'taskUpdate'
    | 'taskStatus'
    | 'taskMention'
    | 'weeklyReport'
    | 'securityAlerts';

export async function shouldSendNotification(email: string, type: EmailNotificationType = 'general'): Promise<boolean> {
    if (!email) return false;
    try {
        const userSettings = await pool.employee.findUnique({
            where: { email },
            select: {
                emailNotifications: true,
                taskAssignmentNotifications: true,
                taskUpdateNotifications: true,
                taskStatusNotifications: true,
                taskMentionNotifications: true,
                weeklyReport: true,
                securityAlerts: true,
            }
        });
        if (!userSettings) return true;

        // If master email notifications switch is off, disable all email notifications
        if (userSettings.emailNotifications === false) {
            return false;
        }

        switch (type) {
            case 'taskAssignment':
                return Boolean(userSettings.taskAssignmentNotifications);
            case 'taskUpdate':
                return Boolean(userSettings.taskUpdateNotifications);
            case 'taskStatus':
                return Boolean(userSettings.taskStatusNotifications);
            case 'taskMention':
                return Boolean(userSettings.taskMentionNotifications);
            case 'weeklyReport':
                return Boolean(userSettings.weeklyReport);
            case 'securityAlerts':
                return Boolean(userSettings.securityAlerts);
            case 'general':
            default:
                return true;
        }
    } catch (err) {
        console.warn("Error checking email notification preferences for:", email, err);
    }
    return true;
}

/**
 * Sends an invitation email to a newly created employee via Mailtrap.
 * 
 * @param email - The employee's email address.
 * @param password - The password set by the admin.
 * @param name - The employee's full name.
 */
export async function sendInvitationEmail(email: string, password: string, name: string) {
    const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
    const port = Number(process.env.EMAIL_PORT) || 587;
    const secure = process.env.EMAIL_SECURE === "true"; // Parse boolean
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;
    const fromAddress = process.env.EMAIL_FROM_ADDRESS || "admin@timey.com";
    const fromName = process.env.EMAIL_FROM_NAME || "Time-N-Trace Admin";
    
    if (!user || !pass) {
        console.warn("EMAIL_USER or EMAIL_PASSWORD not set in environment variables. Cannot send email.");
        throw new Error("Mail credentials are not configured on this server");
    }

    // Configured for generic SMTP
    const transporter = nodemailer.createTransport({
        host,
        port,
        secure, // false for 587, true for 465
        auth: {
            user,
            pass
        },
        logger: true,
        debug: true,
        connectionTimeout: 10000, // 10 seconds
        socketTimeout: 15000 // 15 seconds
    });

    const htmlContent = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #0078d4;">Welcome to Time-N-Trace, ${name}!</h2>
            <p>An account has been created for you by your administrator.</p>
            <p>You can now log in to the Time-N-Trace portal using the credentials below:</p>
            <div style="background-color: #f8fafc; padding: 15px; border-radius: 6px; margin: 20px 0;">
                <p style="margin: 0;"><strong>Email:</strong> ${email}</p>
                <p style="margin: 5px 0 0 0;"><strong>Password:</strong> ${password}</p>
            </div>
            <p>Please make sure to change your password after your first login.</p>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #64748b;">This is an automated email. Please do not reply to this message.</p>
        </div>
    `;

    try {
        console.log(`Sending email via ${host}...`);
        const info = await transporter.sendMail({
            from: `"${fromName}" <${fromAddress}>`,
            to: email,
            subject: 'Welcome to Time-N-Trace - Your Account Details',
            html: htmlContent,
        });

        console.log("Invitation email sent successfully: %s", info.messageId);
        return info;
    } catch (error: any) {
        console.error("Error sending invitation email:", error.message || error);
        throw new Error(`SMTP Error: ${error.message || "Failed to send email"}`);
    }
}

export async function sendSetupPasswordEmail(
    email: string, 
    token: string, 
    name: string,
    orgName?: string,
    customSetupLink?: string
) {
    const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
    const port = Number(process.env.EMAIL_PORT) || 587;
    const secure = process.env.EMAIL_SECURE === "true"; // Parse boolean
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;
    const fromAddress = process.env.EMAIL_FROM_ADDRESS || "admin@timey.com";
    const fromName = process.env.EMAIL_FROM_NAME || "Time-N-Trace Admin";
    
    if (!user || !pass) {
        console.warn("EMAIL_USER or EMAIL_PASSWORD not set. Cannot send email.");
        throw new Error("Mail credentials are not configured on this server");
    }

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
            user,
            pass
        },
        logger: true,
        debug: true,
        connectionTimeout: 10000,
        socketTimeout: 15000
    });

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com").replace(/\/+$/, "");
    const setupLink = customSetupLink || `${appUrl}/setup-password?token=${token}`;

    const welcomeTitle = orgName 
        ? `Welcome to ${orgName} on Time-N-Trace, ${name}!`
        : `Welcome to Time-N-Trace, ${name}!`;

    const orgNote = orgName
        ? `<p>You have been invited to join the <strong>${orgName}</strong> workspace on Time-N-Trace.</p>`
        : `<p>An account has been created for you by your administrator.</p>`;

    const htmlContent = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #0078d4;">${welcomeTitle}</h2>
            ${orgNote}
            <p>To finalize your registration, connect via Microsoft SSO or set up your password, please click the button below:</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="${setupLink}" style="background-color: #0078d4; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Accept Invitation & Set Up Account</a>
            </div>
            <p>Alternatively, copy and paste the following URL into your browser:</p>
            <p style="word-break: break-all; color: #0078d4; font-size: 14px;">${setupLink}</p>
            <p style="color: #ef4444; font-size: 13px; font-weight: 500;">Please note that this invitation link is valid for 24 hours.</p>
            <p>If the link has expired, please contact your administrator to generate a new setup link.</p>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #64748b;">This is an automated email. Please do not reply to this message.</p>
        </div>
    `;

    try {
        console.log(`Sending setup password email via ${host}...`);
        const info = await transporter.sendMail({
            from: `"${fromName}" <${fromAddress}>`,
            to: email,
            subject: 'Welcome to Time-N-Trace - Set Up Your Password',
            html: htmlContent,
        });

        console.log("Setup password email sent successfully: %s", info.messageId);
        return info;
    } catch (error: any) {
        console.error("Error sending setup password email:", error.message || error);
        throw new Error(`SMTP Error: ${error.message || "Failed to send email"}`);
    }
}

export async function sendForgotPasswordEmail(email: string, token: string, name: string) {
    const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
    const port = Number(process.env.EMAIL_PORT) || 587;
    const secure = process.env.EMAIL_SECURE === "true";
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;
    const fromAddress = process.env.EMAIL_FROM_ADDRESS || "admin@timey.com";
    const fromName = process.env.EMAIL_FROM_NAME || "Time-N-Trace Support";
    
    if (!user || !pass) {
        console.warn("EMAIL_USER or EMAIL_PASSWORD not set. Cannot send email.");
        throw new Error("Mail credentials are not configured on this server");
    }

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
            user,
            pass
        },
        logger: true,
        debug: true,
        connectionTimeout: 10000,
        socketTimeout: 15000
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com";
    const resetLink = `${appUrl}/setup-password?token=${token}&type=reset`;

    const htmlContent = `
        <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
            <h2 style="color: #0078d4;">Password Reset Request</h2>
            <p>Hello, ${name}!</p>
            <p>We received a request to reset the password for your Time-N-Trace account.</p>
            <p>Click the button below to choose a new password:</p>
            <div style="text-align: center; margin: 30px 0;">
                <a href="${resetLink}" style="background-color: #0078d4; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">Reset Password</a>
            </div>
            <p>Or copy and paste this link into your browser:</p>
            <p style="word-break: break-all; color: #0078d4; font-size: 14px;">${resetLink}</p>
            <p style="color: #ef4444; font-size: 13px; font-weight: 500;">This reset link is valid for 24 hours.</p>
            <p style="color: #64748b; font-size: 13px;">If you did not request a password reset, you can safely ignore this email. Your current password will remain active.</p>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 12px; color: #64748b;">This is an automated email from Time-N-Trace. Please do not reply to this message.</p>
        </div>
    `;

    try {
        console.log(`Sending password reset email to ${email} via ${host}...`);
        const info = await transporter.sendMail({
            from: `"${fromName}" <${fromAddress}>`,
            to: email,
            subject: 'Reset Your Password - Time-N-Trace',
            html: htmlContent,
        });

        console.log("Password reset email sent successfully: %s", info.messageId);
        return info;
    } catch (error: any) {
        console.error("Error sending password reset email:", error.message || error);
        throw new Error(`SMTP Error: ${error.message || "Failed to send email"}`);
    }
}

export async function sendTwoFactorOtpEmail(email: string, otp: string, name: string) {
    const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
    const port = Number(process.env.EMAIL_PORT) || 587;
    const secure = process.env.EMAIL_SECURE === "true";
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;
    const fromAddress = process.env.EMAIL_FROM_ADDRESS || "admin@timey.com";
    const fromName = process.env.EMAIL_FROM_NAME || "Time-N-Trace Security";
    
    if (!user || !pass) {
        console.warn("EMAIL_USER or EMAIL_PASSWORD not set. Cannot send email.");
        throw new Error("Mail credentials are not configured on this server");
    }

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        logger: true,
        debug: true,
        connectionTimeout: 10000,
        socketTimeout: 15000
    });

    const htmlContent = `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 12px; background-color: #ffffff;">
            <div style="text-align: center; margin-bottom: 20px;">
                <h2 style="color: #0f172a; margin: 0; font-size: 22px;">Two-Factor Authentication</h2>
                <p style="color: #64748b; font-size: 13px; margin-top: 6px;">Your One-Time Passcode (OTP)</p>
            </div>
            <p style="color: #334155; font-size: 14px;">Hello, <strong>${name}</strong>!</p>
            <p style="color: #475569; font-size: 14px; line-height: 1.5;">
                We received a sign-in attempt to your Time-N-Trace account. Please use the following 6-digit verification code to complete your login:
            </p>
            <div style="background: #f1f5f9; border-radius: 8px; padding: 18px; text-align: center; margin: 24px 0;">
                <span style="font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #10b981; font-family: monospace;">${otp}</span>
            </div>
            <p style="color: #ef4444; font-size: 13px; font-weight: 500;">
                This code is valid for 10 minutes. Do not share this code with anyone.
            </p>
            <p style="color: #64748b; font-size: 13px; margin-top: 15px;">
                If you did not attempt to sign in, please secure your account by changing your password immediately.
            </p>
            <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
            <p style="font-size: 11px; color: #94a3b8; text-align: center;">This is an automated security message from Time-N-Trace.</p>
        </div>
    `;

    try {
        console.log(`Sending 2FA OTP email to ${email} via ${host}...`);
        const info = await transporter.sendMail({
            from: `"${fromName}" <${fromAddress}>`,
            to: email,
            subject: `${otp} is your Time-N-Trace verification code`,
            html: htmlContent,
        });

        console.log("2FA OTP email sent successfully: %s", info.messageId);
        return info;
    } catch (error: any) {
        console.error("Error sending 2FA OTP email:", error.message || error);
        throw new Error(`SMTP Error: ${error.message || "Failed to send email"}`);
    }
}

export async function sendTaskAssignmentEmail({
    email,
    employeeName,
    taskName,
    projectName,
    description,
    dueDate,
    estimatedHours,
    reportedTo
}: {
    email: string;
    employeeName: string;
    taskName: string;
    projectName: string;
    description?: string;
    dueDate?: string;
    estimatedHours?: number;
    reportedTo?: string;
}) {
    if (!(await shouldSendNotification(email, 'taskAssignment'))) {
        console.log(`Skipping task assignment email to ${email} (task assignment notifications disabled)`);
        return;
    }

    const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
    const port = Number(process.env.EMAIL_PORT) || 587;
    const secure = process.env.EMAIL_SECURE === "true"; // Parse boolean
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;
    const fromAddress = process.env.EMAIL_FROM_ADDRESS || "admin@timey.com";
    const fromName = process.env.EMAIL_FROM_NAME || "Time-N-Trace";
    
    if (!user || !pass) {
        console.warn("EMAIL_USER or EMAIL_PASSWORD not set. Cannot send email.");
        throw new Error("Mail credentials are not configured on this server");
    }

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: {
            user,
            pass
        },
        logger: true,
        debug: true,
        connectionTimeout: 10000,
        socketTimeout: 15000
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com";

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>New Task Assignment</title>
            <style>
                body {
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    background-color: #f8fafc;
                    color: #1e293b;
                    margin: 0;
                    padding: 0;
                }
                .container {
                    max-width: 600px;
                    margin: 40px auto;
                    background-color: #ffffff;
                    border-radius: 16px;
                    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.05);
                    border: 1px solid #e2e8f0;
                    overflow: hidden;
                }
                .header {
                    background: linear-gradient(135deg, #0078d4 0%, #60b4ff 100%);
                    padding: 35px 20px;
                    text-align: center;
                    color: #ffffff;
                }
                .header h1 {
                    margin: 0;
                    font-size: 24px;
                    font-weight: 700;
                    letter-spacing: -0.5px;
                }
                .content {
                    padding: 30px;
                }
                .greeting {
                    font-size: 18px;
                    font-weight: 600;
                    margin-top: 0;
                    margin-bottom: 12px;
                    color: #0f172a;
                }
                .intro {
                    font-size: 15px;
                    line-height: 1.6;
                    color: #475569;
                    margin-bottom: 25px;
                }
                .task-card {
                    background-color: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    padding: 24px;
                    margin-bottom: 25px;
                }
                .task-title {
                    font-size: 20px;
                    font-weight: 700;
                    color: #0f172a;
                    margin-top: 0;
                    margin-bottom: 15px;
                    border-left: 4px solid #0078d4;
                    padding-left: 12px;
                }
                .task-meta {
                    margin-bottom: 15px;
                    border-bottom: 1px dashed #e2e8f0;
                    padding-bottom: 15px;
                }
                .meta-item {
                    font-size: 14px;
                    color: #475569;
                    margin-bottom: 8px;
                }
                .meta-item:last-child {
                    margin-bottom: 0;
                }
                .meta-label {
                    font-weight: 600;
                    color: #334155;
                    display: inline-block;
                    width: 120px;
                }
                .description-label {
                    font-size: 14px;
                    font-weight: 600;
                    color: #334155;
                    margin-top: 15px;
                    margin-bottom: 8px;
                }
                .task-description {
                    font-size: 14px;
                    line-height: 1.6;
                    color: #475569;
                    background-color: #ffffff;
                    border: 1px solid #f1f5f9;
                    border-radius: 8px;
                    padding: 15px;
                    margin-top: 5px;
                    white-space: pre-wrap;
                }
                .button-container {
                    text-align: center;
                    margin-top: 30px;
                    margin-bottom: 10px;
                }
                .button {
                    background-color: #0078d4;
                    color: #ffffff !important;
                    padding: 12px 30px;
                    text-decoration: none;
                    border-radius: 8px;
                    font-weight: 600;
                    display: inline-block;
                }
                .footer {
                    background-color: #f1f5f9;
                    padding: 20px;
                    text-align: center;
                    font-size: 12px;
                    color: #64748b;
                    border-top: 1px solid #e2e8f0;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>New Task Assignment</h1>
                </div>
                <div class="content">
                    <div class="greeting">Hello, ${employeeName}!</div>
                    <div class="intro">You have been assigned a new task on <strong>Time-N-Trace</strong>. Here are the task details:</div>
                    
                    <div class="task-card">
                        <div class="task-title">${taskName}</div>
                        
                        <div class="task-meta">
                            <div class="meta-item"><span class="meta-label">Project:</span> ${projectName}</div>
                            ${dueDate ? `<div class="meta-item"><span class="meta-label">Due Date:</span> ${dueDate}</div>` : ''}
                            ${estimatedHours !== undefined ? `<div class="meta-item"><span class="meta-label">Estimated Time:</span> ${estimatedHours} hours</div>` : ''}
                            ${reportedTo ? `<div class="meta-item"><span class="meta-label">Assigned By:</span> ${reportedTo}</div>` : ''}
                        </div>
                        
                        ${description ? `
                            <div class="description-label">Description:</div>
                            <div class="task-description">${description}</div>
                        ` : ''}
                    </div>
                    
                    <div class="button-container">
                        <a href="${appUrl}/employee/tasks" class="button">View Task Details</a>
                    </div>
                </div>
                <div class="footer">
                    This is an automated notification from Time-N-Trace. Please do not reply directly to this email.
                </div>
            </div>
        </body>
        </html>
    `;

    try {
        console.log(`Sending task assignment email to ${email} via ${host}...`);
        const info = await transporter.sendMail({
            from: `"${fromName}" <${fromAddress}>`,
            to: email,
            subject: `New Task Assigned: ${taskName} (Project: ${projectName})`,
            html: htmlContent,
        });

        console.log("Task assignment email sent successfully: %s", info.messageId);
        return info;
    } catch (error: any) {
        console.error("Error sending task assignment email:", error.message || error);
        throw new Error(`SMTP Error: ${error.message || "Failed to send email"}`);
    }
}

export async function sendTaskUpdateEmail({
    email,
    recipientName,
    taskName,
    projectName,
    updatedBy,
    changes
}: {
    email: string;
    recipientName: string;
    taskName: string;
    projectName: string;
    updatedBy: string;
    changes: string;
}) {
    if (!(await shouldSendNotification(email, 'taskUpdate'))) {
        console.log(`Skipping task update email to ${email} (task update notifications disabled)`);
        return;
    }

    const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
    const port = Number(process.env.EMAIL_PORT) || 587;
    const secure = process.env.EMAIL_SECURE === "true";
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;
    const fromAddress = process.env.EMAIL_FROM_ADDRESS || "admin@timey.com";
    const fromName = process.env.EMAIL_FROM_NAME || "Time-N-Trace";
    
    if (!user || !pass) {
        console.warn("EMAIL_USER or EMAIL_PASSWORD not set. Cannot send email.");
        throw new Error("Mail credentials are not configured on this server");
    }

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        logger: true,
        debug: true,
        connectionTimeout: 10000,
        socketTimeout: 15000
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com";

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Task Updated</title>
            <style>
                body {
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    background-color: #f8fafc;
                    color: #1e293b;
                    margin: 0;
                    padding: 0;
                }
                .container {
                    max-width: 600px;
                    margin: 40px auto;
                    background-color: #ffffff;
                    border-radius: 16px;
                    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.05);
                    border: 1px solid #e2e8f0;
                    overflow: hidden;
                }
                .header {
                    background: linear-gradient(135deg, #3b82f6 0%, #8b5cf6 100%);
                    padding: 35px 20px;
                    text-align: center;
                    color: #ffffff;
                }
                .header h1 {
                    margin: 0;
                    font-size: 24px;
                    font-weight: 700;
                    letter-spacing: -0.5px;
                }
                .content {
                    padding: 30px;
                }
                .greeting {
                    font-size: 18px;
                    font-weight: 600;
                    margin-top: 0;
                    margin-bottom: 12px;
                    color: #0f172a;
                }
                .intro {
                    font-size: 15px;
                    line-height: 1.6;
                    color: #475569;
                    margin-bottom: 25px;
                }
                .task-card {
                    background-color: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    padding: 24px;
                    margin-bottom: 25px;
                }
                .task-title {
                    font-size: 20px;
                    font-weight: 700;
                    color: #0f172a;
                    margin-top: 0;
                    margin-bottom: 15px;
                    border-left: 4px solid #3b82f6;
                    padding-left: 12px;
                }
                .task-meta {
                    margin-bottom: 15px;
                }
                .meta-item {
                    font-size: 14px;
                    color: #475569;
                    margin-bottom: 8px;
                }
                .meta-label {
                    font-weight: 600;
                    color: #334155;
                    display: inline-block;
                    width: 120px;
                }
                .button-container {
                    text-align: center;
                    margin-top: 30px;
                    margin-bottom: 10px;
                }
                .button {
                    background-color: #3b82f6;
                    color: #ffffff !important;
                    padding: 12px 30px;
                    text-decoration: none;
                    border-radius: 8px;
                    font-weight: 600;
                    display: inline-block;
                }
                .footer {
                    background-color: #f1f5f9;
                    padding: 20px;
                    text-align: center;
                    font-size: 12px;
                    color: #64748b;
                    border-top: 1px solid #e2e8f0;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Task Updated</h1>
                </div>
                <div class="content">
                    <div class="greeting">Hello, ${recipientName}!</div>
                    <div class="intro">The task <strong>"${taskName}"</strong> has been updated on <strong>Time-N-Trace</strong> by <strong>${updatedBy}</strong>.</div>
                    
                    <div class="task-card">
                        <div class="task-title">${taskName}</div>
                        <div class="task-meta">
                            <div class="meta-item"><span class="meta-label">Project:</span> ${projectName}</div>
                            ${changes}
                        </div>
                    </div>
                    
                    <div class="button-container">
                        <a href="${appUrl}/employee/tasks" class="button">View Tasks</a>
                    </div>
                </div>
                <div class="footer">
                    This is an automated notification from Time-N-Trace. Please do not reply directly to this email.
                </div>
            </div>
        </body>
        </html>
    `;

    try {
        console.log(`Sending task update email to ${email} via ${host}...`);
        const info = await transporter.sendMail({
            from: `"${fromName}" <${fromAddress}>`,
            to: email,
            subject: `Task Updated: ${taskName} (Project: ${projectName})`,
            html: htmlContent,
        });

        console.log("Task update email sent successfully: %s", info.messageId);
        return info;
    } catch (error: any) {
        console.error("Error sending task update email:", error.message || error);
        throw new Error(`SMTP Error: ${error.message || "Failed to send email"}`);
    }
}

export async function sendTaskStatusUpdateEmail({
    email,
    recipientName,
    taskName,
    projectName,
    updatedBy,
    oldStatus,
    newStatus
}: {
    email: string;
    recipientName: string;
    taskName: string;
    projectName: string;
    updatedBy: string;
    oldStatus: string;
    newStatus: string;
}) {
    if (!(await shouldSendNotification(email, 'taskStatus'))) {
        console.log(`Skipping task status update email to ${email} (task status notifications disabled)`);
        return;
    }

    const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
    const port = Number(process.env.EMAIL_PORT) || 587;
    const secure = process.env.EMAIL_SECURE === "true";
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;
    const fromAddress = process.env.EMAIL_FROM_ADDRESS || "admin@timey.com";
    const fromName = process.env.EMAIL_FROM_NAME || "Time-N-Trace";
    
    if (!user || !pass) {
        console.warn("EMAIL_USER or EMAIL_PASSWORD not set. Cannot send email.");
        throw new Error("Mail credentials are not configured on this server");
    }

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        logger: true,
        debug: true,
        connectionTimeout: 10000,
        socketTimeout: 15000
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com";

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Task Status Updated</title>
            <style>
                body {
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    background-color: #f8fafc;
                    color: #1e293b;
                    margin: 0;
                    padding: 0;
                }
                .container {
                    max-width: 600px;
                    margin: 40px auto;
                    background-color: #ffffff;
                    border-radius: 16px;
                    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.05);
                    border: 1px solid #e2e8f0;
                    overflow: hidden;
                }
                .header {
                    background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                    padding: 35px 20px;
                    text-align: center;
                    color: #ffffff;
                }
                .header h1 {
                    margin: 0;
                    font-size: 24px;
                    font-weight: 700;
                    letter-spacing: -0.5px;
                }
                .content {
                    padding: 30px;
                }
                .greeting {
                    font-size: 18px;
                    font-weight: 600;
                    margin-top: 0;
                    margin-bottom: 12px;
                    color: #0f172a;
                }
                .intro {
                    font-size: 15px;
                    line-height: 1.6;
                    color: #475569;
                    margin-bottom: 25px;
                }
                .task-card {
                    background-color: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    padding: 24px;
                    margin-bottom: 25px;
                }
                .task-title {
                    font-size: 20px;
                    font-weight: 700;
                    color: #0f172a;
                    margin-top: 0;
                    margin-bottom: 15px;
                    border-left: 4px solid #10b981;
                    padding-left: 12px;
                }
                .task-meta {
                    margin-bottom: 15px;
                }
                .meta-item {
                    font-size: 14px;
                    color: #475569;
                    margin-bottom: 8px;
                }
                .meta-label {
                    font-weight: 600;
                    color: #334155;
                    display: inline-block;
                    width: 120px;
                }
                .button-container {
                    text-align: center;
                    margin-top: 30px;
                    margin-bottom: 10px;
                }
                .button {
                    background-color: #10b981;
                    color: #ffffff !important;
                    padding: 12px 30px;
                    text-decoration: none;
                    border-radius: 8px;
                    font-weight: 600;
                    display: inline-block;
                }
                .footer {
                    background-color: #f1f5f9;
                    padding: 20px;
                    text-align: center;
                    font-size: 12px;
                    color: #64748b;
                    border-top: 1px solid #e2e8f0;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Task Status Updated</h1>
                </div>
                <div class="content">
                    <div class="greeting">Hello, ${recipientName}!</div>
                    <div class="intro">The status of task <strong>"${taskName}"</strong> has been updated on <strong>Time-N-Trace</strong> by <strong>${updatedBy}</strong>.</div>
                    
                    <div class="task-card">
                        <div class="task-title">${taskName}</div>
                        <div class="task-meta">
                            <div class="meta-item"><span class="meta-label">Project:</span> ${projectName}</div>
                            <div class="meta-item">
                                <span class="meta-label">Status:</span> 
                                <span style="text-decoration: line-through; color: #64748b; margin-right: 8px;">${oldStatus}</span>
                                <span style="color: #64748b; margin-right: 8px;">&rarr;</span>
                                <strong style="color: #10b981;">${newStatus}</strong>
                            </div>
                        </div>
                    </div>
                    
                    <div class="button-container">
                        <a href="${appUrl}/employee/tasks" class="button">View Tasks</a>
                    </div>
                </div>
                <div class="footer">
                    This is an automated notification from Time-N-Trace. Please do not reply directly to this email.
                </div>
            </div>
        </body>
        </html>
    `;

    try {
        console.log(`Sending task status update email to ${email} via ${host}...`);
        const info = await transporter.sendMail({
            from: `"${fromName}" <${fromAddress}>`,
            to: email,
            subject: `Task Status Updated: ${taskName} to "${newStatus}"`,
            html: htmlContent,
        });

        console.log("Task status update email sent successfully: %s", info.messageId);
        return info;
    } catch (error: any) {
        console.error("Error sending task status update email:", error.message || error);
        throw new Error(`SMTP Error: ${error.message || "Failed to send email"}`);
    }
}

export async function sendTaskMentionEmail({
    email,
    recipientName,
    taskName,
    projectName,
    taggedBy,
    commentContent
}: {
    email: string;
    recipientName: string;
    taskName: string;
    projectName: string;
    taggedBy: string;
    commentContent: string;
}) {
    if (!(await shouldSendNotification(email, 'taskMention'))) {
        console.log(`Skipping task mention email to ${email} (task mention notifications disabled)`);
        return;
    }

    const host = process.env.EMAIL_HOST || "sandbox.smtp.mailtrap.io";
    const port = Number(process.env.EMAIL_PORT) || 587;
    const secure = process.env.EMAIL_SECURE === "true";
    const user = process.env.EMAIL_USER;
    const pass = process.env.EMAIL_PASSWORD;
    const fromAddress = process.env.EMAIL_FROM_ADDRESS || "admin@timey.com";
    const fromName = process.env.EMAIL_FROM_NAME || "Time-N-Trace";
    
    if (!user || !pass) {
        console.warn("EMAIL_USER or EMAIL_PASSWORD not set. Cannot send email.");
        throw new Error("Mail credentials are not configured on this server");
    }

    const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
        logger: true,
        debug: true,
        connectionTimeout: 10000,
        socketTimeout: 15000
    });

    const appUrl = process.env.NEXT_PUBLIC_APP_URL || "https://timentrace.com";

    const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>You were tagged in a task discussion</title>
            <style>
                body {
                    font-family: 'Inter', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
                    background-color: #f8fafc;
                    color: #1e293b;
                    margin: 0;
                    padding: 0;
                }
                .container {
                    max-width: 600px;
                    margin: 40px auto;
                    background-color: #ffffff;
                    border-radius: 16px;
                    box-shadow: 0 10px 25px rgba(0, 0, 0, 0.05);
                    border: 1px solid #e2e8f0;
                    overflow: hidden;
                }
                .header {
                    background: linear-gradient(135deg, #0078d4 0%, #004578 100%);
                    padding: 35px 20px;
                    text-align: center;
                    color: #ffffff;
                }
                .header h1 {
                    margin: 0;
                    font-size: 24px;
                    font-weight: 700;
                    letter-spacing: -0.5px;
                }
                .content {
                    padding: 30px;
                }
                .greeting {
                    font-size: 18px;
                    font-weight: 600;
                    margin-top: 0;
                    margin-bottom: 12px;
                    color: #0f172a;
                }
                .intro {
                    font-size: 15px;
                    line-height: 1.6;
                    color: #475569;
                    margin-bottom: 25px;
                }
                .task-card {
                    background-color: #f8fafc;
                    border: 1px solid #e2e8f0;
                    border-radius: 12px;
                    padding: 24px;
                    margin-bottom: 25px;
                }
                .task-title {
                    font-size: 20px;
                    font-weight: 700;
                    color: #0f172a;
                    margin-top: 0;
                    margin-bottom: 15px;
                    border-left: 4px solid #0078d4;
                    padding-left: 12px;
                }
                .comment-quote {
                    background-color: #ffffff;
                    border-left: 3px solid #e2e8f0;
                    padding: 12px 16px;
                    margin-top: 15px;
                    border-radius: 4px;
                    font-style: italic;
                    color: #334155;
                    font-size: 14px;
                }
                .button-container {
                    text-align: center;
                    margin-top: 30px;
                    margin-bottom: 10px;
                }
                .button {
                    background-color: #0078d4;
                    color: #ffffff !important;
                    padding: 12px 30px;
                    text-decoration: none;
                    border-radius: 8px;
                    font-weight: 600;
                    display: inline-block;
                }
                .footer {
                    background-color: #f1f5f9;
                    padding: 20px;
                    text-align: center;
                    font-size: 12px;
                    color: #64748b;
                    border-top: 1px solid #e2e8f0;
                }
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h1>Tagged in Discussion</h1>
                </div>
                <div class="content">
                    <div class="greeting">Hello, ${recipientName}!</div>
                    <div class="intro"><strong>${taggedBy}</strong> tagged you in a discussion on task <strong>"${taskName}"</strong> (Project: ${projectName}).</div>
                    
                    <div class="task-card">
                        <div class="task-title">${taskName}</div>
                        <div style="font-weight: 600; font-size: 13px; color: #475569;">Comment details:</div>
                        <div class="comment-quote">
                            "${commentContent}"
                        </div>
                    </div>
                    
                    <div class="button-container">
                        <a href="${appUrl}/employee/tasks" class="button">View Task Discussion</a>
                    </div>
                </div>
                <div class="footer">
                    This is an automated notification from Time-N-Trace. Please do not reply directly to this email.
                </div>
            </div>
        </body>
        </html>
    `;

    try {
        console.log(`Sending task mention email to ${email} via ${host}...`);
        const info = await transporter.sendMail({
            from: `"${fromName}" <${fromAddress}>`,
            to: email,
            subject: `${taggedBy} tagged you in task: ${taskName}`,
            html: htmlContent,
        });

        console.log("Task mention email sent successfully: %s", info.messageId);
        return info;
    } catch (error: any) {
        console.error("Error sending task mention email:", error.message || error);
        throw new Error(`SMTP Error: ${error.message || "Failed to send email"}`);
    }
}


