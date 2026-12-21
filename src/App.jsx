import { useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, getRedirectResult } from 'firebase/auth';
import { auth, proveedorGoogle, configurado } from './firebase';
import Monito from './components/Monito.jsx';
import Aviso from './components/Aviso.jsx';
import Principal from './components/Principal.jsx';

export default function App() {
  const [usuario, setUsuario] = useState(undefined); // undefined = cargando
  const [error, setError] = useState('');

  useEffect(() => {
    if (!configurado) return;
    getRedirectResult(auth).catch((e) => setError(mensajeError(e)));
    return onAuthStateChanged(auth, (u) => setUsuario(u || null));
  }, []);

  if (!configurado) {
    return (
      <div className="pantalla-centro">
        <Monito estado="preocupado" />
        <h1>Falta un pasito</h1>
        <p>Pega la configuración de Firebase en <code>src/firebase-config.js</code> y vuelve a cargar.</p>
      </div>
    );
  }

  if (usuario === undefined) {
    return (
      <div className="pantalla-centro">
        <Monito size={90} estado="neutral" />
        <p>Cargando…</p>
      </div>
    );
  }

  if (!usuario) {
    const entrar = async () => {
      setError('');
      try {
        await signInWithPopup(auth, proveedorGoogle);
      } catch (e) {
        // En algunos celulares (app instalada) las ventanas emergentes no funcionan: usamos redirección.
        if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) {
          await signInWithRedirect(auth, proveedorGoogle);
        } else if (e.code !== 'auth/popup-closed-by-user') {
          setError(mensajeError(e));
        }
      }
    };
    return (
      <div className="pantalla-centro login">
        <Monito size={170} estado="feliz" />
        <h1 className="marca">llegandoalprime</h1>
        <p className="subtitulo">Anota lo que comes en segundos. Sin dramas.</p>
        <button className="btn btn-primario btn-grande" onClick={entrar}>
          <span className="g-logo">G</span> Entrar con Google
        </button>
        {error && <p className="error">{error}</p>}
        <Aviso compacto />
      </div>
    );
  }

  return <Principal usuario={usuario} />;
}

function mensajeError(e) {
  if (e?.code === 'auth/unauthorized-domain')
    return 'Este dominio no está autorizado en Firebase (Authentication → Configuración → Dominios autorizados).';
  return 'No se pudo iniciar sesión. Intenta de nuevo.';
}
