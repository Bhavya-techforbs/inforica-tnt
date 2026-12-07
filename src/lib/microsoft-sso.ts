import { decodeJwt } from "jose";

export interface MicrosoftConfig {
  clientId: string;
  clientSecret: string;
  tenantId: string;
  redirectUri: string;
}

export function getMicrosoftConfig(): MicrosoftConfig {
  const clientId =
    process.env.MICROSOFT_ENTRA_CLIENT_ID ||
    process.env.AZURE_AD_CLIENT_ID ||
    "";
  const clientSecret =
    process.env.MICROSOFT_ENTRA_CLIENT_SECRET ||
    process.env.AZURE_AD_CLIENT_SECRET ||
    "";
  const tenantId =
    process.env.MICROSOFT_ENTRA_TENANT_ID ||
    process.env.AZURE_AD_TENANT_ID ||
    "organizations"; // "organizations" allows all work/school M365 accounts

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"
  ).replace(/\/+$/, "");
  const redirectUri =
    process.env.MICROSOFT_ENTRA_REDIRECT_URI ||
    `${appUrl}/api/auth/callback/microsoft`;

  return { clientId, clientSecret, tenantId, redirectUri };
}

/**
 * Builds the Microsoft OAuth 2.0 authorization URL for Organization accounts.
 */
export function buildMicrosoftAuthorizeUrl(state: string): string {
  const { clientId, tenantId, redirectUri } = getMicrosoftConfig();

  const params = new URLSearchParams({
    client_id: clientId,
    response_type: "code",
    redirect_uri: redirectUri,
    response_mode: "query",
    scope: "openid profile email User.Read",
    state,
    prompt: "select_account",
  });

  return `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/authorize?${params.toString()}`;
}

/**
 * Exchanges authorization code for access and ID tokens.
 */
export async function exchangeCodeForTokens(code: string): Promise<{
  idToken: string;
  accessToken: string;
  expiresIn: number;
}> {
  const { clientId, clientSecret, tenantId, redirectUri } = getMicrosoftConfig();

  const tokenEndpoint = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`;

  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    scope: "openid profile email User.Read",
    code,
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });

  const response = await fetch(tokenEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Microsoft token exchange error:", errorText);
    throw new Error(`Failed to exchange code with Microsoft: ${response.statusText}`);
  }

  const data = await response.json();
  return {
    idToken: data.id_token,
    accessToken: data.access_token,
    expiresIn: data.expires_in,
  };
}

export interface MicrosoftUserClaims {
  tid: string; // Azure AD Tenant ID (GUID)
  oid: string; // User Object ID
  email: string;
  name: string;
  givenName?: string;
  familyName?: string;
}

/**
 * Decodes and extracts user claims from Microsoft ID Token.
 */
export function parseMicrosoftIdToken(idToken: string): MicrosoftUserClaims {
  const payload: any = decodeJwt(idToken);

  const email = (
    payload.email ||
    payload.preferred_username ||
    payload.upn ||
    ""
  ).toLowerCase().trim();

  return {
    tid: payload.tid || "",
    oid: payload.oid || payload.sub || "",
    email,
    name: payload.name || `${payload.given_name || ""} ${payload.family_name || ""}`.trim() || email,
    givenName: payload.given_name,
    familyName: payload.family_name,
  };
}

/**
 * Calls Microsoft Graph API to fetch full user profile.
 */
export async function fetchMicrosoftGraphProfile(accessToken: string) {
  try {
    const res = await fetch("https://graph.microsoft.com/v1.0/me", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    });

    if (!res.ok) {
      console.warn("Could not fetch Microsoft Graph profile, falling back to id_token claims");
      return null;
    }

    return await res.json();
  } catch (error) {
    console.warn("Microsoft Graph /me fetch failed:", error);
    return null;
  }
}

