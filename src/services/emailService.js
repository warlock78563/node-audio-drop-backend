const formData = require('form-data');
const Mailgun = require('mailgun.js');
const path = require('path');

class EmailService {
  constructor() {
    this.mailgun = new Mailgun(formData);
    this.client = this.mailgun.client({
      username: 'api',
      key: process.env.MAILGUN_API_KEY,
      url: 'https://api.eu.mailgun.net'
    });
    this.domain = process.env.MAILGUN_DOMAIN;
    
    console.log('🔧 EmailService initialized:');
    console.log(`   Domain: ${this.domain}`);
    console.log(`   API Key: ${process.env.MAILGUN_API_KEY ? '✅ Set' : '❌ Missing'}`);
    console.log(`   Endpoint: https://api.eu.mailgun.net (EU Region)`);
  }

  /**
   * Send transcript email to user
   * @param {Object} params - Email parameters
   * @param {string} params.userEmail - Recipient email
   * @param {string} params.transcript - Transcribed text
   * @param {string} params.headline - Generated headline
   * @param {string} params.recordingId - Unique recording identifier
   * @returns {Promise<Object>} Email result
   */
  async sendTranscriptEmail({ userEmail, transcript, headline, recordingId }) {
    try {
      console.log(`📧 Sending transcript email to: ${userEmail}`);
      
      if (!this.domain || !process.env.MAILGUN_API_KEY) {
        throw new Error('Mailgun configuration missing');
      }

      const unsubscribeToken = this.generateUnsubscribeToken(userEmail, recordingId);
      const unsubscribeUrl = `${process.env.APP_URL || 'https://ideadrop.app'}/unsubscribe?token=${unsubscribeToken}`;

      const emailData = {
        from: `IdeaDrop <postmaster@${this.domain}>`,
        to: [userEmail],
        subject: `🎯 Your Idea Summary: ${headline}`,
        html: this.generateTranscriptEmailHTML(transcript, headline, userEmail),
        text: this.generateTranscriptEmailText(transcript, headline, userEmail),
        'h:Reply-To': 'noreply@ideadrop.app',
        'h:X-Recording-ID': recordingId,
        'h:X-Unsubscribe-Token': unsubscribeToken
      };

      console.log('emailData', emailData);

      const result = await this.client.messages.create(this.domain, emailData);
      
      console.log('✅ Transcript email sent successfully');
      return {
        success: true,
        messageId: result.id,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('❌ Transcript email failed:', error);
      throw new Error(`Email delivery failed: ${error.message}`);
    }
  }

  /**
   * Send feedback email to support
   * @param {Object} params - Feedback parameters
   * @param {string} params.userEmail - User's email address
   * @param {string} params.feedback - User's feedback message
   * @returns {Promise<Object>} Email result
   */
  async sendFeedbackEmail({ userEmail, feedback }) {
    try {
      console.log(`📧 Sending feedback email from: ${userEmail}`);
      
      const messageData = {
        from: `IdeaDrop Feedback <postmaster@${this.domain}>`,
        to: ['marcus@frictionventures.com'],
        subject: `💬 New Feedback from ${userEmail}`,
        html: this.generateFeedbackEmailHTML(userEmail, feedback),
        text: this.generateFeedbackEmailText(userEmail, feedback)
      };

      const result = await this.client.messages.create(this.domain, messageData);
      
      console.log('✅ Feedback email sent successfully');
      return {
        success: true,
        messageId: result.id,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      console.error('❌ Feedback email failed:', error);
      throw new Error(`Feedback email failed: ${error.message}`);
    }
  }

  /**
   * Generate unsubscribe token for email
   * @param {string} email - User email
   * @param {string} recordingId - Recording identifier
   * @returns {string} Unsubscribe token
   */
  generateUnsubscribeToken(email, recordingId) {
    const data = `${email}:${recordingId}:${Date.now()}`;
    return Buffer.from(data).toString('base64');
  }

  /**
   * Generate HTML email template for transcript
   * @param {string} transcript - Transcribed text
   * @param {string} headline - Generated headline
   * @param {string} unsubscribeUrl - Unsubscribe link
   * @returns {string} HTML email content
   */
  generateTranscriptEmailHTML(transcript, headline, unsubscribeUrl) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>IdeaDrop: ${headline}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; border-radius: 10px; text-align: center; margin-bottom: 30px; }
          .transcript { background: #f8f9fa; padding: 25px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
          .rating { text-align: center; margin: 30px 0; }
          .rating a { display: inline-block; margin: 0 5px; padding: 10px 20px; background: #667eea; color: white; text-decoration: none; border-radius: 25px; }
          .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee; color: #666; font-size: 14px; }
          .unsubscribe { text-align: center; margin-top: 20px; }
          .unsubscribe a { color: #666; text-decoration: none; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>🎵 IdeaDrop</h1>
            <h2>${headline}</h2>
          </div>
          
          <div class="transcript">
            <h3>📝 Your Voice Note Transcript</h3>
            <p>${transcript.replace(/\n/g, '<br>')}</p>
          </div>
          
          <div class="rating">
            <h3>How was this transcript?</h3>
            <a href="mailto:feedback@ideadrop.app?subject=Rating: 5 stars&body=Great transcript quality!">⭐⭐⭐⭐⭐</a>
            <a href="mailto:feedback@ideadrop.app?subject=Rating: 4 stars&body=Good transcript quality">⭐⭐⭐⭐</a>
            <a href="mailto:feedback@ideadrop.app?subject=Rating: 3 stars&body=Average transcript quality">⭐⭐⭐</a>
            <a href="mailto:feedback@ideadrop.app?subject=Rating: 2 stars&body=Below average transcript quality">⭐⭐</a>
            <a href="mailto:feedback@ideadrop.app?subject=Rating: 1 star&body=Poor transcript quality">⭐</a>
          </div>
          
          <div class="footer">
            <p>This email was generated by IdeaDrop - your personal voice note assistant.</p>
            <div class="unsubscribe">
              <a href="${unsubscribeUrl}">Unsubscribe from IdeaDrop emails</a>
            </div>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate plain text email for transcript
   * @param {string} transcript - Transcribed text
   * @param {string} headline - Generated headline
   * @param {string} unsubscribeUrl - Unsubscribe link
   * @returns {string} Plain text email content
   */
  generateTranscriptEmailText(transcript, headline, unsubscribeUrl) {
    return `
IdeaDrop: ${headline}

Your Voice Note Transcript:
${transcript}

How was this transcript? Reply to this email with your rating (1-5 stars).

---
This email was generated by IdeaDrop - your personal voice note assistant.
Unsubscribe: ${unsubscribeUrl}
    `.trim();
  }

  /**
   * Generate HTML email template for feedback
   * @param {string} userEmail - User's email
   * @param {string} feedback - Feedback message
   * @returns {string} HTML email content
   */
  generateFeedbackEmailHTML(userEmail, feedback) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>IdeaDrop: User Feedback</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: #667eea; color: white; padding: 20px; border-radius: 8px; text-align: center; margin-bottom: 20px; }
          .feedback { background: #f8f9fa; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #667eea; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>💬 IdeaDrop User Feedback</h1>
          </div>
          
          <div class="feedback">
            <h3>From: ${userEmail}</h3>
            <p><strong>Feedback:</strong></p>
            <p>${feedback.replace(/\n/g, '<br>')}</p>
          </div>
          
          <p>Reply directly to this email to respond to the user.</p>
        </div>
      </body>
      </html>
    `;
  }

  /**
   * Generate plain text email for feedback
   * @param {string} userEmail - User's email
   * @param {string} feedback - Feedback message
   * @returns {string} Plain text email content
   */
  generateFeedbackEmailText(userEmail, feedback) {
    return `
IdeaDrop User Feedback

From: ${userEmail}

Feedback:
${feedback}

---
Reply directly to this email to respond to the user.
    `.trim();
  }

  /**
   * Test email service configuration
   * @returns {Promise<Object>} Test result
   */
  async testConfiguration() {
    try {
      if (!this.domain || !process.env.MAILGUN_API_KEY) {
        return {
          success: false,
          error: 'Missing Mailgun configuration',
          details: {
            domain: !!this.domain,
            apiKey: !!process.env.MAILGUN_API_KEY
          }
        };
      }

      // Test domain verification
      const domainInfo = await this.client.domains.get(this.domain);
      
      return {
        success: true,
        domain: this.domain,
        domainStatus: domainInfo.domain.state,
        timestamp: new Date().toISOString()
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }
}

module.exports = EmailService; 