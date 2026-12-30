import './content.js'; // fills in the text; works even if 3D is unavailable
import './wisp.js';    // the AI guide
import { startFlat } from './flat.js';

const play = document.querySelector('#play'); let game;
play.onclick = async () => { play.disabled = true; play.textContent = 'Loading'; try { await started; game ??= await import('./game.js'); game.openGame(); } catch (e) { console.warn(e); play.textContent = 'Needs 3D graphics'; return; } play.disabled = false; play.textContent = 'Game mode'; };
const started = import('./scene.js'); started.catch(e => { console.warn('3D could not start, using the 2D multiverse.', e); startFlat(e); });
