// Mobile performance optimization utilities

export const isMobileDevice = () => {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
    navigator.userAgent
  ) || window.innerWidth <= 768;
};

export const isTouchDevice = () => {
  return 'ontouchstart' in window || navigator.maxTouchPoints > 0;
};

export const getDevicePerformance = () => {
  const connection = (navigator as any).connection || 
                    (navigator as any).mozConnection || 
                    (navigator as any).webkitConnection;
  
  return {
    isSlowConnection: connection ? (connection.effectiveType || '').includes('2g') : false,
    isLowEndDevice: navigator.hardwareConcurrency <= 4,
    isMobile: isMobileDevice(),
    isTouch: isTouchDevice(),
    memory: (navigator as any).deviceMemory || 4,
  };
};

// Lazy load images for better performance
export const lazyLoadImage = (src: string, callback?: () => void) => {
  const img = new Image();
  img.onload = () => callback?.();
  img.src = src;
  return img;
};

// Optimize image quality based on device
export const getOptimizedImageUrl = (baseUrl: string, width: number) => {
  const device = getDevicePerformance();
  let quality = 80;
  
  if (device.isSlowConnection) {
    quality = 60;
  } else if (device.isLowEndDevice) {
    quality = 70;
  }
  
  // Add width and quality parameters (adjust based on your image service)
  return `${baseUrl}?w=${width}&q=${quality}`;
};

// Debounce for performance on mobile
export const debounce = <T extends (...args: any[]) => any>(
  func: T,
  wait: number
): ((...args: Parameters<T>) => void) => {
  let timeout: NodeJS.Timeout;
  return (...args: Parameters<T>) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

// Throttle for scroll events on mobile
export const throttle = <T extends (...args: any[]) => any>(
  func: T,
  limit: number
): ((...args: Parameters<T>) => void) => {
  let inThrottle: boolean;
  return (...args: Parameters<T>) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
};

// Check if element is in viewport for lazy loading
export const isInViewport = (element: Element) => {
  const rect = element.getBoundingClientRect();
  return (
    rect.top >= 0 &&
    rect.left >= 0 &&
    rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
    rect.right <= (window.innerWidth || document.documentElement.clientWidth)
  );
};

// Intersection Observer for lazy loading
export const createIntersectionObserver = (
  callback: (entries: IntersectionObserverEntry[]) => void,
  options: IntersectionObserverInit = {}
) => {
  const defaultOptions = {
    root: null,
    rootMargin: '50px',
    threshold: 0.1,
    ...options
  };

  return new IntersectionObserver(callback, defaultOptions);
};

// Reduce motion for users who prefer it
export const shouldReduceMotion = () => {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

// Get safe area insets for mobile devices with notches
export const getSafeAreaInsets = () => {
  const style = getComputedStyle(document.documentElement);
  return {
    top: parseInt(style.getPropertyValue('--safe-area-inset-top') || '0'),
    right: parseInt(style.getPropertyValue('--safe-area-inset-right') || '0'),
    bottom: parseInt(style.getPropertyValue('--safe-area-inset-bottom') || '0'),
    left: parseInt(style.getPropertyValue('--safe-area-inset-left') || '0'),
  };
};

// Optimize animations for mobile
export const getMobileAnimationDuration = (baseDuration: number) => {
  const device = getDevicePerformance();
  if (device.isLowEndDevice || device.isSlowConnection) {
    return baseDuration * 0.7; // Faster animations on slower devices
  }
  if (shouldReduceMotion()) {
    return 0; // No animations if user prefers reduced motion
  }
  return baseDuration;
};
