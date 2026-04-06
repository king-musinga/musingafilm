// Cross-platform mobile device detection and optimization utilities

export interface DeviceInfo {
  isIOS: boolean;
  isAndroid: boolean;
  isIPhone: boolean;
  isIPad: boolean;
  isSafari: boolean;
  isChrome: boolean;
  isFirefox: boolean;
  isEdge: boolean;
  isWebView: boolean;
  isStandalone: boolean;
  hasNotch: boolean;
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  deviceMemory?: number;
  connectionType?: string;
}

export const getDeviceInfo = (): DeviceInfo => {
  const userAgent = navigator.userAgent.toLowerCase();
  const screenWidth = window.screen.width;
  const screenHeight = window.screen.height;
  const pixelRatio = window.devicePixelRatio || 1;

  // iOS detection
  const isIOS = /iphone|ipad|ipod/.test(userAgent);
  const isIPhone = /iphone/.test(userAgent);
  const isIPad = /ipad/.test(userAgent);
  
  // Android detection
  const isAndroid = /android/.test(userAgent);
  
  // Browser detection
  const isSafari = /safari/.test(userAgent) && !/chrome/.test(userAgent);
  const isChrome = /chrome/.test(userAgent) && !/edge/.test(userAgent);
  const isFirefox = /firefox/.test(userAgent);
  const isEdge = /edge/.test(userAgent);
  
  // WebView detection
  const isWebView = (
    (isIOS && (/wkwebview/.test(userAgent) || !isSafari)) ||
    (isAndroid && (/wv/.test(userAgent) || /version\/\d+\.\d+/.test(userAgent)))
  );
  
  // Standalone mode (PWA)
  const isStandalone = 'standalone' in window.navigator && (window.navigator as any).standalone;
  
  // Notch detection (simplified)
  const hasNotch = (
    (isIPhone && screenHeight >= 812 && pixelRatio >= 2) || // iPhone X+
    (screenWidth === 414 && screenHeight === 896) || // iPhone XR/11
    (screenWidth === 375 && screenHeight === 812)    // iPhone X/11 Pro
  );
  
  // Device memory (Chrome only)
  const deviceMemory = (navigator as any).deviceMemory;
  
  // Connection type
  const connection = (navigator as any).connection;
  const connectionType = connection ? connection.effectiveType : undefined;

  return {
    isIOS,
    isAndroid,
    isIPhone,
    isIPad,
    isSafari,
    isChrome,
    isFirefox,
    isEdge,
    isWebView,
    isStandalone,
    hasNotch,
    screenWidth,
    screenHeight,
    pixelRatio,
    deviceMemory,
    connectionType,
  };
};

// Get safe area insets for notched devices
export const getSafeAreaInsets = () => {
  const style = getComputedStyle(document.documentElement);
  return {
    top: parseInt(style.getPropertyValue('env(safe-area-inset-top)') || '0'),
    right: parseInt(style.getPropertyValue('env(safe-area-inset-right)') || '0'),
    bottom: parseInt(style.getPropertyValue('env(safe-area-inset-bottom)') || '0'),
    left: parseInt(style.getPropertyValue('env(safe-area-inset-left)') || '0'),
  };
};

// iOS-specific fixes
export const applyIOSFixes = () => {
  const device = getDeviceInfo();
  if (!device.isIOS) return;

  // Prevent zoom on input focus (iOS Safari)
  const inputs = document.querySelectorAll('input, textarea, select');
  inputs.forEach(input => {
    input.addEventListener('touchstart', () => {
      (input as HTMLElement).style.fontSize = '16px';
    });
    
    input.addEventListener('blur', () => {
      (input as HTMLElement).style.fontSize = '';
    });
  });

  // Fix 100vh issue on iOS Safari
  const setVH = () => {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);
  };
  
  setVH();
  window.addEventListener('resize', setVH);
  window.addEventListener('orientationchange', setVH);

  // Prevent elastic scrolling
  document.body.addEventListener('touchmove', (e) => {
    if (e.target === document.body) {
      e.preventDefault();
    }
  }, { passive: false });
};

// Android-specific fixes
export const applyAndroidFixes = () => {
  const device = getDeviceInfo();
  if (!device.isAndroid) return;

  // Fix Chrome's address bar hiding
  const setVH = () => {
    const vh = window.innerHeight * 0.01;
    document.documentElement.style.setProperty('--vh', `${vh}px`);
  };
  
  setVH();
  window.addEventListener('resize', setVH);

  // Fix scroll behavior
  document.documentElement.style.scrollBehavior = 'smooth';
};

// Cross-platform touch event handling
export const createTouchHandler = (element: HTMLElement, options: {
  onTouchStart?: (e: TouchEvent) => void;
  onTouchMove?: (e: TouchEvent) => void;
  onTouchEnd?: (e: TouchEvent) => void;
  onTap?: (e: TouchEvent) => void;
  onSwipe?: (direction: 'left' | 'right' | 'up' | 'down', e: TouchEvent) => void;
  swipeThreshold?: number;
  tapTimeout?: number;
}) => {
  const {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTap,
    onSwipe,
    swipeThreshold = 50,
    tapTimeout = 300
  } = options;

  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let isTap = true;

  const handleTouchStart = (e: TouchEvent) => {
    const touch = e.touches[0];
    startX = touch.clientX;
    startY = touch.clientY;
    startTime = Date.now();
    isTap = true;
    onTouchStart?.(e);
  };

  const handleTouchMove = (e: TouchEvent) => {
    const touch = e.touches[0];
    const deltaX = Math.abs(touch.clientX - startX);
    const deltaY = Math.abs(touch.clientY - startY);
    
    if (deltaX > 10 || deltaY > 10) {
      isTap = false;
    }
    
    onTouchMove?.(e);
  };

  const handleTouchEnd = (e: TouchEvent) => {
    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - startX;
    const deltaY = touch.clientY - startY;
    const deltaTime = Date.now() - startTime;
    
    // Handle swipe
    if (onSwipe && deltaTime < 500) {
      if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > swipeThreshold) {
        onSwipe(deltaX > 0 ? 'right' : 'left', e);
      } else if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > swipeThreshold) {
        onSwipe(deltaY > 0 ? 'down' : 'up', e);
      }
    }
    
    // Handle tap
    if (onTap && isTap && deltaTime < tapTimeout) {
      onTap(e);
    }
    
    onTouchEnd?.(e);
  };

  element.addEventListener('touchstart', handleTouchStart, { passive: false });
  element.addEventListener('touchmove', handleTouchMove, { passive: false });
  element.addEventListener('touchend', handleTouchEnd, { passive: false });

  return {
    remove: () => {
      element.removeEventListener('touchstart', handleTouchStart);
      element.removeEventListener('touchmove', handleTouchMove);
      element.removeEventListener('touchend', handleTouchEnd);
    }
  };
};

// Responsive breakpoints for different devices
export const getResponsiveBreakpoints = () => {
  const device = getDeviceInfo();
  
  return {
    xs: device.isIPhone ? 0 : 320,
    sm: device.isIPhone ? 375 : 576,
    md: device.isIPad ? 768 : 768,
    lg: device.isIPad ? 1024 : 992,
    xl: 1200,
    xxl: 1400,
  };
};

// Optimize performance based on device capabilities
export const getPerformanceSettings = () => {
  const device = getDeviceInfo();
  
  return {
    animationDuration: device.isIOS || device.isAndroid ? 0.3 : 0.5,
    enableAnimations: !(device.deviceMemory && device.deviceMemory < 4),
    enableParallax: device.pixelRatio <= 2,
    enable3D: device.pixelRatio >= 2 && !device.isWebView,
    imageQuality: device.connectionType?.includes('2g') ? 60 : 80,
    videoQuality: device.connectionType?.includes('2g') ? 360 : 720,
  };
};

// Platform-specific CSS classes
export const getPlatformClasses = () => {
  const device = getDeviceInfo();
  
  const classes = [];
  
  if (device.isIOS) classes.push('platform-ios');
  if (device.isAndroid) classes.push('platform-android');
  if (device.isIPhone) classes.push('device-iphone');
  if (device.isIPad) classes.push('device-ipad');
  if (device.isSafari) classes.push('browser-safari');
  if (device.isChrome) classes.push('browser-chrome');
  if (device.isWebView) classes.push('webview');
  if (device.isStandalone) classes.push('standalone');
  if (device.hasNotch) classes.push('has-notch');
  if (device.pixelRatio >= 2) classes.push('retina');
  if (device.pixelRatio >= 3) classes.push('retina-3x');
  
  return classes.join(' ');
};

// Initialize all platform-specific fixes
export const initializeMobileOptimizations = () => {
  const device = getDeviceInfo();
  
  // Apply platform-specific fixes
  applyIOSFixes();
  applyAndroidFixes();
  
  // Add platform classes to body
  document.body.className += ' ' + getPlatformClasses();
  
  // Set CSS variables for safe areas
  const safeArea = getSafeAreaInsets();
  document.documentElement.style.setProperty('--safe-area-top', `${safeArea.top}px`);
  document.documentElement.style.setProperty('--safe-area-bottom', `${safeArea.bottom}px`);
  document.documentElement.style.setProperty('--safe-area-left', `${safeArea.left}px`);
  document.documentElement.style.setProperty('--safe-area-right', `${safeArea.right}px`);
  
  // Set viewport height variable
  const vh = window.innerHeight * 0.01;
  document.documentElement.style.setProperty('--vh', `${vh}px`);
  
  // Performance settings
  const perf = getPerformanceSettings();
  document.documentElement.style.setProperty('--animation-duration', `${perf.animationDuration}s`);
  
  return { device, safeArea, performance: perf };
};
