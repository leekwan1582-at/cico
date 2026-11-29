/**
 * @file Adaptive Theme Toggle Component (Light / Dark / System Auto)
 * @description Syncs `themeAtom` with `localStorage` and sets `data-bs-theme` on `document.documentElement`.
 * @module components/common/ThemeToggle
 */

import { useEffect } from 'react';
import { useAtom } from 'jotai';
import PropTypes from 'prop-types';
import { themeAtom } from '../../atoms/cryptoAlertsAtoms.js';

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: '☀️' },
  { value: 'dark', label: 'Dark', icon: '🌙' },
  { value: 'auto', label: 'System (Auto)', icon: '🌓' },
];

export default function ThemeToggle({ compact = false }) {
  const [theme, setTheme] = useAtom(themeAtom);

  useEffect(() => {
    const applyResolvedTheme = (mode) => {
      let resolved = mode;
      if (mode === 'auto') {
        const prefersDark =
          typeof window !== 'undefined' &&
          typeof window.matchMedia === 'function' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches;
        resolved = prefersDark ? 'dark' : 'light';
      }
      if (typeof document !== 'undefined') {
        document.documentElement.setAttribute('data-bs-theme', resolved);
      }
    };

    applyResolvedTheme(theme);
    try {
      localStorage.setItem('theme', theme);
    } catch {
      // Ignore storage access errors
    }
  }, [theme]);

  const currentOption = THEME_OPTIONS.find((opt) => opt.value === theme) || THEME_OPTIONS[1];
  const dropdownId = compact ? 'themeDropdownMobile' : 'themeDropdownDesktop';

  return (
    <div className="dropdown">
      <button
        className="btn btn-outline-secondary btn-sm dropdown-toggle d-flex align-items-center justify-content-center text-light border-secondary py-1 px-2"
        type="button"
        id={dropdownId}
        data-bs-toggle="dropdown"
        aria-expanded="false"
        title={`Theme: ${currentOption.label}`}
        aria-label={`Change Theme (Current: ${currentOption.label})`}
      >
        <span>{currentOption.icon}</span>
      </button>
      <ul
        className="dropdown-menu dropdown-menu-end shadow-sm"
        aria-labelledby={dropdownId}
      >
        {THEME_OPTIONS.map((opt) => (
          <li key={opt.value}>
            <button
              type="button"
              className={`dropdown-item d-flex align-items-center gap-2 ${
                theme === opt.value ? 'active' : ''
              }`}
              onClick={() => setTheme(opt.value)}
              aria-pressed={theme === opt.value}
            >
              <span>{opt.icon}</span>
              <span>{opt.label}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

ThemeToggle.propTypes = {
  compact: PropTypes.bool,
};
