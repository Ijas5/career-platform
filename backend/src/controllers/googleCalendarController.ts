
import { Request, Response } from "express";
import { randomBytes } from "crypto";
import { readFile, writeFile } from "fs/promises";
import path from "path";

import { createGoogleOAuthClient } from "../config/googleCalendar";

const oauthStates = new Map<string, number>();

function isLocalDevelopment(): boolean {
  return process.env.NODE_ENV !== "production";
}

export function startGoogleCalendarOAuth(
  _req: Request,
  res: Response
) {
  if (!isLocalDevelopment()) {
    return res.status(403).send("OAuth setup is disabled here.");
  }

  try {
    const oauthClient = createGoogleOAuthClient();
    const state = randomBytes(32).toString("hex");

    // State expires after 10 minutes.
    oauthStates.set(state, Date.now() + 10 * 60 * 1000);

    const authorizationUrl = oauthClient.generateAuthUrl({
      access_type: "offline",
      prompt: "consent",
      scope: [
        "https://www.googleapis.com/auth/calendar.events",
      ],
      state,
    });

    return res.redirect(authorizationUrl);
  } catch (error) {
    console.error("Google OAuth start failed:", error);
    return res.status(500).send(
      "Unable to start Google Calendar authorization. Check backend configuration."
    );
  }
}

export async function googleCalendarOAuthCallback(
  req: Request,
  res: Response
) {
  if (!isLocalDevelopment()) {
    return res.status(403).send("OAuth setup is disabled here.");
  }

  const code =
    typeof req.query.code === "string" ? req.query.code : null;

  const state =
    typeof req.query.state === "string" ? req.query.state : null;

  if (req.query.error) {
    return res.status(400).send(
      "Google authorization was cancelled or denied. You can close this page."
    );
  }

  if (!code || !state) {
    return res.status(400).send("Missing OAuth authorization details.");
  }

  const expiresAt = oauthStates.get(state);
  oauthStates.delete(state);

  if (!expiresAt || expiresAt < Date.now()) {
    return res.status(400).send(
      "Authorization session expired or is invalid. Start the connection again."
    );
  }

  try {
    const oauthClient = createGoogleOAuthClient();
    const { tokens } = await oauthClient.getToken(code);

    if (!tokens.refresh_token) {
      return res.status(400).send(
        "Google did not provide a refresh token. Start again and approve access."
      );
    }

    const envPath = path.resolve(process.cwd(), ".env");
    let envContent = "";

    try {
      envContent = await readFile(envPath, "utf8");
    } catch {
      return res.status(500).send(
        "Backend .env file was not found. Check the backend working directory."
      );
    }

    const refreshTokenLine = `GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}`;

    if (/^GOOGLE_REFRESH_TOKEN=.*$/m.test(envContent)) {
      envContent = envContent.replace(
        /^GOOGLE_REFRESH_TOKEN=.*$/m,
        refreshTokenLine
      );
    } else {
      envContent = `${envContent.trimEnd()}\n${refreshTokenLine}\n`;
    }

    await writeFile(envPath, envContent, "utf8");

    // Make the token available to this running backend process too.
    process.env.GOOGLE_REFRESH_TOKEN = tokens.refresh_token;

    return res.status(200).send(`
      <!doctype html>
      <html>
        <head>
          <title>Google Calendar Connected</title>
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <style>
            body {
              font-family: Arial, sans-serif;
              max-width: 600px;
              margin: 80px auto;
              padding: 24px;
              line-height: 1.6;
              text-align: center;
            }
            h2 { color: #188038; }
          </style>
        </head>
        <body>
          <h2>Google Calendar connected successfully!</h2>
          <p>Your refresh token has been saved in the backend .env file.</p>
          <p>You can close this page and return to your project.</p>
        </body>
      </html>
    `);
  } catch (error) {
    console.error("Google OAuth callback failed:", error);
    return res.status(500).send(
      "Google authorization failed. Check the backend terminal for details."
    );
  }
}
