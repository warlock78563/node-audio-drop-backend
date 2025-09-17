/**
 * Request logging middleware for detailed debugging
 * Logs all incoming requests with comprehensive information
 */

const requestLogger = (req, res, next) => {
  const requestId = `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const startTime = Date.now();
  
  // Log request start
  console.log(`🌐 [${requestId}] ===== INCOMING REQUEST =====`);
  console.log(`📅 [${requestId}] Timestamp: ${new Date().toISOString()}`);
  console.log(`🔗 [${requestId}] Method: ${req.method}`);
  console.log(`📍 [${requestId}] URL: ${req.originalUrl}`);
  console.log(`🌍 [${requestId}] Protocol: ${req.protocol}`);
  console.log(`🏠 [${requestId}] Host: ${req.get('Host')}`);
  console.log(`📍 [${requestId}] Remote IP: ${req.ip || req.connection.remoteAddress || 'Unknown'}`);
  console.log(`🌐 [${requestId}] User Agent: ${req.get('User-Agent') || 'Unknown'}`);
  console.log(`📱 [${requestId}] Accept: ${req.get('Accept') || 'Unknown'}`);
  console.log(`📋 [${requestId}] Content-Type: ${req.get('Content-Type') || 'Unknown'}`);
  console.log(`📏 [${requestId}] Content-Length: ${req.get('Content-Length') || 'Unknown'}`);
  
  // Log query parameters
  if (Object.keys(req.query).length > 0) {
    console.log(`🔍 [${requestId}] Query Parameters:`, JSON.stringify(req.query, null, 2));
  }
  
  // Log request headers (excluding sensitive ones)
  const safeHeaders = { ...req.headers };
  delete safeHeaders.authorization;
  delete safeHeaders.cookie;
  if (Object.keys(safeHeaders).length > 0) {
    console.log(`📋 [${requestId}] Request Headers:`, JSON.stringify(safeHeaders, null, 2));
  }
  
  // Log request body for non-GET requests
  if (req.method !== 'GET' && req.body && Object.keys(req.body).length > 0) {
    console.log(`📦 [${requestId}] Request Body:`, JSON.stringify(req.body, null, 2));
  }
  
  // Log file upload info if present
  if (req.file) {
    console.log(`📁 [${requestId}] File Upload Info:`);
    console.log(`   - Field name: ${req.file.fieldname}`);
    console.log(`   - Original name: ${req.file.originalname}`);
    console.log(`   - MIME type: ${req.file.mimetype}`);
    console.log(`   - Size: ${req.file.size} bytes`);
    console.log(`   - Destination: ${req.file.destination}`);
    console.log(`   - Filename: ${req.file.filename}`);
    console.log(`   - Path: ${req.file.path}`);
  }
  
  // Override res.end to log response
  const originalEnd = res.end;
  res.end = function(chunk, encoding) {
    const duration = Date.now() - startTime;
    const statusCode = res.statusCode;
    
    console.log(`📤 [${requestId}] ===== RESPONSE SENT =====`);
    console.log(`⏱️ [${requestId}] Total request time: ${duration}ms`);
    console.log(`📊 [${requestId}] Status Code: ${statusCode}`);
    console.log(`📏 [${requestId}] Response size: ${chunk ? chunk.length : 0} bytes`);
    console.log(`🎯 [${requestId}] Request completed: ${req.method} ${req.originalUrl} -> ${statusCode}`);
    
    // Log error responses
    if (statusCode >= 400) {
      console.log(`❌ [${requestId}] Error response sent`);
      if (chunk) {
        try {
          const responseBody = JSON.parse(chunk.toString());
          console.log(`📋 [${requestId}] Error response body:`, JSON.stringify(responseBody, null, 2));
        } catch (e) {
          console.log(`📋 [${requestId}] Error response body (raw):`, chunk.toString());
        }
      }
    }
    
    // Call original end method
    originalEnd.call(this, chunk, encoding);
  };
  
  // Add request ID to response headers for debugging
  res.setHeader('X-Request-ID', requestId);
  
  next();
};

module.exports = requestLogger; 