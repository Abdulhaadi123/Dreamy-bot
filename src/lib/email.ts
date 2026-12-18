import sgMail from "@sendgrid/mail";

sgMail.setApiKey(process.env.SEND_GRID_API_KEY!);

const SENDER = { name: "DreamyBot", email: "no-reply@dreamybot.com" };

const dreamReportHtml = (userName: string, dreamTitle: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    @font-face {
      font-family: 'Manrope';
      font-style: normal;
      font-weight: 400;
      src: url(https://fonts.gstatic.com/s/manrope/v20/xn7_YHE41ni1AdIRqAuZuw1Bx9mbZk79FO_F.ttf) format('truetype');
    }
    @font-face {
      font-family: 'Manrope';
      font-style: normal;
      font-weight: 600;
      src: url(https://fonts.gstatic.com/s/manrope/v20/xn7_YHE41ni1AdIRqAuZuw1Bx9mbZk4jE-_F.ttf) format('truetype');
    }
    @font-face {
      font-family: 'Manrope';
      font-style: normal;
      font-weight: 700;
      src: url(https://fonts.gstatic.com/s/manrope/v20/xn7_YHE41ni1AdIRqAuZuw1Bx9mbZk4aE-_F.ttf) format('truetype');
    }
    body {
      margin: 0;
      padding: 40px 20px;
      font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      background-color: #ffffff;
      color: #000000;
    }
    .container {
      max-width: 600px;
      margin: 0 auto;
    }
    .body-text {
      font-size: 16px;
      line-height: 1.6;
      margin: 0 0 20px;
    }
    .note {
      font-size: 13px;
      line-height: 1.5;
      color: #555555;
      margin: 0;
    }
  </style>
</head>
<body>
  <div class="container">
    <p class="body-text">Hi ${userName},</p>
    <p class="body-text">Your export is ready. Attached is the full transcript for &#8220;<strong>${dreamTitle}</strong>.&#8221; For your privacy, please keep this file in a secure place.</p>
    <p class="body-text">If you have any trouble opening this file, please let us know.</p>
    <p class="body-text">Sweet dreams,<br>The DreamyBot Team</p>
    <p class="note">Note: This email contains a transcript of an AI-generated conversation for personal reflection purposes. If you did not request this export, please contact support.</p>
  </div>
</body>
</html>
`;

export async function sendDreamReportEmail(
  to: string,
  userName: string,
  dreamTitle: string,
  pdfBuffer: Buffer
): Promise<void> {
  const safeFilename = dreamTitle
    .trim()
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .replace(/\s+/g, "-")
    .slice(0, 100);

  const msg = {
    to,
    from: SENDER,
    subject: `Your Export is Ready: ${dreamTitle}`,
    html: dreamReportHtml(userName, dreamTitle),
    attachments: [
      {
        content: pdfBuffer.toString("base64"),
        filename: `${safeFilename}.pdf`,
        type: "application/pdf",
        disposition: "attachment" as const,
      },
    ],
  };

  await sgMail.send(msg);
}

export async function sendHealthAlertEmail(
  to: string | string[],
  errorDetails: string,
  curlCommand: string,
  stackTrace?: string
): Promise<void> {
  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <style>
    body { font-family: sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 800px; margin: 20px auto; padding: 20px; border: 1px solid #ddd; border-radius: 8px; }
    .header { background: #f8d7da; color: #721c24; padding: 15px; border-radius: 4px; margin-bottom: 20px; }
    pre { background: #f4f4f4; padding: 15px; border-radius: 4px; overflow-x: auto; border: 1px solid #ccc; font-size: 13px; }
    h3 { margin-top: 20px; border-bottom: 2px solid #eee; padding-bottom: 5px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>AI Server Health Alert</h1>
      <p>The health check for the AI server failed at <strong>${new Date().toISOString()}</strong>.</p>
    </div>
    
    <h3>Error Details:</h3>
    <pre>${errorDetails}</pre>
    
    <h3>CURL Command to Reproduce:</h3>
    <pre>${curlCommand}</pre>
    
    ${stackTrace ? `<h3>Stack Trace:</h3><pre>${stackTrace}</pre>` : ""}
    
    <p>Please investigate the AI server's health immediately.</p>
  </div>
</body>
</html>
  `;

  const msg = {
    to,
    from: SENDER,
    subject: `ALERT: AI Server Health Check Failed`,
    html,
  };

  await sgMail.send(msg);
}
