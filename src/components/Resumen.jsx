export default function Resumen({ total, meta, macros }) {
  const pct = meta > 0 ? total.kcal / meta : 0;
  const r = 70;
  const circ = 2 * Math.PI * r;
  const avance = Math.min(pct, 1) * circ;
  const restante = Math.round(meta - total.kcal);
  const color = pct <= 1 ? 'var(--verde)' : 'var(--amarillo)';

  return (
    <section className="tarjeta resumen">
      <div className="anillo">
        <svg viewBox="0 0 180 180" width="170" height="170">
          <circle cx="90" cy="90" r={r} fill="none" stroke="#f0e6d8" strokeWidth="16" />
          {avance > 0 && <circle
            cx="90" cy="90" r={r} fill="none" stroke={color} strokeWidth="16" strokeLinecap="round"
            strokeDasharray={`${avance} ${circ}`} transform="rotate(-90 90 90)"
            style={{ transition: 'stroke-dasharray .5s ease' }}
          />}
        </svg>
        <div className="anillo-texto">
          <div className="kcal-grande">{Math.round(total.kcal)}</div>
          <div className="kcal-meta">de {meta} kcal</div>
        </div>
      </div>
      <p className="restante">
        {restante >= 0 ? <>Te quedan <b>{restante}</b> kcal</> : <>Pasaste la meta por <b>{-restante}</b> kcal</>}
      </p>
      <div className="macros">
        <Barra nombre="Proteínas" valor={total.p} meta={macros?.p} clase="m-p" />
        <Barra nombre="Carbohidratos" valor={total.c} meta={macros?.c} clase="m-c" />
        <Barra nombre="Grasas" valor={total.g} meta={macros?.g} clase="m-g" />
      </div>
    </section>
  );
}

function Barra({ nombre, valor, meta, clase }) {
  const pct = meta ? Math.min(100, (valor / meta) * 100) : 0;
  return (
    <div className="macro">
      <div className="macro-top">
        <span>{nombre}</span>
        <span>{Math.round(valor)}{meta ? ` / ${meta}` : ''} g</span>
      </div>
      <div className="barra"><div className={`barra-relleno ${clase}`} style={{ width: `${pct}%` }} /></div>
    </div>
  );
}
