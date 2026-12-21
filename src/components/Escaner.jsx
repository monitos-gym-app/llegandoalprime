import { useEffect, useRef, useState } from 'react';
import { BrowserMultiFormatReader } from '@zxing/browser';
import { BarcodeFormat, DecodeHintType } from '@zxing/library';

// Lector de código de barras con la cámara trasera. Funciona en Android y iPhone (requiere https).
export default function Escaner({ onCodigo, onCerrar, onTabla }) {
  const video = useRef(null);
  const [error, setError] = useState('');
  const [manual, setManual] = useState('');
  const avisar = useRef(onCodigo);
  avisar.current = onCodigo;

  useEffect(() => {
    const hints = new Map();
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E, BarcodeFormat.CODE_128
    ]);
    const lector = new BrowserMultiFormatReader(hints, { delayBetweenScanAttempts: 150 });
    let controles = null;
    let listo = false;

    lector
      .decodeFromConstraints(
        { video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } } },
        video.current,
        (resultado, _err, ctrl) => {
          if (resultado && !listo) {
            listo = true;
            navigator.vibrate?.(60);
            ctrl.stop();
            avisar.current(resultado.getText());
          }
        }
      )
      .then((c) => {
        controles = c;
        if (listo) c.stop();
      })
      .catch((e) => {
        setError(
          e?.name === 'NotAllowedError'
            ? 'No tengo permiso para usar la cámara. Actívalo en la configuración del navegador o escribe el código abajo.'
            : 'No pude abrir la cámara. Puedes escribir el código abajo.'
        );
      });

    return () => controles?.stop();
  }, []);

  const enviarManual = (e) => {
    e.preventDefault();
    const c = manual.replace(/\D/g, '');
    if (c.length >= 6) onCodigo(c);
  };

  return (
    <>
      <div className="hoja-cabecera">
        <button className="btn-icono" onClick={onCerrar} aria-label="Volver">‹</button>
        <h2>Escanear código</h2>
      </div>
      {!error ? (
        <div className="visor">
          <video ref={video} muted playsInline />
          <div className="visor-marco" />
          <p className="visor-ayuda">Apunta al código de barras del envase</p>
        </div>
      ) : (
        <p className="nota-ajuste">{error}</p>
      )}
      <form onSubmit={enviarManual} className="codigo-manual">
        <input
          inputMode="numeric"
          placeholder="O escribe el número del código"
          value={manual}
          onChange={(e) => setManual(e.target.value.replace(/\D/g, ''))}
        />
        <button className="btn btn-primario" type="submit" disabled={manual.length < 6}>Buscar</button>
      </form>
      {onTabla && (
        <button className="btn btn-secundario" onClick={onTabla}>
          ¿No lee el código? 📄 Fotografía la tabla nutricional
        </button>
      )}
    </>
  );
}
