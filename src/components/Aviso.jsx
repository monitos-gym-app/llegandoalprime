export default function Aviso({ compacto = false }) {
  return (
    <div className={`aviso ${compacto ? 'aviso-compacto' : ''}`}>
      <strong>ℹ️ Importante:</strong> llegandoalprime es una herramienta informativa. Los valores son
      aproximados y no reemplazan la orientación de un nutricionista o médico. Si tienes alguna condición
      de salud, estás embarazada o amamantando, consulta a un profesional antes de cambiar tu alimentación.
    </div>
  );
}
