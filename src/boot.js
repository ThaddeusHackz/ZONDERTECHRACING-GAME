import { startSignatureMotion } from './signature-motion.js';
// The island menu shows the diorama itself, so the streak overlay stays on the other venues.
if (['coast', 'motorway', 'tema', 'coastal'].some(k => new URLSearchParams(location.search).has(k))) startSignatureMotion({ scene: 'warp', colors: ['#ff3d2e', '#ffd166', '#4cc9f0'], blend: 'normal', only: '#menu' });
// The loading/error surface must also work if the renderer cannot start.
const message = document.getElementById('loading');
const start = document.getElementById('start');
import('./main.js').then(() => {
  message.hidden = true;
  start.disabled = false;
}).catch(error => {
  console.error('Garage initialization failed', error);
  message.textContent = 'Could not start the 3D view. Check your connection and WebGL 2 support, then reload.';
  start.textContent = 'RELOAD';
  start.onclick = () => location.reload();
  start.disabled = false;
});
