# 🎵 IdeaDrop Backend Server

Backend server for IdeaDrop mobile app - handles audio recording uploads, OpenAI Whisper transcription, and GPT summarization.

## 🚀 Features

- **Audio Upload**: Accepts M4A, MP3, WAV, and AAC audio files
- **OpenAI Whisper**: Automatic speech-to-text transcription
- **GPT Summarization**: AI-powered headline generation
- **File Management**: Secure file upload and storage
- **Health Monitoring**: Service health checks and statistics
- **Error Handling**: Comprehensive error handling and logging

## 📋 Prerequisites

- Node.js 18+ 
- npm or yarn
- OpenAI API key
- Mailgun API credentials (for future email features)

## 🛠️ Installation

1. **Navigate to backend directory:**
   ```bash
   cd backend
   ```

2. **Install dependencies:**
   ```bash
   npm install
   # or
   yarn install
   ```

3. **Set up environment variables:**
   ```bash
   # Copy the example file
   cp env.example .env
   
   # Edit .env with your actual API keys
   nano .env
   ```

4. **Create uploads directory:**
   ```bash
   mkdir uploads
   ```

## ⚙️ Configuration

### Environment Variables (.env)

```env
# OpenAI API Configuration
OPENAI_API_KEY=your_openai_api_key_here

# Mailgun Configuration (for future use)
MAILGUN_API_KEY=your_mailgun_api_key_here
MAILGUN_DOMAIN=your_domain_here

# Server Configuration
PORT=3000
NODE_ENV=development

# File Upload Configuration
MAX_FILE_SIZE=10485760
UPLOAD_DIR=uploads
```

## 🚀 Running the Server

### Development Mode
```bash
npm run dev
# or
yarn dev
```

### Production Mode
```bash
npm start
# or
yarn start
```

The server will start on `http://localhost:3000`

## 📡 API Endpoints

### Health Check
```http
GET /health
```
General server health status

### Recording Service Health
```http
GET /api/recordings/health
```
Recording service specific health check

### Upload Audio Recording
```http
POST /api/recordings/upload
Content-Type: multipart/form-data

Body:
- audio: [audio file]
```

**Response:**
```json
{
  "success": true,
  "message": "Audio recording processed successfully",
  "data": {
    "fileInfo": {
      "originalName": "recording.m4a",
      "storedName": "ideadrop_1234567890_recording.m4a",
      "size": "2.5 MB",
      "uploadedAt": "2024-01-15T10:30:00.000Z"
    },
    "transcription": {
      "text": "This is the transcribed text...",
      "language": "en",
      "duration": 45.2,
      "segments": [...]
    },
    "summary": {
      "headline": "Meeting Notes Summary"
    },
    "processingTime": "2024-01-15T10:30:05.000Z"
  }
}
```

### Get Recording Status
```http
GET /api/recordings/status/:id
```

### Get Processing Statistics
```http
GET /api/recordings/stats
```

## 🔧 File Upload

### Supported Formats
- **M4A** (recommended)
- MP3
- WAV
- AAC

### File Size Limits
- **Maximum**: 10MB (configurable via `MAX_FILE_SIZE`)
- **Whisper API Limit**: 25MB

### Upload Directory
Files are stored in the `uploads/` directory with unique filenames:
```
uploads/
├── ideadrop_1234567890_recording1.m4a
├── ideadrop_1234567891_recording2.m4a
└── ...
```

## 🧪 Testing

### Test with cURL
```bash
# Test health endpoint
curl http://localhost:3000/health

# Test recording service health
curl http://localhost:3000/api/recordings/health

# Upload test audio file
curl -X POST \
  -F "audio=@test-recording.m4a" \
  http://localhost:3000/api/recordings/upload

# Get statistics
curl http://localhost:3000/api/recordings/stats
```

### Test with Postman
1. Import the collection (if available)
2. Set the base URL to `http://localhost:3000`
3. Test each endpoint

## 📊 Monitoring

### Logs
The server provides comprehensive logging:
- Request/response logging with Morgan
- Error logging with stack traces
- Processing status updates
- File operation logs

### Health Checks
- Server health: `/health`
- Recording service: `/api/recordings/health`
- File system accessibility
- API key configuration status

## 🚨 Error Handling

### Common Error Responses

**File Too Large (413)**
```json
{
  "error": "File too large",
  "message": "Audio file exceeds maximum size limit"
}
```

**Invalid File Type (400)**
```json
{
  "error": "Invalid file",
  "message": "Invalid file extension. Allowed: .m4a, .mp3, .wav, .aac"
}
```

**Processing Failed (500)**
```json
{
  "error": "Processing failed",
  "message": "OpenAI API error: Invalid API key",
  "timestamp": "2024-01-15T10:30:00.000Z"
}
```

## 🔒 Security

- **Helmet.js**: Security headers
- **CORS**: Configurable cross-origin requests
- **File validation**: Type and size restrictions
- **Input sanitization**: Request body validation
- **Error masking**: Sensitive information protection

## 📈 Performance

- **File streaming**: Efficient file handling
- **Async processing**: Non-blocking operations
- **Memory management**: Proper cleanup and garbage collection
- **Response optimization**: Minimal payload sizes

## 🔮 Future Enhancements

- [ ] Database integration for recording history
- [ ] User authentication and authorization
- [ ] Email delivery via Mailgun
- [ ] Webhook support for async processing
- [ ] Rate limiting and usage quotas
- [ ] Audio file compression
- [ ] Multiple language support
- [ ] Real-time processing status

## 🐛 Troubleshooting

### Common Issues

**1. OpenAI API Key Error**
```
Error: Invalid OpenAI API key. Please check your credentials.
```
- Verify your API key in `.env`
- Check if the key has sufficient credits
- Ensure the key has access to Whisper API

**2. File Upload Fails**
```
Error: Upload error
Message: MulterError: File too large
```
- Check file size limits
- Verify file format is supported
- Check disk space availability

**3. Permission Denied**
```
Error: EACCES: permission denied
```
- Check directory permissions
- Ensure uploads directory exists
- Verify file system access rights

### Debug Mode
Enable debug logging by setting:
```env
NODE_ENV=development
DEBUG=*
```

## 📝 License

MIT License - see LICENSE file for details

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## 📞 Support

For issues and questions:
- Create an issue in the repository
- Check the troubleshooting section
- Review the API documentation 