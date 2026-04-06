import { validateVideoUrl } from './utils/videoUtils.js';

// Test the hglink.to URL
const testUrl = 'https://hglink.to/q52yximyyh94';
console.log('Testing URL:', testUrl);
const result = validateVideoUrl(testUrl);
console.log('Validation result:', result);
