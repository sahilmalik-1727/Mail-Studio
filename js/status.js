'use strict';

// Both phone previews use the same status bar.
function statusBarMarkup() {
  return `<div class="status-bar" role="group" aria-label="Phone status">
    <span class="status-time"></span>
    <span class="camera-hole" aria-hidden="true"></span>
    <div class="network-icons">
      <svg class="wifi-bars" width="17" height="13" viewBox="0 0 34 26" fill="currentColor" role="img" aria-label="Wi-Fi 6">
        <g fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="3.45">
          <path d="M2 10Q11 1 22.6 6.6M5.4 13.5Q12 7.6 22 12M9 17.1Q13 13.7 18.2 16.1"/>
        </g>
        <circle cx="14.2" cy="20.7" r="2.2"/>
        <path fill-rule="evenodd" d="M32.1 2.2 31.5 4q-4.2-1-4.7 1.9 5.6-1.9 5.6 2.6c0 4.8-7.9 5.5-7.9-.4q0-7.7 7.6-5.9Zm-5 6.3a1.5 1.55 0 1 0 3 0 1.5 1.55 0 1 0-3 0Z"/>
        <path d="M21.4 16v7.5m-3-2.8 3 3 3-3m4.2 1.8V15m-3 2.9 3-3 3 3" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="2.1" fill="none"/>
      </svg>
      <svg class="mobile-bars" width="12" height="13" viewBox="0 0 24 26" fill="currentColor" role="img" aria-label="Full mobile signal">
        <rect x=".3" y="18.6" width="4" height="6" rx="1.4"/>
        <rect x="5.1" y="14.4" width="4" height="10.2" rx="1.4"/>
        <rect x="9.9" y="10.1" width="4" height="14.5" rx="1.4"/>
        <rect x="14.7" y="5.9" width="4" height="18.7" rx="1.4"/>
        <rect x="19.5" y="1.6" width="4" height="23" rx="1.4"/>
      </svg>
      <span class="battery-pill" role="img"><span class="battery-number"></span></span>
    </div>
  </div>`;
}

const drainStep = 5 * 60 * 1000;
const batteryKey = 'mail-studio:battery:' + location.pathname;
let batteryStart = Date.now();
try {
  const previous = Number(sessionStorage.getItem(batteryKey));
  if (previous > 0 && previous <= batteryStart) batteryStart = previous;
  sessionStorage.setItem(batteryKey, String(batteryStart));
} catch { /* The simulation also runs when session storage is blocked. */ }


