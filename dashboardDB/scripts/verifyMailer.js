import dotenv from 'dotenv';
import { verifyTransporter } from '../utils/emailService.js';

dotenv.config();

(async () => {
  try {
    console.log('EMAIL_USER from env:', process.env.EMAIL_USER ? 'set' : 'NOT SET');
    const res = await verifyTransporter();
    console.log('Transporter verify result:', res);
    process.exit(0);
  } catch (err) {
    console.error('Transporter verify failed:', err.message || err);
    process.exit(1);
  }
})();
