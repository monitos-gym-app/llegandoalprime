import { useMemo, useState } from 'react';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { guardarUsuario } from '../lib/datos';
import { ACTIVIDADES, MODOS, RITMOS, calcularMeta, perfilValido } from '../lib/calculos';
import Aviso from './Aviso.jsx';
import Monito from './Monito.jsx';

export default function Perfil({ usuario, datos, bienvenida = false, onListo }) {
  const p0 = datos.perfil || {};
  const o0 = datos.objetivo || {};
  const [sexo, setSexo] = useState(p0.sexo || '');
  const [edad, setEdad] = useState(p0.edad ?? '');
  const [peso, setPeso] = useState(p0.peso ?? '');
  const [estatura, setEstatura] = useState(p0.estatura ?? '');
  const [actividad, setActividad] = useState(p0.actividad || 'ligera');
  const [modo, setModo] = useState(o0.modo || 'mantener');
  const [ritmo, setRitmo] = useState(o0.ritmo || 250);
  const [acepto, setAcepto] = useState(!!datos.aceptoAviso);
  const [guardando, setGuardando] = useState(false);
  const [ok, setOk] = useState(false);

  const num = (v) => parseFloat(String(v).replace(',', '.'));
  const perfil = { sexo, edad: num(edad), peso: num(peso), estatura: num(estatura), actividad };
  const objetivo = { modo, ritmo: modo === 'mantener' ? 0 : ritmo };
  const calculo = useMemo(() => calcularMeta(perfil, objetivo), [sexo, edad, peso, estatura, actividad, modo, ritmo]);
  const valido = perfilValido(perfil) && acepto;

  const guardar = async () => {
    if (!valido || guardando) return;
    setGuardando(true);
    await guardarUsuario(usuario.uid, {
      nombre: usuario.displayName || '',
      perfil,
      objetivo,
      metaKcal: calculo.meta,
      macros: calculo.macros,
      aceptoAviso: true
    });
    setGuardando(false);
    setOk(true);
    setTimeout(() => setOk(false), 2000);
    onListo?.();
  };

  return (
    <div className="perfil">
      {bienvenida ? (
        <div className="bienvenida">
          <Monito size={130} estado="celebrando" />
          <h1>¡Bienvenid@ a llegandoalprime!</h1>
          <p>Cuéntame un poco de ti para calcular tu meta diaria. Lo puedes cambiar cuando quieras.</p>
        </div>
      ) : (
        <h1 className="titulo-pagina">🎯 Mi meta</h1>
      )}

      <section className="tarjeta">
        <label className="etiqueta">Sexo (para el cálculo)</label>
        <div className="segmentado">
          <button className={sexo === 'mujer' ? 'activo' : ''} onClick={() => setSexo('mujer')}>Mujer</button>
          <button className={sexo === 'hombre' ? 'activo' : ''} onClick={() => setSexo('hombre')}>Hombre</button>
        </div>

        <div className="fila-3">
          <Campo label="Edad" sufijo="años" valor={edad} set={setEdad} />
          <Campo label="Peso" sufijo="kg" valor={peso} set={setPeso} decimal />
          <Campo label="Estatura" sufijo="cm" valor={estatura} set={setEstatura} />
        </div>
        {edad !== '' && num(edad) < 18 && <p className="error">La app está pensada para mayores de 18 años.</p>}

        <label className="etiqueta">Nivel de actividad</label>
        <div className="opciones-lista">
          {ACTIVIDADES.map((a) => (
            <button key={a.id} className={`opcion ${actividad === a.id ? 'activo' : ''}`} onClick={() => setActividad(a.id)}>
              <b>{a.label}</b>
              <span>{a.desc}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="tarjeta">
        <label className="etiqueta">Objetivo</label>
        <div className="segmentado">
          {MODOS.map((m) => (
            <button key={m.id} className={modo === m.id ? 'activo' : ''} onClick={() => setModo(m.id)}>
              {m.label}
            </button>
          ))}
        </div>
        {modo !== 'mantener' && (
          <>
            <label className="etiqueta">Ritmo</label>
            <div className="segmentado">
              {RITMOS.map((r) => (
                <button key={r.valor} className={ritmo === r.valor ? 'activo' : ''} onClick={() => setRitmo(r.valor)}>
                  {r.label}<small>{modo === 'deficit' ? '−' : '+'}{r.valor} kcal</small>
                </button>
              ))}
            </div>
          </>
        )}

        {calculo ? (
          <div className="resultado-meta">
            <div className="meta-numero">{calculo.meta}<span> kcal/día</span></div>
            <div className="meta-detalle">
              Metabolismo basal ≈ {calculo.tmb} kcal · Gasto diario ≈ {calculo.gasto} kcal
            </div>
            <div className="meta-detalle">
              Macros sugeridos: P {calculo.macros.p} g · C {calculo.macros.c} g · G {calculo.macros.g} g
            </div>
            {calculo.ajustada && (
              <p className="nota-ajuste">
                Ajustamos tu meta a {calculo.meta} kcal para mantenerla en un rango seguro. Bajar más lento
                también es avanzar 💪
              </p>
            )}
          </div>
        ) : (
          <p className="suave">Completa tus datos para ver tu meta.</p>
        )}
      </section>

      <Aviso />
      {!datos.aceptoAviso && (
        <label className="check">
          <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
          Entiendo que es una herramienta informativa.
        </label>
      )}

      <button className="btn btn-primario btn-grande" disabled={!valido || guardando} onClick={guardar}>
        {ok ? '¡Guardado! ✓' : bienvenida ? 'Empezar' : 'Guardar meta'}
      </button>
      {!bienvenida && (
        <p className="nota centro">Cambiar tu meta no borra tu historial: cada día guarda la meta que tenía.</p>
      )}

      <button className="btn btn-secundario" onClick={() => signOut(auth)}>
        Cerrar sesión ({usuario.email})
      </button>
      <p className="creditos">
        Datos de productos de supermercado: Open Food Facts (licencia ODbL). Valores aproximados.
      </p>
    </div>
  );
}

function Campo({ label, sufijo, valor, set, decimal }) {
  return (
    <label className="campo">
      <span>{label}</span>
      <div className="campo-input">
        <input
          inputMode={decimal ? 'decimal' : 'numeric'}
          value={valor}
          onChange={(e) => set(e.target.value.replace(decimal ? /[^0-9.,]/g : /[^0-9]/g, ''))}
        />
        <small>{sufijo}</small>
      </div>
    </label>
  );
}
