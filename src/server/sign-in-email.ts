import { SIGN_IN_CODE_TTL_MINUTES, website_name } from "@/lib/constants";
import { env } from "cloudflare:workers";

/**
 * The code leads the subject, where phones and mail apps look for one to
 * offer, and where it shows in a notification without opening the email.
 */
export function signInEmail(code: string) {
  const expiry = `It works once and expires in ${SIGN_IN_CODE_TTL_MINUTES} minutes.`;
  const ignore =
    "If you didn't try to sign in, ignore this email. Don't share the code with anyone.";
  return {
    subject: `${code} is your ${website_name} sign-in code`,
    text: `Your ${website_name} sign-in code is ${code}\n\n${expiry}\n\n${ignore}\n`,
    html: `<!doctype html>
<html lang="en">
<body style="margin:0;padding:32px 16px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:15px;line-height:1.5;color:#18181b;background:#ffffff">
<div style="max-width:420px;margin:0 auto">
<p style="margin:0 0 24px;font-weight:600">${website_name}</p>
<p style="margin:0 0 12px">Your sign-in code is</p>
<p style="margin:0 0 24px;font-size:32px;font-weight:600;letter-spacing:6px">${code}</p>
<p style="margin:0 0 12px">${expiry}</p>
<p style="margin:0;color:#71717a;font-size:13px">${ignore}</p>
</div>
</body>
</html>`,
  };
}

export async function sendSignInEmail(to: string, code: string): Promise<void> {
  await env.EMAIL.send({
    to,
    from: { email: env.AUTH_EMAIL_FROM, name: website_name },
    ...signInEmail(code),
  });
}
