// Custom hook for license/access code management

import { useState, useEffect, useCallback } from 'react';
import type { LicenseData } from '../types';
import { loadLicense, saveLicense, clearLicense } from '../utils/storage';
import { validateCode, createLicenseData } from '../utils/codeValidation';

export interface UseLicenseReturn {
  isUnlocked: boolean;
  license: LicenseData | null;
  isValidating: boolean;
  error: string | null;
  validate: (code: string) => Promise<boolean>;
  logout: () => void;
}

export function useLicense(): UseLicenseReturn {
  const [license, setLicense] = useState<LicenseData | null>(() => loadLicense());
  const [isValidating, setIsValidating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Check if license is valid on mount
  useEffect(() => {
    const stored = loadLicense();
    if (stored) {
      setLicense(stored);
    }
  }, []);

  const validate = useCallback(async (code: string): Promise<boolean> => {
    setIsValidating(true);
    setError(null);

    try {
      const result = await validateCode(code);

      if (result.valid && result.plan) {
        const licenseData = createLicenseData(result.plan);
        saveLicense(licenseData);
        setLicense(licenseData);
        return true;
      } else {
        setError(result.message || 'Invalid access code');
        return false;
      }
    } catch (err) {
      setError('Unable to validate code. Please try again.');
      console.error('Validation error:', err);
      return false;
    } finally {
      setIsValidating(false);
    }
  }, []);

  const logout = useCallback(() => {
    clearLicense();
    setLicense(null);
    setError(null);
  }, []);

  return {
    isUnlocked: license !== null,
    license,
    isValidating,
    error,
    validate,
    logout,
  };
}
