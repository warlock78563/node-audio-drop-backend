const WhisperService = require('../services/whisperService');
const EmailService = require('../services/emailService');
const path = require('path');
const fs = require('fs-extra');
const crypto = require('crypto');

class RecordingController {
  constructor() {
    this.whisperService = new WhisperService();
    this.emailService = new EmailService();
  }

  /**
   * Upload and process audio recording
   * POST /api/recordings/upload
   */
  async uploadRecording(req, res) {
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();
    
    try {
      console.log(`🚀 [${requestId}] ===== RECORDING UPLOAD STARTED =====`);
      console.log(`📅 [${requestId}] Timestamp: ${new Date().toISOString()}`);
      console.log(`🌐 [${requestId}] User Agent: ${req.get('User-Agent') || 'Unknown'}`);
      console.log(`📍 [${requestId}] Remote IP: ${req.ip || req.connection.remoteAddress || 'Unknown'}`);
      
      // Note: User email is no longer required during upload
      // Email will be handled separately via /api/email endpoint
      console.log(`📱 [${requestId}] Upload processing started - email will be handled separately`);
      
      if (!req.file) {
        console.log(`❌ [${requestId}] No file in request body`);
        console.log(`📋 [${requestId}] Request headers:`, JSON.stringify(req.headers, null, 2));
        console.log(`📦 [${requestId}] Request body keys:`, Object.keys(req.body));
        
        return res.status(400).json({
          success: false,
          error: 'No audio file provided',
          message: 'Please upload an audio file (M4A, MP3, WAV, or AAC)',
          requestId: requestId
        });
      }

      const { originalname, filename, path: filePath, size, mimetype } = req.file;
      const fileSizeInMB = (size / (1024 * 1024)).toFixed(2);

      console.log(`📁 [${requestId}] File upload details:`);
      console.log(`   - Original name: ${originalname}`);
      console.log(`   - Stored name: ${filename}`);
      console.log(`   - File size: ${fileSizeInMB} MB (${size} bytes)`);
      console.log(`   - File path: ${filePath}`);
      console.log(`   - MIME type: ${mimetype}`);
      console.log(`   - File extension: ${path.extname(originalname)}`);

      if (size === 0) {
        console.log(`❌ [${requestId}] File is empty (0 bytes)`);
        await fs.remove(filePath);
        console.log(`🧹 [${requestId}] Cleaned up empty file`);
        
        return res.status(400).json({
          success: false,
          error: 'Invalid file',
          message: 'Uploaded file is empty',
          requestId: requestId
        });
      }

      if (size > 25 * 1024 * 1024) {
        console.log(`❌ [${requestId}] File too large: ${fileSizeInMB} MB (max: 25MB)`);
        await fs.remove(filePath);
        console.log(`🧹 [${requestId}] Cleaned up oversized file`);
        
        return res.status(413).json({
          success: false,
          error: 'File too large',
          message: 'Audio file exceeds 25MB limit for Whisper API',
          requestId: requestId
        });
      }

      console.log(`🔍 [${requestId}] Verifying file was saved to disk...`);
      try {
        const fileExists = await fs.pathExists(filePath);
        if (!fileExists) {
          console.log(`❌ [${requestId}] File was not saved to disk: ${filePath}`);
          throw new Error('File upload failed - file not saved to disk');
        }
        
        const fileStats = await fs.stat(filePath);
        console.log(`✅ [${requestId}] File verification successful:`);
        console.log(`   - File exists: Yes`);
        console.log(`   - File size on disk: ${fileStats.size} bytes`);
        console.log(`   - File size in request: ${size} bytes`);
        console.log(`   - Sizes match: ${fileStats.size === size ? 'Yes' : 'No'}`);
        
        if (fileStats.size !== size) {
          console.log(`⚠️ [${requestId}] File size mismatch detected!`);
          throw new Error(`File size mismatch: uploaded ${size} bytes, saved ${fileStats.size} bytes`);
        }
        
        console.log(`✅ [${requestId}] File upload verification completed successfully`);
      } catch (verificationError) {
        console.log(`❌ [${requestId}] File verification failed:`, verificationError.message);
        throw new Error(`File upload verification failed: ${verificationError.message}`);
      }

      console.log(`🔄 [${requestId}] Starting OpenAI Whisper transcription...`);
      const whisperStartTime = Date.now();
      
      const processingResult = await this.whisperService.processAudioFile(filePath);
      
      const whisperDuration = Date.now() - whisperStartTime;
      console.log(`✅ [${requestId}] Whisper processing completed in ${whisperDuration}ms`);

      console.log(`📝 [${requestId}] Transcription results:`);
      console.log(`   - Text length: ${processingResult.transcription.text.length} characters`);
      console.log(`   - Language: ${processingResult.transcription.language}`);
      console.log(`   - Duration: ${processingResult.transcription.duration} seconds`);
      console.log(`   - Segments: ${processingResult.transcription.segments?.length || 0}`);
      console.log(`   - Preview: "${processingResult.transcription.text.substring(0, 100)}..."`);

      console.log(`🎯 [${requestId}] Summary results:`);
      console.log(`   - Headline: "${processingResult.summary.headline}"`);
      console.log(`   - Headline length: ${processingResult.summary.headline.length} characters`);

      // Generate recording ID for tracking (no email sent automatically)
      const recordingId = this.generateRecordingId(filename);
      console.log(`🆔 [${requestId}] Generated recording ID: ${recordingId}`);
      console.log(`📱 [${requestId}] Returning data to mobile app - email will be sent via separate endpoint`);

      const response = {
        success: true,
        message: 'Audio recording processed successfully - use /api/email endpoint to send transcript',
        requestId: requestId,
        data: {
          recordingId: recordingId,
          fileInfo: {
            originalName: originalname,
            storedName: filename,
            size: fileSizeInMB + ' MB',
            uploadedAt: new Date().toISOString()
          },
          transcription: {
            text: processingResult.transcription.text,
            language: processingResult.transcription.language,
            duration: processingResult.transcription.duration,
            segments: processingResult.transcription.segments
          },
          summary: {
            headline: processingResult.summary.headline
          },
          processingTime: processingResult.processingTime,
          performance: {
            totalTime: Date.now() - startTime,
            whisperTime: whisperDuration
          }
        }
      };

      const totalDuration = Date.now() - startTime;
      console.log(`🎉 [${requestId}] ===== RECORDING PROCESSING COMPLETED =====`);
      console.log(`⏱️ [${requestId}] Total processing time: ${totalDuration}ms`);
      console.log(`📊 [${requestId}] File size processed: ${fileSizeInMB} MB`);
      console.log(`📝 [${requestId}] Final transcription length: ${processingResult.transcription.text.length} characters`);
      console.log(`🎯 [${requestId}] Final headline: "${processingResult.summary.headline}"`);

      res.status(200).json(response);

    } catch (error) {
      const errorDuration = Date.now() - startTime;
      console.error(`💥 [${requestId}] ===== RECORDING PROCESSING FAILED =====`);
      console.error(`⏱️ [${requestId}] Time before error: ${errorDuration}ms`);
      console.error(`❌ [${requestId}] Error type: ${error.constructor.name}`);
      console.error(`❌ [${requestId}] Error message: ${error.message}`);
      console.error(`📚 [${requestId}] Error stack:`, error.stack);
      
      if (req.file && req.file.path) {
        try {
          await fs.remove(req.file.path);
          console.log(`🧹 [${requestId}] Cleaned up uploaded file due to error`);
        } catch (cleanupError) {
          console.error(`⚠️ [${requestId}] Failed to cleanup file:`, cleanupError);
        }
      }

      res.status(500).json({
        success: false,
        error: 'Processing failed',
        message: error.message,
        requestId: requestId,
        timestamp: new Date().toISOString()
      });
    }
  }

  /**
   * Generate unique recording ID
   * @param {string} filename - Uploaded filename
   * @returns {string} Unique recording identifier
   */
  generateRecordingId(filename) {
    const timestamp = Date.now();
    const filenameHash = crypto.createHash('md5').update(filename).digest('hex').substring(0, 8);
    const randomHash = crypto.createHash('md5').update(timestamp.toString()).digest('hex').substring(0, 8);
    return `rec_${filenameHash}_${randomHash}_${timestamp}`;
  }

  /**
   * Get recording status
   * GET /api/recordings/status/:id
   */
  async getRecordingStatus(req, res) {
    try {
      const { id } = req.params;
      
      res.status(200).json({
        success: true,
        recordingId: id,
        status: 'completed',
        message: 'Recording processing completed'
      });

    } catch (error) {
      console.error('❌ Status check error:', error);
      res.status(500).json({
        error: 'Status check failed',
        message: error.message
      });
    }
  }

  /**
   * Get processing statistics
   * GET /api/recordings/stats
   */
  async getProcessingStats(req, res) {
    try {
      const uploadDir = path.join(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');
      
      let stats = {
        totalFiles: 0,
        totalSize: '0 MB',
        lastProcessed: null
      };

      if (await fs.pathExists(uploadDir)) {
        const files = await fs.readdir(uploadDir);
        const audioFiles = files.filter(file => 
          /\.(m4a|mp3|wav|aac)$/i.test(file)
        );

        stats.totalFiles = audioFiles.length;
        
        if (audioFiles.length > 0) {
          let totalSize = 0;
          let latestFile = null;
          let latestTime = 0;

          for (const file of audioFiles) {
            const filePath = path.join(uploadDir, file);
            const fileStats = await fs.stat(filePath);
            totalSize += fileStats.size;
            
            if (fileStats.mtime.getTime() > latestTime) {
              latestTime = fileStats.mtime.getTime();
              latestFile = file;
            }
          }

          stats.totalSize = (totalSize / (1024 * 1024)).toFixed(2) + ' MB';
          stats.lastProcessed = latestFile ? new Date(latestTime).toISOString() : null;
        }
      }

      res.status(200).json({
        success: true,
        stats: stats,
        timestamp: new Date().toISOString()
      });

    } catch (error) {
      console.error('❌ Stats error:', error);
      res.status(500).json({
        error: 'Stats retrieval failed',
        message: error.message
      });
    }
  }

  /**
   * Health check for recording service
   * GET /api/recordings/health
   */
  async healthCheck(req, res) {
    try {
      const hasOpenAIKey = !!process.env.OPENAI_API_KEY;
      
      const uploadDir = path.join(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');
      const uploadDirExists = await fs.pathExists(uploadDir);
      
      const healthStatus = {
        service: 'Recording Service',
        status: 'healthy',
        timestamp: new Date().toISOString(),
        checks: {
          openai: hasOpenAIKey ? 'configured' : 'missing',
          uploadDirectory: uploadDirExists ? 'accessible' : 'inaccessible',
          environment: process.env.NODE_ENV || 'development'
        }
      };

      if (!hasOpenAIKey || !uploadDirExists) {
        healthStatus.status = 'degraded';
      }

      res.status(200).json(healthStatus);

    } catch (error) {
      console.error('❌ Health check error:', error);
      res.status(500).json({
        service: 'Recording Service',
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      });
    }
  }
}

module.exports = RecordingController; 