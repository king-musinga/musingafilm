import { useEffect, useState } from 'react';

interface DeviceDetectionResult {
  isMobile: boolean;
  isTablet: boolean;
  deviceType: 'mobile' | 'tablet' | 'desktop';
}

export const useDeviceDetection = (): DeviceDetectionResult => {
  const [deviceInfo, setDeviceInfo] = useState<DeviceDetectionResult>({
    isMobile: false,
    isTablet: false,
    deviceType: 'desktop'
  });

  useEffect(() => {
    const checkDevice = () => {
      const width = window.innerWidth;
      const isMobile = width <= 768;
      const isTablet = width > 768 && width <= 1024;
      const deviceType = isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop';
      
      setDeviceInfo({ isMobile, isTablet, deviceType });
    };

    checkDevice();
    window.addEventListener('resize', checkDevice);
    return () => window.removeEventListener('resize', checkDevice);
  }, []);

  return deviceInfo;
};
