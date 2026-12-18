import sgMail from "@sendgrid/mail";

sgMail.setApiKey(process.env.SEND_GRID_API_KEY!);

const returnHtml = (code: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    body {
      margin: 0; padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      background-color: #f4f6f8;
      color: #000000;
    }
    .container {
      max-width: 600px;
      margin: 40px auto;
      background: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    .header {
      text-align: center;
      padding: 30px 20px 10px;
    }
    .header img {
      width: 80px;
      height: auto;
    }
    .header h1 {
      margin: 12px 0 8px;
      font-size: 24px;
      color: #000000;
    }
    .header p {
      margin: 0;
      font-size: 16px;
      color: #555555;
    }
    .divider {
      height: 1px;
      background: #e0e0e0;
      margin: 20px 0;
    }
    .content {
      padding: 0 20px 30px;
      text-align: left;
    }
    .content p {
      margin: 0 0 16px;
      font-size: 16px;
      line-height: 1.5;
    }
    .otp-block {
      display: block;
      max-width: 240px;
      margin: 20px auto;
      padding: 18px 0;
      font-size: 32px;
      font-weight: bold;
      text-align: center;
      color: #6B5190;
      background-color: #f0f0f0;
      border: 2px solid #cccccc;
      border-radius: 6px;
      letter-spacing: 4px;
    }
    @media (max-width: 480px) {
      .header img { width: 60px; }
      .otp-block { font-size: 28px; max-width: 200px; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <img src="https://dreamy-bot-files.s3.us-east-1.amazonaws.com/profile-pics/1753283582988-dreamy_bot_icon.png" alt="DreamyBot Icon" />
      <h1>DreamyBot</h1>
      <p>Your friendly verification assistant</p>
    </div>

    <div class="divider"></div>

    <div class="content">
      <p>Hello,</p>
      <p>Thank you for signing up! Use the verification code below to confirm your email address.</p>

      <span class="otp-block">${code}</span>

      <p>This code will expire in <strong>15 minutes</strong>. For security reasons, please do not share this code with anyone.</p>
      <p>If you did not request this, please ignore this email.</p>
    </div>
  </div>
</body>
</html>
`;

const forgetReturnHtml = (code: string) => `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8"/>
  <meta name="viewport" content="width=device-width, initial-scale=1.0"/>
  <style>
    body {
      margin: 0; padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans‑serif;
      background-color: #f4f6f8;
      color: #000000;
    }
    .container {
      max-width: 600px;
      margin: 40px auto;
      background: #ffffff;
      border-radius: 8px;
      overflow: hidden;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }
    .header {
      text-align: center;
      padding: 30px 20px 10px;
    }
    .header img {
      width: 80px;
      height: auto;
    }
    .header h1 {
      margin: 12px 0 8px;
      font-size: 24px;
      color: #000000;
    }
    .header p {
      margin: 0;
      font-size: 16px;
      color: #555555;
    }
    .divider {
      height: 1px;
      background: #e0e0e0;
      margin: 20px 0;
    }
    .content {
      padding: 0 20px 30px;
      text-align: left;
    }
    .content p {
      margin: 0 0 16px;
      font-size: 16px;
      line-height: 1.5;
    }
    .otp-block {
      display: block;
      max-width: 240px;
      margin: 20px auto;
      padding: 18px 0;
      font-size: 32px;
      font-weight: bold;
      text-align: center;
      color: #6B5190;
      background-color: #f0f0f0;
      border: 2px solid #cccccc;
      border-radius: 6px;
      letter-spacing: 4px;
    }
    @media (max-width: 480px) {
      .header img { width: 60px; }
      .otp-block { font-size: 28px; max-width: 200px; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <img src="https://dreamy-bot-files.s3.us-east-1.amazonaws.com/profile-pics/1753283582988-dreamy_bot_icon.png" alt="DreamyBot Icon" />
      <h1>DreamyBot</h1>
      <p>Your friendly verification assistant</p>
    </div>

    <div class="divider"></div>

    <div class="content">
      <p>Hello,</p>
      <p>We received a request to reset your password. Use the code below to reset your password:</p>

      <span class="otp-block">${code}</span>

      <p>This code will expire in <strong>15 minutes</strong>. For security reasons, please do not share this code with anyone.</p>
      <p>If you did not request a password reset, you can safely ignore this email.</p>
    </div>
  </div>
</body>
</html>
`;

export const sendEmailVerification = async (user: {
  email: string;
  verificationCode: string;
}) => {
  try {
    const code = user?.verificationCode;
    const msg = {
      to: user?.email,
      from: {
        name: "DreamyBot",
        email: "no-reply@dreamybot.com",
      },
      subject: "Email Verification OTP",
      html: returnHtml(code),
    };
    await sgMail.send(msg);
  } catch (error) {
    console.log(error);
  }
};

export const forgetPasswordEmail = async (user: {
  email: string;
  verificationCode: string;
}) => {
  try {
    const code = user?.verificationCode;
    const msg = {
      to: user?.email,
      from: {
        name: "DreamyBot",
        email: "no-reply@dreamybot.com",
      },
      subject: "Password Reset Verification Code",
      html: forgetReturnHtml(code),
    };
    await sgMail.send(msg);
  } catch (error) {
    console.log(error);
  }
};
