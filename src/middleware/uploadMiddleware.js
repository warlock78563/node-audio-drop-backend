const multer = require('multer');
const path = require('path');
const fs = require('fs-extra');

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = path.join(__dirname, '..', '..', process.env.UPLOAD_DIR || 'uploads');
    console.log(`📁 [UPLOAD] Destination directory: ${uploadDir}`);
    console.log(`📁 [UPLOAD] Directory exists: ${fs.existsSync(uploadDir)}`);
    
    try {
      fs.ensureDirSync(uploadDir);
      console.log(`✅ [UPLOAD] Directory ensured: ${uploadDir}`);
      
      const dirStats = fs.statSync(uploadDir);
      console.log(`📊 [UPLOAD] Directory permissions:`);
      console.log(`   - Mode: ${dirStats.mode.toString(8)} (octal)`);
      console.log(`   - Owner ID: ${dirStats.uid}`);
      console.log(`   - Group ID: ${dirStats.gid}`);
      console.log(`   - Readable: ${(dirStats.mode & fs.constants.R_OK) !== 0}`);
      console.log(`   - Writable: ${(dirStats.mode & fs.constants.W_OK) !== 0}`);
      console.log(`   - Executable: ${(dirStats.mode & fs.constants.X_OK) !== 0}`);
      
      const testFile = path.join(uploadDir, '.test_write_permission');
      try {
        fs.writeFileSync(testFile, 'test');
        fs.unlinkSync(testFile);
        console.log(`✅ [UPLOAD] Directory is writable`);
      } catch (writeError) {
        console.error(`❌ [UPLOAD] Directory is not writable:`, writeError.message);
        cb(new Error(`Upload directory is not writable: ${writeError.message}`));
        return;
      }
      
      cb(null, uploadDir);
    } catch (error) {
      console.error(`❌ [UPLOAD] Failed to ensure directory: ${error.message}`);
      cb(error);
    }
  },
  filename: (req, file, cb) => {
    const timestamp = Date.now();
    const originalName = file.originalname.replace(/\s+/g, '_');
    const fileName = `ideadrop_${timestamp}_${originalName}`;
    console.log(`📝 [UPLOAD] Generated filename: ${fileName}`);
    console.log(`📝 [UPLOAD] Original name: ${file.originalname}`);
    cb(null, fileName);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedExtensions = ['.m4a', '.mp3', '.wav', '.aac'];
  const fileExtension = path.extname(file.originalname).toLowerCase();
  
  if (allowedExtensions.includes(fileExtension)) {
    if (file.mimetype.startsWith('audio/')) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only audio files are allowed.'), false);
    }
  } else {
    cb(new Error(`Invalid file extension. Allowed: ${allowedExtensions.join(', ')}`), false);
  }
};

const upload = multer({
  storage: storage,
  fileFilter: fileFilter,
  limits: {
    fileSize: parseInt(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024,
    files: 1
  }
});

const verifyUpload = (req, res, next) => {
  if (req.file) {
    const requestId = `verify_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    console.log(`🔍 [${requestId}] ===== UPLOAD VERIFICATION =====`);
    console.log(`📁 [${requestId}] File path: ${req.file.path}`);
    console.log(`📊 [${requestId}] File size: ${req.file.size} bytes`);
    
    fs.pathExists(req.file.path)
      .then(exists => {
        if (exists) {
          console.log(`✅ [${requestId}] File exists on disk`);
          return fs.stat(req.file.path);
        } else {
          console.log(`❌ [${requestId}] File does not exist on disk!`);
          throw new Error('File was not saved to disk');
        }
      })
      .then(stats => {
        console.log(`📊 [${requestId}] File stats: ${stats.size} bytes`);
        if (stats.size !== req.file.size) {
          console.log(`⚠️ [${requestId}] Size mismatch: uploaded ${req.file.size}, saved ${stats.size}`);
        }
        
        return fs.readFile(req.file.path).then(fileBuffer => {
          console.log(`🔍 [${requestId}] File content validation:`);
          console.log(`   - File size: ${fileBuffer.length} bytes`);
          console.log(`   - First 16 bytes: ${fileBuffer.slice(0, 16).toString('hex')}`);
          
          if (fileBuffer.length === 0) {
            throw new Error('File is completely empty');
          }
          
          const nullBytes = fileBuffer.filter(byte => byte === 0).length;
          const nullPercentage = (nullBytes / fileBuffer.length * 100).toFixed(2);
          
          console.log(`   - Null bytes: ${nullBytes} (${nullPercentage}%)`);
          
          if (nullPercentage > 90) {
            throw new Error(`File appears to be corrupted (${nullPercentage}% null bytes)`);
          }
          
          console.log(`✅ [${requestId}] File content validation passed`);
          return stats;
        });
      })
      .then(stats => {
        console.log(`✅ [${requestId}] Upload verification completed`);
        next();
      })
      .catch(error => {
        console.error(`❌ [${requestId}] Upload verification failed:`, error.message);
        
        if (req.file && req.file.path) {
          try {
            fs.unlinkSync(req.file.path);
            console.log(`🧹 [${requestId}] Cleaned up corrupted file`);
          } catch (cleanupError) {
            console.error(`⚠️ [${requestId}] Failed to cleanup file:`, cleanupError.message);
          }
        }
        
        delete req.file;
        return res.status(500).json({
          success: false,
          error: 'Upload verification failed',
          message: error.message,
          requestId: requestId
        });
      });
  } else {
    next();
  }
};

const handleUploadError = (err, req, res, next) => {
  const requestId = `upload_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  console.log(`🚨 [${requestId}] ===== UPLOAD ERROR HANDLER TRIGGERED =====`);
  console.log(`📅 [${requestId}] Timestamp: ${new Date().toISOString()}`);
  console.log(`❌ [${requestId}] Error type: ${err.constructor.name}`);
  console.log(`❌ [${requestId}] Error message: ${err.message}`);
  console.log(`📋 [${requestId}] Request headers:`, JSON.stringify(req.headers, null, 2));
  console.log(`📦 [${requestId}] Request body keys:`, Object.keys(req.body));
  
  if (err instanceof multer.MulterError) {
    console.log(`🔍 [${requestId}] Multer error detected: ${err.code}`);
    
    if (err.code === 'LIMIT_FILE_SIZE') {
      const maxSize = process.env.MAX_FILE_SIZE || '10MB';
      console.log(`📏 [${requestId}] File size limit exceeded: ${maxSize}`);
      return res.status(413).json({
        success: false,
        error: 'File too large',
        message: `File size exceeds ${maxSize} limit`,
        requestId: requestId,
        details: {
          maxSize: maxSize,
          errorCode: err.code
        }
      });
    }
    
    if (err.code === 'LIMIT_FILE_COUNT') {
      console.log(`📁 [${requestId}] File count limit exceeded`);
      return res.status(400).json({
        success: false,
        error: 'Too many files',
        message: 'Only one audio file allowed per request',
        requestId: requestId,
        details: {
          errorCode: err.code
        }
      });
    }
    
    console.log(`🔍 [${requestId}] Other Multer error: ${err.code}`);
    return res.status(400).json({
      success: false,
      error: 'Upload error',
      message: err.message,
      requestId: requestId,
      details: {
        errorCode: err.code
      }
    });
  }
  
  if (err.message.includes('Invalid file type') || err.message.includes('Invalid file extension')) {
    console.log(`🔍 [${requestId}] File validation error: ${err.message}`);
    return res.status(400).json({
      success: false,
      error: 'Invalid file',
      message: err.message,
      requestId: requestId,
      details: {
        errorType: 'file_validation'
      }
    });
  }
  
  console.log(`🔍 [${requestId}] Unknown upload error, passing to next middleware`);
  console.log(`📚 [${requestId}] Error stack:`, err.stack);
  
  next(err);
};

module.exports = {
  upload,
  handleUploadError,
  verifyUpload
}; 