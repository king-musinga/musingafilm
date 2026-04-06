import fetch from 'node-fetch';

async function testFileServing() {
  try {
    console.log('Testing file serving...');
    
    // Test a known file
    const testFile = 'http://localhost:4001/uploads/1767881272746-80906548-BAD_INFLUENCER_S01E01.mp4';
    
    console.log(`Testing: ${testFile}`);
    
    const response = await fetch(testFile, {
      method: 'HEAD'
    });
    
    console.log(`Status: ${response.status}`);
    console.log(`Content-Type: ${response.headers.get('content-type')}`);
    console.log(`CORS: ${response.headers.get('access-control-allow-origin')}`);
    
    if (response.ok) {
      console.log('✅ File serving works!');
    } else {
      console.log('❌ File serving failed');
    }
    
  } catch (error) {
    console.error('Test failed:', error);
  }
}

testFileServing();
