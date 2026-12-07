// SPDX-License-Identifier: MIT
/* The page owns its runtime instance (WS1-T3), so the classic install at the bottom of runtime.js
 * stands down and engine/boot.js creates the instance itself.
 *
 * A separate file on purpose: an inline <script> is blocked by `script-src 'self'`, which is the CSP
 * the Electron shell and the served preview both set (WS6-T4, finding 2).
 */
window.JSV_OWN_INSTANCE = true;
