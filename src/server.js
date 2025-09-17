require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');
const fs = require('fs-extra');

const recordingRoutes = require('./routes/recordingRoutes');
const emailRoutes = require('./routes/emailRoutes');
const requestLogger = require('./middleware/requestLogger');

const app = express();
const PORT = process.env.PORT || 3000;

const uploadDir = path.join(__dirname, '..', process.env.UPLOAD_DIR || 'uploads');
fs.ensureDirSync(uploadDir);

app.use(helmet());
app.use(cors());
app.use(morgan('combined'));

// Add custom request logging before other middleware
app.use(requestLogger);

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

app.use('/uploads', express.static(uploadDir));

app.get('/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    timestamp: new Date().toISOString(),
    service: 'IdeaDrop Backend'
  });
});

app.use('/api/recordings', recordingRoutes);
app.use('/api/email', emailRoutes);

app.use((err, req, res, next) => {
  console.error('Error:', err);
  
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ 
      error: 'File too large',
      message: 'Audio file exceeds maximum size limit'
    });
  }
  
  res.status(err.status || 500).json({
    error: err.message || 'Internal server error',
    timestamp: new Date().toISOString()
  });
});

app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Endpoint not found',
    message: `Route ${req.originalUrl} does not exist`
  });
});

app.listen(PORT, () => {
  console.log(`🚀 IdeaDrop Backend Server running on port ${PORT}`);
  console.log(`📁 Upload directory: ${uploadDir}`);
  console.log(`🔗 Health check: http://localhost:${PORT}/health`);
});

module.exports = app; 