import { useEffect, useMemo, useState } from 'react';
import { escucharUsuario, escucharPropios } from '../lib/datos';
import { perfilValido } from '../lib/calculos';
import { cargarOff, preparar, unirListas, crearBuscador } from '../lib/alimentos';
import Hoy from './Hoy.jsx';
import Perfil from './Perfil.jsx';
import Progreso from './Progreso.jsx';
import Monito from './Monito.jsx';

export default function Principal({ usuario }) {
  const [datos, setDatos] = useState(null);
  const [propiosRaw, setPropiosRaw] = useState([]);
  const [off, setOff] = useState([]);
  const [pestana, setPestana] = useState('hoy');

  useEffect(() => escucharUsuario(usuario.uid, setDatos), [usuario.uid]);
  useEffect(() => escucharPropios(usuario.uid, setPropiosRaw), [usuario.uid]);
  useEffect(() => {
    cargarOff().then(setOff);
  }, []);

  // Catálogo completo + buscador (se rehace solo cuando cambian tus alimentos)
  const catalogo = useMemo(() => {
    const propios = propiosRaw.map((a) => preparar({ ...a, origen: 'propio' }));
    const lista = unirListas(propios, off);
    return { propios, lista, buscar: crearBuscador(lista), porId: Object.fromEntries(lista.map((a) => [a.id, a])) };
  }, [propiosRaw, off]);

  if (!datos) {
    return (
      <div className="pantalla-centro">
        <Monito size={90} />
        <p>Cargando tus datos…</p>
      </div>
    );
  }

  if (!perfilValido(datos.perfil) || !datos.metaKcal) {
    return (
      <div className="app">
        <main className="contenido">
          <Perfil usuario={usuario} datos={datos} bienvenida onListo={() => setPestana('hoy')} />
        </main>
      </div>
    );
  }

  return (
    <div className="app">
      <main className="contenido">
        {pestana === 'hoy' && <Hoy usuario={usuario} datos={datos} catalogo={catalogo} />}
        {pestana === 'progreso' && <Progreso usuario={usuario} datos={datos} />}
        {pestana === 'perfil' && <Perfil usuario={usuario} datos={datos} onListo={() => setPestana('hoy')} />}
      </main>
      <nav className="nav-inferior">
        <button className={pestana === 'hoy' ? 'activo' : ''} onClick={() => setPestana('hoy')}>
          <span>🍽️</span>Hoy
        </button>
        <button className={pestana === 'progreso' ? 'activo' : ''} onClick={() => setPestana('progreso')}>
          <span>📈</span>Progreso
        </button>
        <button className={pestana === 'perfil' ? 'activo' : ''} onClick={() => setPestana('perfil')}>
          <span>🎯</span>Mi meta
        </button>
      </nav>
    </div>
  );
}
