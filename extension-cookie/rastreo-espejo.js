// Puente de solo lectura para la copia de Rastreo (em-rastreo-pruebas.pages.dev).
// La pagina pide datos con postMessage EM_API; aqui se pasan al background y se regresa la respuesta.
(function () {
  const ORIGEN = location.origin;
  const version = chrome.runtime.getManifest().version;
  const contestar = (id, status, texto) => window.postMessage({ type: 'EM_API_R', id, status, texto }, ORIGEN);
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.origin !== ORIGEN || !e.data || typeof e.data !== 'object') return;
    const d = e.data;
    if (d.type === 'EM_HOLA') {
      window.postMessage({ type: 'EM_HOLA_R', version }, ORIGEN);
      return;
    }
    if (d.type !== 'EM_API' || typeof d.id !== 'string' || typeof d.ruta !== 'string') return;
    try {
      chrome.runtime.sendMessage({ type: 'emRastreoCopiaApi', ruta: d.ruta }, (r) => {
        if (chrome.runtime.lastError || !r) {
          contestar(d.id, 502, JSON.stringify({ ok: false, error: 'La extension no contesto.' }));
          return;
        }
        contestar(d.id, r.status || 502, r.texto || '');
      });
    } catch (x) {
      contestar(d.id, 502, JSON.stringify({ ok: false, error: 'Recarga la pagina: la extension se actualizo.' }));
    }
  });
})();
