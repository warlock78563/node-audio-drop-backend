const express = require('express');
const EmailController = require('../controllers/emailController');

const router = express.Router();
const emailController = new EmailController();

/**
 * @route   POST /api/email
 * @desc    Send email (transcript or feedback)
 * @access  Public
 * @body    { 
 *   emailType: 'transcript' | 'feedback',
 *   userEmail: string,
 *   transcript?: string,      // required for transcript emails
 *   headline?: string,        // required for transcript emails
 *   feedback?: string,        // required for feedback emails
 *   recordingId?: string      // optional for transcript emails
 * }
 */
router.post('/', 
  emailController.sendEmail.bind(emailController)
);

/**
 * @route   GET /api/email/test
 * @desc    Test email service configuration
 * @access  Public
 */
router.get('/test', 
  emailController.testEmailService.bind(emailController)
);

/**
 * @route   GET /api/email/health
 * @desc    Get email service health status
 * @access  Public
 */
router.get('/health', 
  emailController.getEmailHealth.bind(emailController)
);

module.exports = router; 