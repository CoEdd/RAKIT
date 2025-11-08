import nodemailer from 'nodemailer';

// Function to validate email configuration
function validateEmailConfig() {
  const { EMAIL_USER, EMAIL_PASS } = process.env;
  
  if (!EMAIL_USER || EMAIL_USER === 'your.email@gmail.com') {
    throw new Error('EMAIL_USER not properly configured in .env file');
  }
  
  if (!EMAIL_PASS || EMAIL_PASS === 'your_app_specific_password') {
    throw new Error('EMAIL_PASS not properly configured in .env file');
  }
  
  return true;
}

// Create reusable transporter with validation
function createTransporter() {
  validateEmailConfig();
  
  console.log('Creating email transporter with user:', process.env.EMAIL_USER);
  
  return nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS
    }
  });
}

export async function sendReportEmail(recipientEmail, name, pdfBuffer, reportId) {
  try {
    console.log(`Attempting to send email to ${recipientEmail} for report ${reportId}`);
    
    const transporter = createTransporter();
    
    const mailOptions = {
      from: process.env.EMAIL_USER,
      to: recipientEmail,
      subject: 'Your Medical Consultation Report',
      text: `Dear ${name},\n\nPlease find attached your medical consultation report.\n\nReport ID: ${reportId}\n\nBest regards,\nRAKIT Medical Team`,
      attachments: [
        {
          filename: `medical-report-${reportId}.pdf`,
          content: pdfBuffer,
          contentType: 'application/pdf'
        }
      ]
    };

    console.log('Sending email with options:', {
      to: mailOptions.to,
      subject: mailOptions.subject,
      attachmentName: mailOptions.attachments[0].filename,
      pdfSize: pdfBuffer.length
    });

    const result = await transporter.sendMail(mailOptions);
    console.log('Email sent successfully:', result);
    return result;
  } catch (error) {
    console.error('Error sending email:', error);
    throw error;
  }
}

// Expose a verification helper so other modules can check SMTP connectivity
export async function verifyTransporter() {
  try {
    console.log('Verifying email transporter...');
    const transporter = createTransporter();
    const result = await transporter.verify();
    console.log('Transporter verify result:', result);
    return result;
  } catch (err) {
    console.error('Transporter verification failed:', err);
    throw err;
  }
}