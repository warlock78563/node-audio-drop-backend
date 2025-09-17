const OpenAI = require('openai');
const fs = require('fs-extra');
const path = require('path');

class WhisperService {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  /**
   * Transcribe audio file using OpenAI Whisper
   * @param {string} filePath - Path to the audio file
   * @param {Object} options - Transcription options
   * @returns {Promise<Object>} Transcription result
   */
  async transcribeAudio(filePath, options = {}) {
    const transcriptionId = `whisper_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();
    
    try {
      console.log(`🎵 [${transcriptionId}] ===== WHISPER TRANSCRIPTION STARTED =====`);
      console.log(`📁 [${transcriptionId}] File path: ${filePath}`);
      console.log(`📅 [${transcriptionId}] Timestamp: ${new Date().toISOString()}`);
      
      if (!await fs.pathExists(filePath)) {
        console.log(`❌ [${transcriptionId}] File does not exist: ${filePath}`);
        throw new Error(`Audio file not found: ${filePath}`);
      }

      const stats = await fs.stat(filePath);
      const fileSizeInMB = (stats.size / (1024 * 1024)).toFixed(2);
      const fileSizeInBytes = stats.size;
      
      console.log(`📊 [${transcriptionId}] File statistics:`);
      console.log(`   - Size: ${fileSizeInMB} MB (${fileSizeInBytes} bytes)`);
      console.log(`   - Created: ${stats.birthtime.toISOString()}`);
      console.log(`   - Modified: ${stats.mtime.toISOString()}`);
      console.log(`   - Accessed: ${stats.atime.toISOString()}`);
      
      if (fileSizeInBytes > 25 * 1024 * 1024) {
        console.log(`❌ [${transcriptionId}] File exceeds Whisper API limit: ${fileSizeInMB} MB > 25MB`);
        throw new Error('Audio file too large. Maximum size is 25MB for Whisper API.');
      }

      const transcriptionOptions = {
        model: 'whisper-1',
        language: options.language || 'en',
        response_format: 'verbose_json',
        timestamp_granularities: ['word'],
        ...options
      };

      console.log(`🔍 [${transcriptionId}] Whisper API options:`, JSON.stringify(transcriptionOptions, null, 2));
      console.log(`🔑 [${transcriptionId}] OpenAI API key configured: ${!!process.env.OPENAI_API_KEY ? 'Yes' : 'No'}`);
      console.log(`🔑 [${transcriptionId}] OpenAI API key preview: ${process.env.OPENAI_API_KEY ? `${process.env.OPENAI_API_KEY.substring(0, 8)}...` : 'Missing'}`);

      console.log(`📤 [${transcriptionId}] Creating file stream and sending to OpenAI...`);
      
      // Double-check file exists and is readable before creating stream
      if (!await fs.pathExists(filePath)) {
        console.log(`❌ [${transcriptionId}] File disappeared after upload: ${filePath}`);
        throw new Error(`Audio file not found after upload: ${filePath}`);
      }
      
      // Check if file is actually readable
      try {
        await fs.access(filePath, fs.constants.R_OK);
        console.log(`✅ [${transcriptionId}] File is readable: ${filePath}`);
      } catch (accessError) {
        console.log(`❌ [${transcriptionId}] File is not readable: ${filePath}`);
        console.log(`❌ [${transcriptionId}] Access error:`, accessError.message);
        throw new Error(`Audio file is not readable: ${filePath}`);
      }
      
      // Get file stats again to verify it's still there
      const finalStats = await fs.stat(filePath);
      console.log(`📊 [${transcriptionId}] Final file verification:`);
      console.log(`   - File exists: Yes`);
      console.log(`   - File size: ${finalStats.size} bytes`);
      console.log(`   - File readable: Yes`);
      
      // Additional file diagnostics
      console.log(`🔍 [${transcriptionId}] File permissions and ownership:`);
      try {
        const fileMode = finalStats.mode;
        const isReadable = (fileMode & fs.constants.R_OK) !== 0;
        const isWritable = (fileMode & fs.constants.W_OK) !== 0;
        const isExecutable = (fileMode & fs.constants.X_OK) !== 0;
        
        console.log(`   - File mode: ${fileMode.toString(8)} (octal)`);
        console.log(`   - Readable: ${isReadable}`);
        console.log(`   - Writable: ${isWritable}`);
        console.log(`   - Executable: ${isExecutable}`);
        console.log(`   - Owner ID: ${finalStats.uid}`);
        console.log(`   - Group ID: ${finalStats.gid}`);
        
        // Check if we can actually open the file for reading
        console.log(`🔍 [${transcriptionId}] Testing file read access...`);
        const testReadStream = fs.createReadStream(filePath, { start: 0, end: 0 });
        testReadStream.on('error', (error) => {
          console.log(`❌ [${transcriptionId}] Test read stream failed:`, error.message);
        });
        testReadStream.on('data', (chunk) => {
          console.log(`✅ [${transcriptionId}] Test read successful, first byte: ${chunk[0]}`);
        });
        testReadStream.on('end', () => {
          console.log(`✅ [${transcriptionId}] Test read completed successfully`);
        });
        
      } catch (statsError) {
        console.log(`❌ [${transcriptionId}] Failed to get file stats:`, statsError.message);
      }
      
      console.log(`🔍 [${transcriptionId}] Attempting to create main file stream...`);
      
      // Validate file content before sending to Whisper
      console.log(`🔍 [${transcriptionId}] Validating file content...`);
      try {
        // Read first few bytes to check file signature
        const fileBuffer = await fs.readFile(filePath);
        const fileSize = fileBuffer.length;
        
        console.log(`📊 [${transcriptionId}] File content analysis:`);
        console.log(`   - Total bytes: ${fileSize}`);
        console.log(`   - First 16 bytes: ${fileBuffer.slice(0, 16).toString('hex')}`);
        
        // Check for common audio file signatures
        const signatures = {
          m4a: [0x00, 0x00, 0x00, 0x20, 0x66, 0x74, 0x79, 0x70], // M4A signature
          mp3: [0x49, 0x44, 0x33], // MP3 ID3 signature
          wav: [0x52, 0x49, 0x46, 0x46], // WAV RIFF signature
          flac: [0x66, 0x4C, 0x61, 0x43] // FLAC signature
        };
        
        let detectedFormat = 'unknown';
        for (const [format, sig] of Object.entries(signatures)) {
          if (fileBuffer.length >= sig.length) {
            const matches = sig.every((byte, index) => fileBuffer[index] === byte);
            if (matches) {
              detectedFormat = format;
              break;
            }
          }
        }
        
        console.log(`🔍 [${transcriptionId}] File format detection:`);
        console.log(`   - Detected format: ${detectedFormat}`);
        console.log(`   - File extension: ${path.extname(filePath).toLowerCase()}`);
        console.log(`   - Format matches extension: ${detectedFormat === path.extname(filePath).toLowerCase().substring(1)}`);
        
        // Check if file has actual audio content (not just headers)
        if (fileSize < 1024) {
          console.log(`⚠️ [${transcriptionId}] File is very small (${fileSize} bytes), may not contain audio data`);
        }
        
        // Check for null bytes or empty content
        const nullBytes = fileBuffer.filter(byte => byte === 0).length;
        const nullPercentage = (nullBytes / fileSize * 100).toFixed(2);
        console.log(`🔍 [${transcriptionId}] Content analysis:`);
        console.log(`   - Null bytes: ${nullBytes} (${nullPercentage}%)`);
        console.log(`   - Non-null bytes: ${fileSize - nullBytes}`);
        
        if (nullPercentage > 90) {
          console.log(`❌ [${transcriptionId}] File appears to be mostly empty (${nullPercentage}% null bytes)`);
          throw new Error(`File appears to be empty or corrupted (${nullPercentage}% null bytes)`);
        }
        
        console.log(`✅ [${transcriptionId}] File content validation passed`);
        
      } catch (validationError) {
        console.log(`❌ [${transcriptionId}] File content validation failed:`, validationError.message);
        throw new Error(`File content validation failed: ${validationError.message}`);
      }
      
      // Create file stream with error handling
      let fileStream;
      try {
        fileStream = fs.createReadStream(filePath);
        
        // Add error handling to the stream
        fileStream.on('error', (streamError) => {
          console.error(`❌ [${transcriptionId}] File stream error:`, streamError.message);
          console.error(`❌ [${transcriptionId}] Stream error code:`, streamError.code);
          console.error(`❌ [${transcriptionId}] Stream error stack:`, streamError.stack);
        });
        
        fileStream.on('open', () => {
          console.log(`✅ [${transcriptionId}] File stream opened successfully`);
        });
        
        fileStream.on('ready', () => {
          console.log(`✅ [${transcriptionId}] File stream ready for reading`);
        });
        
        console.log(`✅ [${transcriptionId}] File stream created successfully`);
      } catch (streamError) {
        console.error(`❌ [${transcriptionId}] Failed to create file stream:`, streamError.message);
        throw new Error(`Failed to create file stream: ${streamError.message}`);
      }
      
      const apiStartTime = Date.now();

      console.log(`🔍 [${transcriptionId}] Creating OpenAi audio transcription...`);

      const transcription = await this.openai.audio.transcriptions.create({
        file: fileStream,
        ...transcriptionOptions
      });
      const apiDuration = Date.now() - apiStartTime;

      console.log(`✅ [${transcriptionId}] OpenAI API response received in ${apiDuration}ms`);
      console.log(`📝 [${transcriptionId}] Transcription response details:`);
      console.log(`   - Response type: ${typeof transcription}`);
      console.log(`   - Has text: ${!!transcription.text}`);
      console.log(`   - Has language: ${!!transcription.language}`);
      console.log(`   - Has duration: ${!!transcription.duration}`);
      console.log(`   - Has segments: ${!!transcription.segments}`);
      
      const result = {
        success: true,
        text: transcription.text,
        language: transcription.language,
        duration: transcription.duration,
        segments: transcription.segments || [],
        timestamp: new Date().toISOString(),
        filePath: filePath,
        fileSize: fileSizeInMB + ' MB',
        apiResponseTime: apiDuration
      };

      const totalDuration = Date.now() - startTime;
      console.log(`🎉 [${transcriptionId}] ===== WHISPER TRANSCRIPTION COMPLETED =====`);
      console.log(`⏱️ [${transcriptionId}] Total processing time: ${totalDuration}ms`);
      console.log(`📤 [${transcriptionId}] API call time: ${apiDuration}ms`);
      console.log(`📝 [${transcriptionId}] Final transcription:`);
      console.log(`   - Text length: ${transcription.text.length} characters`);
      console.log(`   - Language: ${transcription.language}`);
      console.log(`   - Duration: ${transcription.duration} seconds`);
      console.log(`   - Segments count: ${transcription.segments?.length || 0}`);
      console.log(`   - Text preview: "${transcription.text.substring(0, 100)}..."`);

      return result;

    } catch (error) {
      const errorDuration = Date.now() - startTime;
      console.error(`💥 [${transcriptionId}] ===== WHISPER TRANSCRIPTION FAILED =====`);
      console.error(`⏱️ [${transcriptionId}] Time before error: ${errorDuration}ms`);
      console.error(`❌ [${transcriptionId}] Error type: ${error.constructor.name}`);
      console.error(`❌ [${transcriptionId}] Error message: ${error.message}`);
      console.error(`📚 [${transcriptionId}] Error stack:`, error.stack);
      
      if (error.response) {
        const { status, data } = error.response;
        console.error(`🌐 [${transcriptionId}] HTTP Response details:`);
        console.error(`   - Status: ${status}`);
        console.error(`   - Data:`, JSON.stringify(data, null, 2));
        
        if (status === 401) {
          throw new Error('Invalid OpenAI API key. Please check your credentials.');
        } else if (status === 429) {
          throw new Error('OpenAI API rate limit exceeded. Please try again later.');
        } else if (status === 400) {
          throw new Error(`OpenAI API error: ${data.error?.message || 'Invalid request'}`);
        } else {
          throw new Error(`OpenAI API error (${status}): ${data.error?.message || 'Unknown error'}`);
        }
      }
      
      if (error.code === 'ENOENT') {
        console.error(`📁 [${transcriptionId}] File system error: File not found`);
        throw new Error('Audio file not found or inaccessible.');
      }
      
      console.error(`🔍 [${transcriptionId}] Unknown error type, rethrowing...`);
      throw new Error(`Transcription failed: ${error.message}`);
    }
  }

  /**
   * Generate a summary of the transcribed text using GPT
   * @param {string} text - Transcribed text to summarize
   * @returns {Promise<Object>} Summary result
   */
  async generateSummary(text) {
    const summaryId = `gpt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();
    
    try {
      console.log(`🤖 [${summaryId}] ===== GPT SUMMARY GENERATION STARTED =====`);
      console.log(`📅 [${summaryId}] Timestamp: ${new Date().toISOString()}`);
      console.log(`📝 [${summaryId}] Input text length: ${text.length} characters`);
      console.log(`📝 [${summaryId}] Input text preview: "${text.substring(0, 100)}..."`);
      
      if (!text || text.trim().length === 0) {
        console.log(`❌ [${summaryId}] No text provided for summarization`);
        throw new Error('No text provided for summarization');
      }

      const prompt = `Please create a concise, engaging headline (maximum 60 characters) for the following voice note transcript. The headline should capture the main idea or key point:

Transcript: "${text}"

Headline:`;

      console.log(`📋 [${summaryId}] GPT prompt:`);
      console.log(`   - Prompt length: ${prompt.length} characters`);
      console.log(`   - Model: gpt-4o-mini`);
      console.log(`   - Max tokens: 100`);
      console.log(`   - Temperature: 0.7`);

      const gptStartTime = Date.now();
      const completion = await this.openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages: [
          {
            role: 'system',
            content: 'You are a helpful assistant that creates concise, engaging headlines for voice note transcripts. Keep headlines under 60 characters and make them capture the essence of the message.'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        max_tokens: 100,
        temperature: 0.7
      });
      const gptDuration = Date.now() - gptStartTime;

      console.log(`✅ [${summaryId}] GPT API response received in ${gptDuration}ms`);
      console.log(`📊 [${summaryId}] GPT response details:`);
      console.log(`   - Response type: ${typeof completion}`);
      console.log(`   - Has choices: ${!!completion.choices}`);
      console.log(`   - Choices count: ${completion.choices?.length || 0}`);
      console.log(`   - Usage:`, JSON.stringify(completion.usage, null, 2));

      const summary = completion.choices[0]?.message?.content?.trim();
      
      if (!summary) {
        console.log(`❌ [${summaryId}] No summary content in GPT response`);
        console.log(`📋 [${summaryId}] Full response:`, JSON.stringify(completion, null, 2));
        throw new Error('Failed to generate summary');
      }

      console.log(`🎯 [${summaryId}] Summary content: "${summary}"`);
      console.log(`📏 [${summaryId}] Summary length: ${summary.length} characters`);
      console.log(`✅ [${summaryId}] Summary validation: ${summary.length <= 60 ? 'Within limit' : 'Exceeds 60 chars'}`);
      
      const result = {
        success: true,
        headline: summary,
        timestamp: new Date().toISOString(),
        apiResponseTime: gptDuration
      };

      const totalDuration = Date.now() - startTime;
      console.log(`🎉 [${summaryId}] ===== GPT SUMMARY GENERATION COMPLETED =====`);
      console.log(`⏱️ [${summaryId}] Total processing time: ${totalDuration}ms`);
      console.log(`📤 [${summaryId}] GPT API call time: ${gptDuration}ms`);
      console.log(`🎯 [${summaryId}] Final headline: "${summary}"`);

      return result;

    } catch (error) {
      const errorDuration = Date.now() - startTime;
      console.error(`💥 [${summaryId}] ===== GPT SUMMARY GENERATION FAILED =====`);
      console.error(`⏱️ [${summaryId}] Time before error: ${errorDuration}ms`);
      console.error(`❌ [${summaryId}] Error type: ${error.constructor.name}`);
      console.error(`❌ [${summaryId}] Error message: ${error.message}`);
      console.error(`📚 [${summaryId}] Error stack:`, error.stack);
      
      if (error.response) {
        const { status, data } = error.response;
        console.error(`🌐 [${summaryId}] HTTP Response details:`);
        console.error(`   - Status: ${status}`);
        console.error(`   - Data:`, JSON.stringify(data, null, 2));
      }
      
      throw new Error(`Summary generation failed: ${error.message}`);
    }
  }

  /**
   * Process audio file: transcribe and generate summary
   * @param {string} filePath - Path to the audio file
   * @returns {Promise<Object>} Complete processing result
   */
  async processAudioFile(filePath) {
    const processId = `process_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    const startTime = Date.now();
    
    try {
      console.log(`🚀 [${processId}] ===== COMPLETE AUDIO PROCESSING STARTED =====`);
      console.log(`📁 [${processId}] File path: ${filePath}`);
      console.log(`📅 [${processId}] Timestamp: ${new Date().toISOString()}`);
      console.log(`🔑 [${processId}] OpenAI API key status: ${!!process.env.OPENAI_API_KEY ? 'Configured' : 'Missing'}`);
      
      // Step 1: Transcription
      console.log(`🔄 [${processId}] Step 1/2: Starting Whisper transcription...`);
      const transcriptionStartTime = Date.now();
      const transcription = await this.transcribeAudio(filePath);
      const transcriptionDuration = Date.now() - transcriptionStartTime;
      console.log(`✅ [${processId}] Step 1/2: Whisper transcription completed in ${transcriptionDuration}ms`);
      
      // Step 2: Summary Generation
      console.log(`🔄 [${processId}] Step 2/2: Starting GPT summary generation...`);
      const summaryStartTime = Date.now();
      const summary = await this.generateSummary(transcription.text);
      const summaryDuration = Date.now() - summaryStartTime;
      console.log(`✅ [${processId}] Step 2/2: GPT summary generation completed in ${summaryDuration}ms`);
      
      const result = {
        success: true,
        transcription: transcription,
        summary: summary,
        processingTime: new Date().toISOString(),
        performance: {
          totalTime: Date.now() - startTime,
          transcriptionTime: transcriptionDuration,
          summaryTime: summaryDuration
        }
      };

      const totalDuration = Date.now() - startTime;
      console.log(`🎉 [${processId}] ===== COMPLETE AUDIO PROCESSING COMPLETED =====`);
      console.log(`⏱️ [${processId}] Total processing time: ${totalDuration}ms`);
      console.log(`📊 [${processId}] Performance breakdown:`);
      console.log(`   - Transcription: ${transcriptionDuration}ms (${((transcriptionDuration/totalDuration)*100).toFixed(1)}%)`);
      console.log(`   - Summary: ${summaryDuration}ms (${((summaryDuration/totalDuration)*100).toFixed(1)}%)`);
      console.log(`   - Total: ${totalDuration}ms (100%)`);
      console.log(`📝 [${processId}] Final results:`);
      console.log(`   - Transcription length: ${transcription.text.length} characters`);
      console.log(`   - Language: ${transcription.language}`);
      console.log(`   - Duration: ${transcription.duration} seconds`);
      console.log(`   - Headline: "${summary.headline}"`);
      console.log(`   - Headline length: ${summary.headline.length} characters`);
      
      return result;

    } catch (error) {
      const errorDuration = Date.now() - startTime;
      console.error(`💥 [${processId}] ===== COMPLETE AUDIO PROCESSING FAILED =====`);
      console.error(`⏱️ [${processId}] Time before error: ${errorDuration}ms`);
      console.error(`❌ [${processId}] Error type: ${error.constructor.name}`);
      console.error(`❌ [${processId}] Error message: ${error.message}`);
      console.error(`📚 [${processId}] Error stack:`, error.stack);
      
      // Log which step failed
      if (error.message.includes('Transcription failed')) {
        console.error(`🔍 [${processId}] Failure occurred during Whisper transcription step`);
      } else if (error.message.includes('Summary generation failed')) {
        console.error(`🔍 [${processId}] Failure occurred during GPT summary generation step`);
      } else {
        console.error(`🔍 [${processId}] Failure occurred during unknown step`);
      }
      
      throw error;
    }
  }
}

module.exports = WhisperService; 