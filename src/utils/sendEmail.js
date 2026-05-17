import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

/**
 * @desc    Send email utility
 * @param   {Object} options - {email, subject, message}
 */
const sendEmail = async (options) => {
  // 1. Create a transporter (using SMTP)
  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  // 2. Define email options
  const mailOptions = {
    from: `${process.env.FROM_NAME} <${process.env.FROM_EMAIL}>`,
    to: options.email,
    subject: options.subject,
    text: options.message,
    // html: options.html, // Optional: for HTML emails
  };

  // 3. Send the email
  await transporter.sendMail(mailOptions);
};

export { sendEmail };
