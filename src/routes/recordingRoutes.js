const express = require('express');
const { upload, handleUploadError, verifyUpload } = require('../middleware/uploadMiddleware');
const RecordingController = require('../controllers/recordingController');

const router = express.Router();
const recordingController = new RecordingController();

/**
 * @route   POST /api/recordings/upload
 * @desc    Upload and process audio recording
 * @access  Public
 * @body    audio file (multipart/form-data)
 */
router.post('/upload', 
  upload.single('audio'), 
  handleUploadError,
  verifyUpload,
  recordingController.uploadRecording.bind(recordingController)
);

/**
 * @route   GET /api/recordings/status/:id
 * @desc    Get recording processing status
 * @access  Public
 * @param   id - Recording ID
 */
router.get('/status/:id', 
  recordingController.getRecordingStatus.bind(recordingController)
);

/**
 * @route   GET /api/recordings/stats
 * @desc    Get processing statistics
 * @access  Public
 */
router.get('/stats', 
  recordingController.getProcessingStats.bind(recordingController)
);

/**
 * @route   GET /api/recordings/health
 * @desc    Health check for recording service
 * @access  Public
 */
router.get('/health', 
  recordingController.healthCheck.bind(recordingController)
);

module.exports = router; 