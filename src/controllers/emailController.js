const EmailService = require('../services/emailService');

class EmailController {
  constructor() {
    this.emailService = new EmailService();
  }

  /**
   * Send email (transcript or feedback)
   * POST /api/email
   */
  async sendEmail(req, res) {
    try {
      console.log('📧 Email request received');
      
      const { emailType, userEmail, transcript, headline, feedback, recordingId } = req.body;

      // Validate required fields
      if (!emailType || !userEmail) {
        return res.status(400).json({
          error: 'Missing required fields',
          message: 'Both emailType and userEmail are required',
          required: ['emailType', 'userEmail']
        });
      }

      // Validate email format
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(userEmail)) {
        return res.status(400).json({
          error: 'Invalid email format',
          message: 'Please provide a valid email address'
        });
      }

      let emailResult = null;

      // Handle different email types
      switch (emailType) {
        case 'transcript':
          if (!transcript || !headline) {
            return res.status(400).json({
              error: 'Missing transcript data',
              message: 'Both transcript and headline are required for transcript emails',
              required: ['transcript', 'headline']
            });
          }

          console.log(`📧 Sending transcript email to: ${userEmail}`);
          emailResult = await this.emailService.sendTranscriptEmail({
            userEmail,
            transcript,
            headline,
            recordingId: recordingId || this.generateRecordingId(userEmail)
          });
          break;

        case 'feedback':
          if (!feedback) {
            return res.status(400).json({
              error: 'Missing feedback',
              message: 'Feedback text is required for feedback emails',
              required: ['feedback']
            });
          }

          // Validate feedback length
          if (feedback.trim().length < 10) {
            return res.status(400).json({
              error: 'Feedback too short',
              message: 'Feedback must be at least 10 characters long'
            });
          }

          if (feedback.trim().length > 1000) {
            return res.status(400).json({
              error: 'Feedback too long',
              message: 'Feedback must be less than 1000 characters'
            });
          }

          console.log(`📧 Sending feedback email from: ${userEmail}`);
          emailResult = await this.emailService.sendFeedbackEmail({
            userEmail,
            feedback: feedback.trim()
          });
          break;

        default:
          return res.status(400).json({
            error: 'Invalid email type',
            message: 'emailType must be either "transcript" or "feedback"',
            allowedTypes: ['transcript', 'feedback']
          });
      }

      console.log('✅ Email sent successfully');

      res.status(200).json({
        success: true,
        message: `${emailType} email sent successfully`,
        data: {
          emailType,
          messageId: emailResult.messageId,
          sentAt: emailResult.timestamp,
          userEmail,
          recordingId: emailResult.recordingId || recordingId
        }
      });

    } catch (error) {
      console.error('❌ Email sending error:', error);
      
      res.status(500).json({
        error: 'Email sending failed',
        message: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Test email service configuration
   * GET /api/email/test
   */
  async testEmailService(req, res) {
    try {
      console.log('🧪 Testing email service configuration...');
      
      const testResult = await this.emailService.testConfiguration();
      
      if (testResult.success) {
        res.status(200).json({
          success: true,
          message: 'Email service is properly configured',
          data: testResult
        });
      } else {
        res.status(503).json({
          success: false,
          message: 'Email service configuration issue',
          error: testResult.error,
          details: testResult.details
        });
      }

    } catch (error) {
      console.error('❌ Email service test error:', error);
      res.status(500).json({
        error: 'Email service test failed',
        message: error.message
      });
    }
  }

  /**
   * Get email service health status
   * GET /api/email/health
   */
  async getEmailHealth(req, res) {
    try {
      const hasMailgunKey = !!process.env.MAILGUN_API_KEY;
      const hasMailgunDomain = !!process.env.MAILGUN_DOMAIN;
      
      const healthStatus = {
        service: 'Email Service',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        checks: {
          mailgun: hasMailgunKey && hasMailgunDomain ? 'configured' : 'missing',
          environment: process.env.NODE_ENV || 'development'
        }
      };

      if (!hasMailgunKey || !hasMailgunDomain) {
        healthStatus.status = 'degraded';
        healthStatus.message = 'Mailgun configuration incomplete';
      }

      res.status(200).json(healthStatus);

    } catch (error) {
      console.error('❌ Email health check error:', error);
      res.status(500).json({
        service: 'Email Service',
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Generate unique recording ID if not provided
   * @param {string} userEmail - User's email address
   * @param {string} filename - Optional filename
   * @returns {string} Unique recording identifier
   */
  generateRecordingId(userEmail, filename = '') {
    const timestamp = Date.now();
    const emailHash = require('crypto').createHash('md5').update(userEmail.toLowerCase()).digest('hex').substring(0, 8);
    const filenameHash = filename ? require('crypto').createHash('md5').update(filename).digest('hex').substring(0, 8) : 'no_file';
    return `rec_${emailHash}_${filenameHash}_${timestamp}`;
  }
}

module.exports = EmailController; 