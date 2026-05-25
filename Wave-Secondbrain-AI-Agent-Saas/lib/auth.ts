import { betterAuth } from "better-auth";
import { bearer, twoFactor, haveIBeenPwned, captcha } from "better-auth/plugins";
import { passkey } from "@better-auth/passkey";
import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "./prisma";
import { createAuthMiddleware, APIError } from "better-auth/api";

const tempEmailDomains = [
  "yopmail.com", "mailinator.com", "tempmail.com", "10minutemail.com",
  "dispostable.com", "guerrillamail.com", "trashmail.com", "getairmail.com",
  "sharklasers.com", "temp-mail.org", "maildrop.cc", "disposable.com",
  "burnermail.io", "tempmailo.com", "10minutemail.co.za", "10minutemail.drak.net",
  "10minutemail.net", "10minutemail.org", "33mail.com", "anonymbox.com",
  "boun.cr", "boximail.com", "despam.it", "discard.email", "discardmail.com",
  "discardmail.de", "dispostable.com", "dodgeit.com", "drdrb.net", "emlpro.com",
  "emlten.com", "emltmp.com", "fakeinbox.com", "fastmail.co.uk", "freeletter.me",
  "getairmail.com", "grr.la", "guerrillamail.biz", "guerrillamail.block",
  "guerrillamail.com", "guerrillamail.de", "guerrillamail.net", "guerrillamail.org",
  "guerrillamailblock.com", "harakirimail.com", "hmamail.com", "instantaddr.num",
  "instantaddr.temp", "inboxkitten.com", "jetable.org", "koszmail.pl",
  "letthemeatspam.com", "mail-temporaire.fr", "mailcatch.com", "mailcheck.de",
  "mailchecker.net", "mailexpire.com", "mailnesia.com", "mailnull.com",
  "mailphat.com", "mailrun.xyz", "mailsb.com", "mailtothis.com",
  "meltmail.com", "mintemail.com", "mymail-temporary.com", "mytrashmail.com",
  "noclickemail.com", "objectmail.com", "pichumail.com", "safetymail.info",
  "sendmeyouremail.com", "slipry.net", "spambox.us", "spamcorptastic.com",
  "spamdecoy.net", "spamgourmet.com", "spamherder.com", "spaminator.de",
  "spamsink.com", "sudomail.com", "tempail.com", "tempemail.co",
  "tempexpired.com", "temphouse.com", "tempinbox.com", "tempmail.net",
  "tempmail.org", "tempmail.plus", "tempmailaddress.com", "tempmailo.com",
  "tempm.com", "temporary-email.org", "throwawaymail.com", "trash-mail.com",
  "trashmail.fr", "trashmail.me", "trashmail.net", "webmail-temporary.com",
  "yopmail.fr", "yopmail.net", "zipmail.com"
];

const socialProviders: any = {};
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  socialProviders.google = {
    clientId: process.env.GOOGLE_CLIENT_ID.trim(),
    clientSecret: process.env.GOOGLE_CLIENT_SECRET.trim(),
  };
}
if (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET) {
  socialProviders.github = {
    clientId: process.env.GITHUB_CLIENT_ID.trim(),
    clientSecret: process.env.GITHUB_CLIENT_SECRET.trim(),
  };
}

const sendVerificationEmail: any = async (args: any) => {
  const user = args.user as any;
  const url = args.url as any;
  if (!process.env.RESEND_API_KEY) {
    console.warn("No RESEND_API_KEY is configured. Verification URL:", url);
    return;
  }
  try {
    await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.RESEND_API_KEY.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: "FairArena Research <noreply@admin.fairarena.app>",
        to: user.email,
        subject: "Verify your email address - Wave AI",
        html: `
          <div style="font-family: sans-serif; padding: 20px; color: #333; max-width: 600px; margin: auto; border: 1px solid #eaeaea; border-radius: 8px;">
            <h2 style="color: #0070f3; margin-bottom: 20px;">Welcome to Wave AI!</h2>
            <p>Please click the button below to verify your email address and activate your account:</p>
            <div style="text-align: center; margin: 30px 0;">
              <a href="${url}" style="display: inline-block; padding: 12px 24px; background-color: #0070f3; color: white; text-decoration: none; border-radius: 6px; font-weight: bold; font-size: 16px;">Verify Email Address</a>
            </div>
            <p style="color: #666; font-size: 14px;">If the button doesn't work, copy and paste this link into your browser:</p>
            <p style="color: #666; font-size: 14px; word-break: break-all;"><a href="${url}">${url}</a></p>
            <hr style="border: 0; border-top: 1px solid #eaeaea; margin: 20px 0;" />
            <p style="color: #999; font-size: 12px;">Best regards,<br/>The Wave AI Team</p>
          </div>
        `,
      }),
    });
  } catch (err) {
    console.error("Failed to send verification email:", err);
  }
};

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 4,
    requireEmailVerification: false,
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail,
  },
  socialProviders,
  hooks: {
    before: createAuthMiddleware(async (ctx: any) => {
      if (ctx.path === "/sign-up/email") {
        const body = (ctx.body || {}) as any;
        if (body.email && typeof body.email === "string") {
          const domain = body.email.split("@")[1]?.toLowerCase();
          if (domain && tempEmailDomains.includes(domain)) {
            throw new APIError("BAD_REQUEST", {
              message: "Disposable or temporary email domains are not allowed."
            });
          }
        }
      }
    }),
  },
  plugins: [
    bearer(),
    twoFactor(),
    passkey(),
    haveIBeenPwned(),
    captcha({
      provider: "cloudflare-turnstile",
      secretKey: process.env.TURNSTILE_SECRET_KEY || "1x000000000000000000000000000000AA",
    }),
  ],
} as any);
