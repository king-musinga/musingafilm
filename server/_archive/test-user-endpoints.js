import fetch from 'node-fetch';

const BASE_URL = 'http://localhost:4000';

async function testEndpoints() {
  try {
    console.log('Testing user management endpoints...\n');
    
    // Test GET users
    console.log('1. Testing GET /admin/users');
    const usersResponse = await fetch(`${BASE_URL}/admin/users`);
    console.log('Status:', usersResponse.status);
    
    // Test DELETE user (should fail without auth)
    console.log('\n2. Testing DELETE /admin/users/1');
    const deleteResponse = await fetch(`${BASE_URL}/admin/users/1`, { method: 'DELETE' });
    console.log('Status:', deleteResponse.status);
    console.log('Response:', await deleteResponse.text());
    
    // Test PUT user (should fail without auth)
    console.log('\n3. Testing PUT /admin/users/1');
    const putResponse = await fetch(`${BASE_URL}/admin/users/1`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Test User', email: 'test@example.com' })
    });
    console.log('Status:', putResponse.status);
    console.log('Response:', await putResponse.text());
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

testEndpoints();
