# llegandoalprime 🐵 — Fases A, B, C y E

App para registrar comidas y calorías, pensada para Chile.
Incluye login con Google, perfil y meta calórica, un buscador con unos 170 alimentos chilenos, registro en g/ml/porciones y un resumen diario. Se puede instalar en el celular y funciona sin señal.

**Fase E agrega:** lector de código de barras con la cámara (busca en Open Food Facts; si no existe, lo creas y queda guardado con su código), pestaña Progreso con vista semanal y mensual (calorías por día vs. meta, promedios, días en la meta) y registro y gráfico de peso, con opción de actualizar tu meta cuando cambia tu peso.

**Fase C agrega:** el Monito, mascota animada con 6 estados (feliz, orgulloso, neutral, preocupado, durmiendo, celebrando) que comenta tu día según tu objetivo, tu progreso y la hora. Tócalo para que diga otra cosa.

**Fase B agrega:** recientes, favoritos, "Como ayer" (repetir una comida en 1 toque), alimentos propios, recetas, corrección de datos, 343 alimentos chilenos y la importación opcional de productos de supermercado desde Open Food Facts.

---

## 1. Instalar Node.js (una sola vez)

1. Abre el menú Inicio, escribe **cmd** y abre el **Símbolo del sistema**.
2. Escribe `node -v` y presiona Enter.
   - Si aparece algo como `v22.x.x` o un número mayor, ya lo tienes. Sigue al paso 2.
   - Si dice "no se reconoce…", entra a https://nodejs.org, descarga la versión **LTS**, instálala (siguiente, siguiente) y **cierra y vuelve a abrir** el Símbolo del sistema.
3. Instala la herramienta de Firebase:
   ```
   npm install -g firebase-tools
   ```

> Si usas PowerShell y te aparece "la ejecución de scripts está deshabilitada", usa el **Símbolo del sistema (cmd)** o ejecuta una vez:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

## 2. Crear el proyecto en Firebase (consola web)

1. Entra a https://console.firebase.google.com → **Crear un proyecto** → nombre: `llegandoalprime` (Google Analytics: desactivado).
   - Anota el **ID del proyecto** que aparece bajo el nombre (puede quedar como `llegandoalprime-1a2b3`).
2. **Authentication** → Comenzar → pestaña *Método de acceso* → **Google** → Habilitar → elige tu correo de soporte → Guardar.
3. **Firestore Database** → Crear base de datos → ubicación **southamerica-west1 (Santiago)** → **Modo de producción** → Crear.
   (La ubicación no se puede cambiar después.)
4. ⚙️ (arriba a la izquierda) **Configuración del proyecto** → abajo, en "Tus apps", haz clic en el ícono **`</>`** (Web) → apodo: `web` → *no* marques Hosting aquí → Registrar.
   Te mostrará un bloque `const firebaseConfig = { ... }`. **Copia lo que va entre las llaves.**

## 3. Configurar el código

1. Descomprime la carpeta `llegandoalprime` donde quieras (por ejemplo, en `Documentos`).
2. Abre `src/firebase-config.js` con el Bloc de notas o con VS Code y **reemplaza los `PEGA-AQUI`** por tus datos.
3. Abre `.firebaserc` y reemplaza `PEGA-AQUI-TU-ID-DE-PROYECTO` por tu **ID de proyecto**.

## 4. Probar en tu computador

En el Símbolo del sistema:
```
cd %USERPROFILE%\Documents\llegandoalprime
npm install
npm run dev
```
Abre http://localhost:5173 en el navegador. (Para salir: `Ctrl + C`.)

## 5. Publicar en internet

```
firebase login
npm run deploy
```
Al final aparecerá **Hosting URL: https://TU-ID.web.app**. Ese es el enlace para compartir 🎉
Cada vez que cambies algo, vuelve a ejecutar `npm run deploy`.

## 5b. (Opcional) Importar productos de supermercado chilenos
Descarga desde Open Food Facts los productos vendidos en Chile (con marca: Soprole, Colún, Lider, etc.):
```
npm run importar:off
```
Tarda unos 6 minutos (Open Food Facts limita las consultas; el script espera solo). Crea `public/off-chile.json`.
Luego publica con `npm run deploy`. Puedes repetirlo cada cierto tiempo para actualizar la lista.
Los datos son de la comunidad: si alguno está malo, en la app toca "¿Datos incorrectos? Corrígelos".

## 6. Instalar en el celular
- **Android (Chrome):** abre el enlace → menú ⋮ → *Instalar aplicación*.
- **iPhone (Safari):** abre el enlace → botón Compartir → *Agregar a inicio*.

## 7. Guardar el código en GitHub (opcional, recomendado)
1. Instala Git desde https://git-scm.com (siguiente, siguiente).
2. En GitHub crea un repositorio vacío llamado `llegandoalprime`.
3. En la carpeta del proyecto:
   ```
   git init
   git add .
   git commit -m "Fase A: MVP"
   git branch -M main
   git remote add origin https://github.com/TU-USUARIO/llegandoalprime.git
   git push -u origin main
   ```

---

## Costos 💸
Todo esto cabe en el plan gratuito **Spark**. Mientras no cambies a Blaze (pago), Firebase no puede cobrarte: si algún día se alcanzara un límite, la app se pausaría hasta el día siguiente, sin cobros.
La base de alimentos va dentro de la app (no en Firestore), así que buscar no consume nada.

## Estructura
```
src/
  App.jsx                  login
  firebase-config.js       ← tus datos de Firebase
  components/
    Principal.jsx          navegación
    Hoy.jsx                resumen + comidas del día
    Resumen.jsx            anillo de calorías y macros
    AgregarAlimento.jsx    buscador, recientes, favoritos, cantidad y unidades
    CrearAlimento.jsx      crear / corregir alimentos propios
    CrearReceta.jsx        recetas con ingredientes y porciones
    Escaner.jsx            lector de código de barras (cámara)
    Progreso.jsx           vistas semanal/mensual y peso
    Perfil.jsx             datos, objetivo y meta
    Monito.jsx             mascota en SVG con 6 estados animados
    Mascota.jsx            monito + globo de mensaje en la pantalla Hoy
    Aviso.jsx
  lib/
    calculos.js            Mifflin-St Jeor, piso seguro, macros
    alimentos.js           búsqueda tolerante a errores
    datos.js               lectura/escritura en Firestore (días, perfil, alimentos propios)
    fecha.js               fechas y comidas
    mascota.js             estado y mensajes del monito
    barras.js              busca códigos de barras (tus alimentos → base → Open Food Facts)
  data/alimentos-chile.js  base de alimentos chilenos (343)
scripts/importar-off.mjs   importa productos chilenos de Open Food Facts
firestore.rules            cada persona ve solo sus datos
```
