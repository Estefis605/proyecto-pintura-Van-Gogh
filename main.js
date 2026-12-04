import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { PointerLockControls } from 'three/addons/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

window.__arranco = true; // avisa al index.html de que este archivo sí se ejecutó

// ------------------------------ AJUSTES ------------------------------
// Todo lo que probablemente quieras cambiar está aquí, con su explicación.

const ARCHIVO = './terreno_pintura.glb';

// --- Luz (si algo se ve muy claro u oscuro, cambia ESTOS números) ---
const EXPOSICION = 0.8;            // "diafragma" global. Baja (0.6) = más oscuro, sube (1.0) = más claro
const INTENSIDAD_SOL = 2.0;        // fuerza del sol
const INTENSIDAD_AMBIENTE = 0.6;   // luz suave que llena las sombras
const INTENSIDAD_ENTORNO = 0.35;   // cuánto "cielo" se refleja en los materiales

// --- Colores del cielo ---
const COLOR_CIELO_ARRIBA = 0x3f7fd0;
const COLOR_HORIZONTE = 0xcfe3f2;

// --- Aspecto de los materiales que en Blender eran "procedurales" (nodos) ---
// Esos materiales NO viajan en el .glb: llegan sin color. Aquí les damos uno aproximado.
// Cambia el color (formato 0xRRGGBB) del que no te guste. El nombre es el del material en Blender.
const ASPECTO_MATERIALES = {
  'Metal':        { color: 0x555b62, metalness: 0.85, roughness: 0.4 },
  'Metal.001':    { color: 0x555b62, metalness: 0.85, roughness: 0.4 },
  'Wood':         { color: 0x5c8a3c, roughness: 0.7 },   // lo usan las "cosas verdes del agua"
  'Wood.001':     { color: 0x6b4423, roughness: 0.8 },
  'Wood.003':     { color: 0x7a5230, roughness: 0.8 },
  'Wood.005':     { color: 0x5e3b1f, roughness: 0.8 },
  'Wall.001':     { color: 0xb8a88a, roughness: 0.9 },
  'Material.003': { color: 0x2c2c30, roughness: 0.6 },
  'lampara':      { color: 0xffe9b0, emissive: 0xffc874, emissiveIntensity: 1.2, roughness: 0.3 },
};

// --- Relieve (bump) de los materiales que en Blender usaban un nodo Bump ---
// Número = fuerza del relieve. Sube si se ve liso, baja si se ve "arrugado". 0 o borrar la línea = sin relieve.
const RELIEVE = {
  // ('MADERA' no lleva: en tu material el Bump tiene altura constante, o sea que no hay relieve)
  'HOJAS ARBOL': 0.6, 'MADERA CLARA': 1.2, 'MADERA NORMAL': 1.2,
  'MONTAÑA': 2.5, 'PASTO': 0.8, 'rocas': 2.5, 'Material.003': 1.5,
};
const REPETICION_RELIEVE = 6;       // cuántas veces se repite el patrón de relieve sobre la textura

// --- Piedra de las rocas y los estribos ---
// En Blender estos materiales NO leen la imagen con UV: usan el COLOR DE UN RUIDO como coordenada.
// Además el modificador Remesh borra las UV al exportar. Resultado: la imagen desaparecía en el .glb.
// Aquí se reconstruye. Elige el modo:
//   'ruido' = igual que Blender (aspecto veteado, la imagen "se mueve" con el ruido)
//   'caja'  = la imagen se proyecta nítida por los 3 ejes (más detalle visible, no es idéntico a Blender)
//   'uv'    = usa las UV que traiga el .glb (solo sirve si el .glb las conserva)
const MODO_PIEDRA = 'ruido';
const PIEDRA = {                   // valores de los nodos "Noise Texture" de tu proyecto
  'rocas':       { escala: 5.0, detalle: 2.0,  rugosidad: 0.3756, lacunaridad: 2.0, escalaCaja: 0.6 },
  'MONTAÑA.001': { escala: 7.5, detalle: 15.0, rugosidad: 0.0,    lacunaridad: 1.3, escalaCaja: 0.35 },
  // TRONCOS (y las partes de madera oscura): mismo nodo Noise Texture que las rocas (escala 5, detalle 2, rugosidad 0.3756).
  // En Blender el COLOR del ruido hace de coordenada para leer la imagen "madera_2_nogal_oscuro".
  'MADERA':      { escala: 5.0, detalle: 2.0,  rugosidad: 0.3756, lacunaridad: 2.0, escalaCaja: 0.6 },
};

// Otros materiales de madera que en Blender también calculan sus coordenadas con nodos (valores leídos de tu .blend).
// Por defecto APAGADO: esos materiales hoy se ven bien con las UV del .glb. Ponlo en true para compararlos con Blender.
const PROBAR_COORDENADAS_EXTRA = false;
const PIEDRA_EXTRA = {
  // tipo 0 = el COLOR del ruido (R,G) es la coordenada · 1 = el FACTOR del ruido (un solo número: lee la imagen en diagonal)
  //      2 = sin ruido: la coordenada es la posición "Generated" × el Mapping
  // origen 0 = coordenadas Generated (0..1 dentro de la caja del objeto) · 1 = coordenadas Object
  'Material.001':  { tipo: 0, origen: 1, mapEsc: [-1.03, 0.79, 1.88], escala: 2.0, detalle: 15.0, rugosidad: 0.458, lacunaridad: 2.0, distorsion: 0.7, escalaCaja: 0.6 },
  'MADERA NORMAL': { tipo: 1, origen: 0, mapEsc: [1.3, -0.3, 0.5],    escala: 1.3, detalle: 9.0,  rugosidad: 0.43,  lacunaridad: 2.0, distorsion: 2.0, escalaCaja: 0.6 },
  'MADERA CLARA':  { tipo: 2, origen: 0, mapEsc: [1.3, -1.5, 0.0],    escala: 1.0, detalle: 1.0,  rugosidad: 0.5,   lacunaridad: 2.0, distorsion: 0.0, escalaCaja: 0.6 },
};
if (PROBAR_COORDENADAS_EXTRA) Object.assign(PIEDRA, PIEDRA_EXTRA);

// --- Roca grande de la cascada (la losa "causal-agua.002") ---
// En tu .blend esa losa NO tiene material (ranura vacía), así que el .glb la trae gris/lisa. Aquí recibe el material "rocas".
// Como mide ~15 x 23 m (las demás rocas ~2 m), su textura se escala para que los detalles se vean del MISMO tamaño que en las otras rocas.
//   modo 'ruido' = veteado como las demás rocas (recomendado: se ve "igual")
//   modo 'caja'  = la imagen se proyecta nítida por los 3 ejes y se repite (más detalle, algo más "de baldosa")
const ROCA_CASCADA = {
  nombres: ['causal-agua.002', 'roca.005'],   // objetos del .glb (por nombre) que reciben el material de roca
  materiales: ['MONTAÑA'],                   // ...y TODO objeto que use estos materiales de Blender. "MONTAÑA" = la montaña/roca grande de la cascada
  modo: 'ruido',                             // 'ruido' | 'caja'
  tamanoRocaNormal: 2.2,                     // metros que mide una roca normal: el detalle de la losa se ajusta a este tamaño
  teselaCaja: 2.0,                           // (solo modo 'caja') metros que cubre una repetición de la imagen. Menor = detalle más pequeño
  relieve: true,                             // false = sin relieve (bump) en la losa
  // Deformación: la montaña de la cascada era una caja casi lisa. Se le hacen "bultos" irregulares (como una roca de verdad).
  // La base queda fija para no abrir huecos con el suelo.
  deformar: { activa: true, amplitud: 0.9, base: 3.0 },   // amplitud en metros (sube = más deforme) · base = metros de abajo que no se mueven
};

// --- Extras de ambiente (ponles activa/activos: false si no los quieres) ---
// bruma = neblina baja sobre el río (más fuerte en la tarde y la noche). rayos = rayos de luz entre los árboles (tarde).
// La fuerza de cada uno en día / tarde / noche está en MOMENTOS (campos "bruma" y "rayos").
const EXTRAS = {
  bruma: { activa: true, cantidad: 45, cascada: 14, alturaMin: 0.2, alturaMax: 1.5, tamano: [6, 11] },   // tamano = ancho en metros · cascada = manchas extra al pie de la montaña
  rayos: { activos: true, cantidad: 14, largo: 26, ancho: [1.4, 3.2], radio: 24 },          // radio = hasta dónde del centro aparecen
};

// --- Luces de Blender (solo aplica si exportas con "Punctual Lights" activado) ---
const USAR_LUCES_BLENDER = true;
const FUERZA_MAX_LUZ_PUNTUAL = 30;  // la luz puntual más fuerte de Blender se lleva a este valor; las demás en proporción
                                    // (Blender y Three.js miden la luz distinto, por eso se normaliza). Sube/baja si se ven muy fuertes/débiles.

// --- Hojas sobre las copas de los árboles (en Blender eran un sistema de partículas) ---
const HOJAS_POR_COPA = 0;           // 0 = apagado (tu .glb ya trae las hojas reales). Sube si quieres más follaje
const TAMANO_HOJA_COPA = 0.4;       // metros

// --- Animación: Blender corre a 24 cuadros por segundo; los "drivers" del agua dependen del número de cuadro ---
const FPS_BLENDER = 24;
const VELOCIDAD_ANIMACION = 0.3;      // 1 = tal cual Blender, 2 = el doble de rápido

// --- AGUA: réplica EXACTA de los nodos de tu material "AGUA animacion" (todos los valores leídos de tu .blend) ---
// Voronoi F1 menos Voronoi Smooth F1 (escala 12, suavidad 0.548) -> Color Ramp (0.0297 negro -> 0.0858 blanco) -> Invert -> Mix Shader:
//   Emission (0.4454, 0.535, 0.7071) fuerza 2.5   y   Transparent BSDF (0.1798, 0.341, 1.0).
// El ruido (escala 5, detalle 0.03) se suma a Y, y se mueve con frame/500, frame/550 y frame/450.
const AGUA = {
  emision: [0.4454, 0.535, 0.7071], fuerzaEmision: 2.5,
  tinte: [0.1798, 0.341, 1.0],
  suavidad: 0.548,
  rampaDesde: 0.0297, rampaHasta: 0.0858,   // ¡valores reales del Color Ramp de tu Blender!
  // Blender mezcla con un "Transparent BSDF" azul que tiñe lo que hay detrás; aquí se aproxima con este tinte (0 = nada, 1 = opaca).
  tinteOpacidad: 0.55,
  reflejoCielo: 0.5,     // reflejo del cielo, más fuerte al mirar el agua de lado (0 = nada)
};

// --- HOJAS QUE CAEN: réplica de tu sistema de partículas "CAEN HOJAS" (números leídos de tu proyecto) ---
const HOJAS = {
  activas: true,
  emisores: ['Plane.3547', 'Plane.3548', 'Plane.3549', 'Plane.3552', 'Plane.3553', 'Plane.3554',
             'Plane.3555', 'Plane.5431', 'Plane.5432', 'Plane.5433', 'Plane.8972', 'Plane.8973'],
  hoja: 'Plane.002',                     // el objeto-hoja de la colección "hoja NO TOCAR"
  cantidad: 899, frameInicio: 1, frameFin: 1204.3999,
  vida: 50,                              // cuadros que vive cada hoja
  segundosPorCuadro: 0.04,               // "Timestep" de Blender
  velocidadNormal: 1.2425,               // velocidad inicial hacia donde mira el emisor
  gravedad: 9.81,                        // gravedad de la escena (si en Blender la bajaste, cámbiala aquí)
  tamano: 0.22, tamanoAzar: 0.2397,
  escalaHoja: [1.0959, 0.5524, 0.5524],  // escala del objeto-hoja
  // --- Para que caigan con calma (todo esto es añadido, no viene de Blender) ---
  lentitud: 0.21,                        // velocidad del tiempo de las hojas: 1 = como en Blender (muy rápido), 0.25 = 4 veces más lento, 0.15 = muy suave
  balanceo: 0.4,                         // metros que se mecen de lado a lado mientras caen (0 = nada)
  viento: [0.25, 0, 0.1],                // m/s: el viento las empuja suavemente hacia este side
  giroLibre: 2.4,                        // vueltas sobre sí mismas, en radianes/seg (0 = no giran)
};

// --- Detalles de ambiente (opcionales: ponles false si no los quieres) ---
const AMBIENTE = {
  motas: true,                           // motas de polen / polvo que flotan cerca del suelo
  cantidad: 140,
  radio: 24,                             // hasta qué distancia del centro de la escena aparecen
  alturaMin: 0.4, alturaMax: 3.2,        // metros sobre el suelo
  tamano: 0.06,                          // tamaño de cada mota
  opacidad: 0.55,
  color: 0xfff1c2,
  velocidad: 0.35,                       // qué tan rápido flotan
};

// --- LUCIÉRNAGAS: puntos de luz que parpadean (se ven sobre todo de noche) ---
// Las primeras "companeras" siempre andan cerca de ti y llevan una luz real (PointLight) para alumbrar un poco el camino.
const LUCIERNAGAS = {
  activas: true,
  cantidad: 90,           // total (las "companeras" están incluidas)
  companeras: 9,          // acompañan al jugador y alumbran. Cada una lleva una luz real
  radio: 28,              // las demás se reparten hasta esta distancia del centro de la escena
  alturaMin: 0.4, alturaMax: 2.8,
  tamano: 0.42,           // tamaño del brillo (metros)
  color: 0xc8ff5e,        // verde-amarillo
  colorLuz: 0xd6ff7a,     // color de la luz que emiten las companeras
  luzFuerza: 14,          // fuerza de la luz de cada companera (sube si aún se ve oscuro)
  luzAlcance: 11,         // hasta dónde llega esa luz (metros)
  radioCompaneras: [1.6, 5.0],   // a qué distancia del jugador vuelan las companeras (mín, máx)
};

// --- NUBES (en los tres momentos). Su color y opacidad cambian con el momento: ver nubeColor / nubeOp en MOMENTOS ---
const NUBES = {
  activas: true,
  cantidad: 16,
  distancia: 380,         // a qué distancia del jugador están (el cielo mide 500)
  elevacion: [12, 52],    // grados sobre el horizonte (mín, máx)
  tamano: [150, 270],     // ancho de cada nube
  velocidad: 0.006,       // radianes/seg que giran alrededor (0 = quietas)
};

// --- Realidad virtual (gafas). Todo esto SOLO se aplica dentro de las gafas ---
const VR = {
  modoLigero: true,       // activa los ahorros de abajo. false = máxima calidad (puede ir a tirones)
  escalaRender: 0.85,     // 1 = resolución completa de las gafas; menos = más fluido (0.7–1.0)
  foveacion: 1,           // 0..1: baja la resolución en los bordes de la vista (casi no se nota)
  sombras: false,
  relieve: false,         // relieve procedural (bump): cuesta rendimiento
  hojasCayendo: 0.4,      // fracción de hojas que caen (1 = todas)
  hojasCopa: 0.5,         // fracción de hojas sobre las copas
  motas: 0.5,             // fracción de las motas de polen
  aguaCapas: 1,           // 1 = agua ligera, 2 = agua completa
  niebla: 0.7,            // <1 acerca la niebla (se dibuja menos lejos)
  maxLucesPuntuales: 4,   // las luces puntuales cuestan mucho en gafas
  teletransporte: true,   // apuntar con el mando y apretar el gatillo
  caminarSuave: true,     // joystick izquierdo = caminar suave (marea a algunas personas; se cambia desde el menú VR)
  giroSaltos: 30,         // grados por giro con el joystick derecho
  velocidad: 2.0,         // m/s al caminar suave
  detalleRuido: 4,        // capas del ruido de rocas/troncos dentro de las gafas (menos = más ligero; sin gafas se usan todas)
  aguaSimple: true,       // agua con patrón 2D (3 veces menos cálculo)
  luciernagas: 0.5,       // fracción de luciérnagas visibles (las que acompañan al jugador siempre se ven)
  luciernagasLuces: 2,    // cuántas luces reales de luciérnaga en gafas (cada luz cuesta rendimiento)
  nubes: 0.6,             // fracción de nubes que se dibujan (las nubes grandes cuestan fill-rate)
  bruma: 0.5,             // fracción de manchas de bruma sobre el río
  rayos: 0.5,             // fracción de rayos de luz
  alturaExtra: 0,         // metros: sube/baja tu altura si te ves muy bajo o muy alto
  tamano: 1.3,            // 1 = tu tamaño real; 1.3 = te sientes 30% más grande (el mundo se ve más pequeño)
};

// --- Objetos que se esconden (nombres del .glb, sin puntos). Temporal: arregla esto en Blender y vacía la lista ---
// "soporte.001/.002/.004" se estiraban a 25 m por una cizalla de Blender que glTF no soporta.
const OCULTAR = ['soporte001', 'soporte002', 'soporte004'];

// --- Cosas que NO frenan al caminar (nombres del .glb, sin puntos). Si en la consola (F12) sale "Te frena: NOMBRE", agrégalo aquí ---
// Se siguen viendo; solo dejan de contar como pared/piso al caminar y al apuntar el teletransporte.
const IGNORAR_AL_CAMINAR = [];

// --- Sombras ---
const SOMBRAS = true;
const SOMBRAS_EN_VR = false;        // en gafas VR conviene apagarlas para que vaya fluido

// --- Caminar (medidas en metros: tu escena está a escala real) ---
const ALTURA_OJOS = 2.4;           // altura de los ojos al caminar en PC (antes 1.7: se sentía pequeño)
const VELOCIDAD_CAMINAR = 3.2;      // metros por segundo
const VELOCIDAD_CORRER = 7.0;       // con Shift
const ESCALON_MAXIMO = 0.8;         // más alto que esto = pared (no puedes subirlo)
const CAIDA_MAXIMA = 2.0;           // más hondo que esto = precipicio (no te deja caer)
// Los estribos del puente están 1.1 m más altos que las tablas (2.12 vs 1.02): con ESCALON_MAXIMO = 0.8 no podías subir de nuevo y te atorabas.
// Dentro de la zona del puente (se calcula sola con las tablas) se permite un escalón mayor.
const ESCALON_PUENTE = 1.5;

// ---------------------------------------------------------------------


// ---------- Elementos del HTML ----------
const contenedor = document.getElementById('app');
const pantallaCarga = document.getElementById('carga');
const barra = document.getElementById('barra');
const textoCarga = document.getElementById('texto');

/** Pantalla de inicio: el aspecto y los textos están en index.html (#inicio). Aquí solo se conectan los botones.
 *  El clic en "Entrar" también activa el sonido (los navegadores lo exigen). */
let inicioMostrado = false;
function mostrarInicio() {
  if (inicioMostrado) return;
  inicioMostrado = true;
  barra.parentElement.style.display = 'none';
  textoCarga.style.display = 'none';
  pantallaCarga.classList.add('listo');
  const entrar = (conRecorrido) => {
    window.removeEventListener('keydown', teclaInicio, true);
    try { reanudarAudio(); } catch (e) { /* sin audio, la escena sigue */ }
    pantallaCarga.classList.add('oculta');
    if (conRecorrido) setTimeout(() => iniciarRecorrido(), 300);
  };
  const teclaInicio = (e) => { if (e.code === 'Enter') entrar(false); else if (e.code === 'KeyR') { e.stopImmediatePropagation(); entrar(true); } };
  window.addEventListener('keydown', teclaInicio, true);
  document.getElementById('btn-entrar').addEventListener('click', () => entrar(false));
  document.getElementById('btn-entrar-recorrido').addEventListener('click', () => entrar(true));
  document.getElementById('btn-entrar').focus();
  prepararBotonVR(() => entrar(false));
}

/** Botón grande "Entrar en VR" en la pantalla de inicio (el botoncito ENTER VR de abajo es difícil de pulsar con los controles).
 *  Si las gafas no pueden entrar en VR, explica por qué. */
async function prepararBotonVR(alEntrar) {
  const btn = document.getElementById('btn-vr'), aviso = document.getElementById('aviso-vr');
  if (!btn || !aviso) return;
  if (!navigator.xr) {
    aviso.textContent = window.isSecureContext
      ? 'Este navegador no ofrece realidad virtual (WebXR). En las Quest usa el navegador de Meta.'
      : 'Para usar las gafas, la página debe abrirse con https:// (por ejemplo GitHub Pages) o desde localhost. Esta dirección (http) no lo permite.';
    return;
  }
  let ok = false;
  try { ok = await navigator.xr.isSessionSupported('immersive-vr'); } catch (e) { ok = false; }
  if (!ok) { aviso.textContent = 'Este dispositivo no permite VR inmersivo en este navegador.'; return; }
  btn.style.display = '';
  aviso.textContent = 'Gafas detectadas. Pulsa «Entrar en VR». Menú dentro: botón X o Y (o agarre izquierdo).';
  btn.addEventListener('click', async () => {
    try {
      const sesion = await navigator.xr.requestSession('immersive-vr', { optionalFeatures: ['local-floor', 'bounded-floor', 'layers'] });
      await renderer.xr.setSession(sesion);
      alEntrar();
    } catch (e) { aviso.textContent = 'No se pudo iniciar VR: ' + (e && e.message ? e.message : e); }
  });
}
const ayuda = document.getElementById('ayuda');
const btnOrbita = document.getElementById('btn-orbita');
const btnCaminar = document.getElementById('btn-caminar');

if (location.protocol === 'file:') {
  textoCarga.innerHTML =
    'Abre la página con <b>Live Server</b> (clic derecho en index.html → "Open with Live Server").<br>' +
    'Con doble clic el navegador no deja cargar el modelo.';
  throw new Error('Abierto con file:// - usa Live Server');
}


// =====================================================================
//  1. ESCENA, CÁMARA, RENDERER
// =====================================================================
const escena = new THREE.Scene();
escena.background = new THREE.Color(COLOR_HORIZONTE);
escena.fog = new THREE.Fog(COLOR_HORIZONTE, 50, 200); // se ajusta al cargar

const camara = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1200);

// "Jugador": un grupo vacío que carga la cámara. Para mover al personaje movemos
// este grupo (así funciona igual con teclado y con gafas VR, donde la cámara
// la mueve la cabeza de la persona y no podemos tocarla directamente).
const jugador = new THREE.Group();
jugador.add(camara);
escena.add(jugador);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = SOMBRAS;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; // colores más naturales, sin "quemarse"
renderer.toneMappingExposure = EXPOSICION;
renderer.xr.enabled = true;                         // activa la realidad virtual
renderer.xr.setReferenceSpaceType('local-floor');   // el origen es el SUELO real de tu cuarto (si no, te "hundes": los ojos quedan a 0 m)
renderer.xr.setFramebufferScaleFactor(VR.escalaRender);
contenedor.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer)); // botón "ENTER VR"


// =====================================================================
//  2. CIELO (esfera gigante con degradado) + reflejos del cielo
// =====================================================================
function crearCielo() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      arriba: { value: new THREE.Color(COLOR_CIELO_ARRIBA) },
      horizonte: { value: new THREE.Color(COLOR_HORIZONTE) },
      abajo: { value: new THREE.Color(0x6f7f5a) },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform vec3 arriba; uniform vec3 horizonte; uniform vec3 abajo;
      varying vec3 vDir;
      void main() {
        float h = vDir.y;
        vec3 c = h > 0.0 ? mix(horizonte, arriba, pow(h, 0.55))
                         : mix(horizonte, abajo, clamp(-h * 3.0, 0.0, 1.0));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const esfera = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), mat);
  esfera.scale.setScalar(500);
  esfera.renderOrder = -1;
  return esfera;
}
const cielo = crearCielo();
escena.add(cielo);

// Con el mismo cielo creamos un "mapa de entorno": hace que el agua y los
// materiales brillantes reflejen el cielo en vez de verse planos.
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const escenaCielo = new THREE.Scene();
  escenaCielo.add(crearCielo());
  escena.environment = pmrem.fromScene(escenaCielo, 0.02, 0.1, 1000).texture;
  escena.environmentIntensity = INTENSIDAD_ENTORNO;
  pmrem.dispose();
}


// =====================================================================
//  3. LUCES
// =====================================================================
const luzAmbiente = new THREE.HemisphereLight(0xdcebff, 0x6f7f5a, INTENSIDAD_AMBIENTE);
escena.add(luzAmbiente);

const sol = new THREE.DirectionalLight(0xfff0d2, INTENSIDAD_SOL);
sol.castShadow = SOMBRAS;
sol.shadow.mapSize.set(2048, 2048);
sol.shadow.bias = -0.0004;
sol.shadow.normalBias = 0.05;
escena.add(sol);
escena.add(sol.target);


// =====================================================================
//  3b. DÍA / TARDE / NOCHE
// =====================================================================
// Cada momento es un "preset". Al cambiar de uno a otro todo se mezcla poco a poco (DURACION_TRANSICION).
// Puedes cambiar cualquier color o número. Colores: 0xRRGGBB. Ángulos: solEl = altura del sol/luna (0 = horizonte, 90 = arriba),
// solAz = hacia dónde (0 = +Z, 90 = +X, 180 = -Z, 270 = -X).
const MOMENTO_INICIAL = 'dia';       // 'dia' | 'tarde' | 'noche'
const DURACION_TRANSICION = 3;       // segundos que tarda el cambio
const DURACION_AUTO = 40;            // segundos en cada momento cuando el ciclo es automático (botón 🔄 o tecla T)

const TAU = Math.PI * 2;
const EJE_Y = new THREE.Vector3(0, 1, 0);
const C = (h) => new THREE.Color(h);
const MOMENTOS = {
  dia: {
    arriba: C(COLOR_CIELO_ARRIBA), horizonte: C(COLOR_HORIZONTE), abajo: C(0x6f7f5a), niebla: C(COLOR_HORIZONTE),
    solColor: C(0xfff0d2), solInt: INTENSIDAD_SOL, solEl: 51, solAz: 51,
    ambCielo: C(0xdcebff), ambSuelo: C(0x6f7f5a), ambInt: INTENSIDAD_AMBIENTE,
    expo: EXPOSICION, entorno: INTENSIDAD_ENTORNO,
    farolas: 1.0,                                    // 1 = como las tenías (el día queda igual que antes), 0 = apagadas, >1 = más brillantes
    estrellas: 0,
    astroColor: C(0xfff4d6), astroTam: 90, astroBrillo: 0.8, discoTam: 16,
    aguaLuz: C(0xffffff), aguaLineas: 1.0, aguaCielo: C(COLOR_HORIZONTE),
    luciernagas: 0, solOp: 1, lunaOp: 0, nubeColor: C(0xffffff), nubeOp: 0.9,
    bruma: 0.4, rayos: 0.0,
  },
  tarde: {                                           // hora dorada: sol bajo, naranja, sombras largas
    arriba: C(0x4a64a8), horizonte: C(0xffae72), abajo: C(0x5a4636), niebla: C(0xeeb084),
    solColor: C(0xffa95e), solInt: 1.7, solEl: 11, solAz: 250,
    ambCielo: C(0xffcfa0), ambSuelo: C(0x5a4636), ambInt: 0.5,
    expo: 0.85, entorno: 0.3,
    farolas: 1.5,
    estrellas: 0,
    astroColor: C(0xff9a4a), astroTam: 170, astroBrillo: 0.95, discoTam: 30,
    aguaLuz: C(0xffd2b0), aguaLineas: 1.0, aguaCielo: C(0xffae72),
    luciernagas: 0.3, solOp: 1, lunaOp: 0, nubeColor: C(0xffb690), nubeOp: 0.92,
    bruma: 0.7, rayos: 0.55,
  },
  noche: {                                           // luz de luna azulada, estrellas, farolas encendidas
    arriba: C(0x0b1a45), horizonte: C(0x2b3f6c), abajo: C(0x121b2a), niebla: C(0x1f2d50),
    solColor: C(0xa9c0ff), solInt: 1.0, solEl: 38, solAz: 205,
    ambCielo: C(0x4d6bb4), ambSuelo: C(0x1a2536), ambInt: 0.5,
    expo: 0.8, entorno: 0.15,
    farolas: 3.5,
    estrellas: 1,
    astroColor: C(0xdbe6ff), astroTam: 150, astroBrillo: 0.7, discoTam: 20,
    aguaLuz: C(0x3d5090), aguaLineas: 0.8, aguaCielo: C(0x2b3f6c),
    luciernagas: 1, solOp: 0, lunaOp: 1, nubeColor: C(0x6679a8), nubeOp: 0.6,
    bruma: 0.6, rayos: 0.0,
  },
};

const estado = {};   // los valores que se están usando AHORA (mezcla entre momentos)
for (const k in MOMENTOS.dia) estado[k] = MOMENTOS.dia[k].isColor ? MOMENTOS.dia[k].clone() : MOMENTOS.dia[k];

// Valores que lee el shader del agua (se actualizan con el momento)
const uAguaTiempo = {
  uLuzAgua: { value: new THREE.Color(1, 1, 1) },
  uBrilloLineas: { value: 1 },
  uCielo: { value: new THREE.Color(COLOR_HORIZONTE) },
  uReflejo: { value: AGUA.reflejoCielo },
};

const centroEscena = new THREE.Vector3();
let anchoEscena = 100;
const dirSol = new THREE.Vector3(0, 1, 0);
const emisivos = new Map();   // materiales que brillan (farolas, antorchas) -> su brillo base

// --- Estrellas, y sol/luna como discos con resplandor (siguen a la cámara, como el cielo) ---
function texturaRedonda(duro) {
  const l = document.createElement('canvas');
  l.width = l.height = 128;
  const x = l.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  if (duro) { g.addColorStop(0, '#fff'); g.addColorStop(0.82, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
  else { g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); }
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(l);
}
const estrellas = (() => {
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const y = 0.05 + Math.random() * 0.95, a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * 460, y * 460, Math.sin(a) * r * 460], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const p = new THREE.Points(g, new THREE.PointsMaterial({
    color: 0xffffff, size: 1.8, sizeAttenuation: false, transparent: true, opacity: 0,
    depthWrite: false, fog: false, toneMapped: false,
  }));
  p.frustumCulled = false;
  p.renderOrder = -0.5;
  p.visible = false;
  return p;
})();
const astroGrupo = new THREE.Group();
const astroGlow = new THREE.Sprite(new THREE.SpriteMaterial({
  map: texturaRedonda(false), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false,
}));
const astroDisco = new THREE.Sprite(new THREE.SpriteMaterial({
  map: texturaRedonda(true), transparent: true, depthWrite: false, fog: false, toneMapped: false,
}));
// Luna con textura (cráteres y "mares"). De día no se ve; de noche reemplaza al disco del sol.
function crearTexturaLuna() {
  const N = 256, l = document.createElement('canvas');
  l.width = l.height = N;
  const x = l.getContext('2d');
  const base = x.createRadialGradient(100, 96, 8, 128, 128, 126);
  base.addColorStop(0, '#fffdf2'); base.addColorStop(0.7, '#e9e8e2'); base.addColorStop(1, '#bfc4d2');
  x.fillStyle = base; x.fillRect(0, 0, N, N);
  // "mares" (manchas oscuras grandes y suaves)
  for (const [px, py, r, a] of [[92, 88, 34, .30], [138, 74, 26, .28], [150, 128, 40, .26], [100, 150, 30, .24], [70, 124, 20, .22], [170, 170, 22, .2]]) {
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, `rgba(105,115,140,${a})`); g.addColorStop(1, 'rgba(105,115,140,0)');
    x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // cráteres pequeños
  for (const [px, py, r] of [[60, 70, 9], [182, 96, 11], [118, 190, 10], [200, 150, 7], [76, 182, 8], [150, 50, 7], [120, 112, 6], [170, 205, 6], [48, 128, 6]]) {
    x.beginPath(); x.arc(px, py, r, 0, TAU);
    x.fillStyle = 'rgba(120,128,150,0.22)'; x.fill();
    x.lineWidth = 1.6; x.strokeStyle = 'rgba(255,255,255,0.35)'; x.stroke();
  }
  // un poco de sombra en un lado (se ve más redonda)
  const sh = x.createLinearGradient(0, 0, N, N * 0.3);
  sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(0.6, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(40,50,80,0.35)');
  x.fillStyle = sh; x.fillRect(0, 0, N, N);
  // recorte redondo con borde suave
  x.globalCompositeOperation = 'destination-in';
  const m = x.createRadialGradient(128, 128, 0, 128, 128, 126);
  m.addColorStop(0, '#fff'); m.addColorStop(0.94, '#fff'); m.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = m; x.fillRect(0, 0, N, N);
  const t = new THREE.CanvasTexture(l);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const lunaDisco = new THREE.Sprite(new THREE.SpriteMaterial({
  map: crearTexturaLuna(), transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false,
}));
lunaDisco.scale.setScalar(60);   // tamaño de la luna en el cielo (estilizada: más grande que la real)
astroGrupo.add(astroGlow, astroDisco, lunaDisco);

// Estrella fugaz: una raya brillante que cruza el cielo de vez en cuando (solo de noche)
const fugaz = (() => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 16;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.85, 'rgba(210,225,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,1)');
  x.fillStyle = g; x.fillRect(0, 5, 256, 6);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(70, 2.2), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide,
  }));
  mesh.visible = false; astroGrupo.add(mesh);
  return { mesh, vida: -1, proxima: 2 };
})();
let tFugaz = 0;
function actualizarFugaz(t) {
  const dt = Math.min(0.1, Math.max(0, t - tFugaz)); tFugaz = t;
  const f = fugaz;
  if (f.vida < 0) {
    f.proxima -= dt;
    if (f.proxima <= 0 && estado.estrellas > 0.6) {
      const az = Math.random() * Math.PI * 2, el = THREE.MathUtils.degToRad(25 + Math.random() * 40);
      f.mesh.position.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(410);
      astroGrupo.updateWorldMatrix(true, false); f.mesh.updateWorldMatrix(true, false); f.mesh.lookAt(astroGrupo.getWorldPosition(new THREE.Vector3())); f.mesh.rotateZ((Math.random() - 0.5) * 1.2 + (Math.random() < 0.5 ? 0 : Math.PI));
      f.mesh.visible = true; f.vida = 0;
    } else if (f.proxima <= 0) f.proxima = 2;
  } else {
    f.vida += dt / 1.1;
    f.mesh.translateX(dt * 180);
    f.mesh.material.opacity = Math.sin(Math.min(1, f.vida) * Math.PI) * 0.95;
    if (f.vida >= 1) { f.vida = -1; f.mesh.visible = false; f.proxima = 4 + Math.random() * 6; }
  }
}
escena.add(estrellas, astroGrupo);

// Nubes: sprites con una textura de "algodón" (varios tamaños), repartidos en un domo y girando muy despacio.
function crearTexturaNube() {
  const W = 256, H = 128, l = document.createElement('canvas');
  l.width = W; l.height = H;
  const x = l.getContext('2d');
  const puffs = 11 + Math.floor(Math.random() * 5);
  for (let i = 0; i < puffs; i++) {
    const u = (i + 0.5) / puffs;
    const px = W * (0.14 + 0.72 * u) + (Math.random() - 0.5) * 14;
    const hump = Math.sin(u * Math.PI);                                  // el centro es más alto
    const r = 20 + hump * 22 + Math.random() * 10;
    const py = H * 0.62 - hump * 16 + (Math.random() - 0.5) * 12;
    const g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(0.55, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2);
  }
  // base más gris y plana (se ve como nube y no como mancha)
  x.globalCompositeOperation = 'source-atop';
  const sh = x.createLinearGradient(0, H * 0.25, 0, H * 0.85);
  sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(110,120,150,0.6)');
  x.fillStyle = sh; x.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(l);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const nubesGrupo = new THREE.Group();
const nubesMats = [];
if (NUBES.activas) {
  for (let v = 0; v < 3; v++) {
    nubesMats.push(new THREE.SpriteMaterial({
      map: crearTexturaNube(), transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false,
    }));
  }
  for (let i = 0; i < NUBES.cantidad; i++) {
    const az = ((i + Math.random() * 0.8) / NUBES.cantidad) * TAU;
    const el = THREE.MathUtils.degToRad(THREE.MathUtils.lerp(NUBES.elevacion[0], NUBES.elevacion[1], Math.random()));
    const sp = new THREE.Sprite(nubesMats[i % nubesMats.length]);
    sp.position.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)).multiplyScalar(NUBES.distancia);
    const ancho = THREE.MathUtils.lerp(NUBES.tamano[0], NUBES.tamano[1], Math.random());
    sp.scale.set(ancho, ancho * 0.45, 1);
    sp.renderOrder = -0.4;
    nubesGrupo.add(sp);
  }
  escena.add(nubesGrupo);
}

// Luciérnagas (se crean al cargar el modelo; aquí solo las variables que lee aplicarEstado)
let luciernagas = null;
const datosLuciernagas = [];
const luzLuciernagas = [];
let nivelLuciernagas = 0;
const aguasMallas = [];            // mallas de agua (para ponerles bruma encima)
let brumaGrupo = null, rayosGrupo = null;
let nivelBruma = 0, nivelRayos = 0;
let brumaOn = true, rayosOn = true;   // interruptores desde el menú VR
const colorBruma = new THREE.Color(), colorRayos = new THREE.Color();

/** Pone en escena todos los valores de un estado (colores, luces, niebla, estrellas, agua...). */
function aplicarEstado(e) {
  const u = cielo.material.uniforms;
  u.arriba.value.copy(e.arriba); u.horizonte.value.copy(e.horizonte); u.abajo.value.copy(e.abajo);
  escena.background.copy(e.niebla);
  escena.fog.color.copy(e.niebla);

  luzAmbiente.color.copy(e.ambCielo); luzAmbiente.groundColor.copy(e.ambSuelo); luzAmbiente.intensity = e.ambInt;
  sol.color.copy(e.solColor); sol.intensity = e.solInt;
  const el = THREE.MathUtils.degToRad(e.solEl), az = THREE.MathUtils.degToRad(e.solAz);
  dirSol.set(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
  sol.position.copy(centroEscena).addScaledVector(dirSol, anchoEscena * 0.9);
  renderer.toneMappingExposure = e.expo;
  escena.environmentIntensity = e.entorno;

  // Farolas y antorchas: luces puntuales + material que brilla
  for (const l of lucesPuntuales) {
    if (l.userData.base === undefined) l.userData.base = l.intensity;
    l.intensity = l.userData.base * e.farolas;
  }
  for (const [m, base] of emisivos) m.emissiveIntensity = base * (0.5 + 0.5 * e.farolas);

  // Cielo: estrellas y astro (sol de día, luna de noche)
  estrellas.material.opacity = e.estrellas;
  estrellas.visible = e.estrellas > 0.01;
  astroGlow.position.copy(dirSol).multiplyScalar(420);
  astroDisco.position.copy(dirSol).multiplyScalar(419);
  astroGlow.material.color.copy(e.astroColor); astroGlow.material.opacity = e.astroBrillo; astroGlow.scale.setScalar(e.astroTam);
  astroDisco.material.color.copy(e.astroColor); astroDisco.material.opacity = Math.min(1, e.astroBrillo + 0.2) * e.solOp; astroDisco.scale.setScalar(e.discoTam);
  astroDisco.visible = e.solOp > 0.01;
  lunaDisco.position.copy(dirSol).multiplyScalar(418);
  lunaDisco.material.opacity = e.lunaOp; lunaDisco.visible = e.lunaOp > 0.01;

  // Nubes y luciérnagas
  for (const m of nubesMats) { m.color.copy(e.nubeColor); m.opacity = e.nubeOp; }
  nivelLuciernagas = e.luciernagas;

  // Bruma y rayos de luz (su opacidad final se calcula cada cuadro en actualizarExtras)
  nivelBruma = e.bruma; nivelRayos = e.rayos;
  colorBruma.copy(e.niebla).lerp(new THREE.Color(0xffffff), 0.6);   // más blanca = se nota también de día
  colorRayos.copy(e.solColor);
  if (brumaGrupo) brumaGrupo.visible = brumaOn && e.bruma > 0.01;
  if (rayosGrupo) {
    rayosGrupo.visible = rayosOn && e.rayos > 0.01;
    for (const r of rayosGrupo.children) r.quaternion.setFromUnitVectors(EJE_Y, dirSol);   // los rayos siguen la dirección del sol
  }

  // Agua
  uAguaTiempo.uLuzAgua.value.copy(e.aguaLuz);
  uAguaTiempo.uBrilloLineas.value = e.aguaLineas;
  uAguaTiempo.uCielo.value.copy(e.aguaCielo);

  // Las motas de polen casi no se ven de noche
  if (typeof motas !== 'undefined' && motas) motas.material.opacity = AMBIENTE.opacidad * (1 - 0.7 * e.estrellas);
}

// --- Control del momento: botones, teclas, ciclo automático ---
const ORDEN_MOMENTOS = ['dia', 'tarde', 'noche'];
let momentoActual = MOMENTO_INICIAL, momentoDesde = null, momentoHacia = MOMENTOS[MOMENTO_INICIAL], progresoMomento = 1;
let autoCiclo = false, tAuto = 0;
const botonesMomento = {
  dia: document.getElementById('btn-dia'), tarde: document.getElementById('btn-tarde'), noche: document.getElementById('btn-noche'),
};
const botonAuto = document.getElementById('btn-auto');

function marcarBotonesMomento() {
  for (const k in botonesMomento) if (botonesMomento[k]) botonesMomento[k].classList.toggle('activo', k === momentoActual);
  if (botonAuto) botonAuto.classList.toggle('activo', autoCiclo);
}
function irA(nombre, inmediato = false) {
  if (!MOMENTOS[nombre]) return;
  momentoActual = nombre;
  momentoHacia = MOMENTOS[nombre];
  momentoDesde = {};
  for (const k in estado) momentoDesde[k] = estado[k].isColor ? estado[k].clone() : estado[k];
  progresoMomento = inmediato ? 1 : 0;
  if (inmediato) {
    for (const k in estado) { if (estado[k].isColor) estado[k].copy(momentoHacia[k]); else estado[k] = momentoHacia[k]; }
    aplicarEstado(estado);
  }
  tAuto = 0;
  marcarBotonesMomento();
}
function siguienteMomento() { irA(ORDEN_MOMENTOS[(ORDEN_MOMENTOS.indexOf(momentoActual) + 1) % ORDEN_MOMENTOS.length]); }
function alternarAuto() { autoCiclo = !autoCiclo; tAuto = 0; marcarBotonesMomento(); }
for (const k in botonesMomento) if (botonesMomento[k]) botonesMomento[k].addEventListener('click', () => irA(k));
if (botonAuto) botonAuto.addEventListener('click', alternarAuto);

function actualizarMomento(dt) {
  if (progresoMomento < 1) {
    progresoMomento = Math.min(1, progresoMomento + dt / DURACION_TRANSICION);
    const k = progresoMomento * progresoMomento * (3 - 2 * progresoMomento);   // arranca y termina suave
    for (const key in estado) {
      if (estado[key].isColor) estado[key].copy(momentoDesde[key]).lerp(momentoHacia[key], k);
      else estado[key] = momentoDesde[key] + (momentoHacia[key] - momentoDesde[key]) * k;
    }
    aplicarEstado(estado);
  } else if (autoCiclo) {
    tAuto += dt;
    if (tAuto > DURACION_AUTO) siguienteMomento();
  }
}


// =====================================================================
//  4. AGUA
// =====================================================================
// En Blender el agua se animaba con nodos de material (Voronoi + ruido). Eso NO viaja dentro de un .glb.
// Aquí los rehacemos en un shader propio, con los mismos números de tu material.

// Textura de relieve: ruido en varias capas que se repite sin costuras (hace de "nodo Bump + Noise" de Blender).
function crearTexturaRelieve() {
  const N = 256;
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = N;
  const ctx = lienzo.getContext('2d');
  const img = ctx.createImageData(N, N);
  const capas = [[8, 1], [16, 0.5], [32, 0.25], [64, 0.12]].map(([f, a]) => {
    const g = new Float32Array(f * f);
    for (let i = 0; i < g.length; i++) g[i] = Math.random();
    return { f, a, g };
  });
  const total = capas.reduce((s, c) => s + c.a, 0);
  const suave = (t) => t * t * (3 - 2 * t);
  const muestra = (c, u, v) => {
    const x = u * c.f, y = v * c.f;
    const x0 = Math.floor(x), y0 = Math.floor(y);
    const fx = suave(x - x0), fy = suave(y - y0);
    const X0 = x0 % c.f, X1 = (x0 + 1) % c.f, Y0 = y0 % c.f, Y1 = (y0 + 1) % c.f;
    const a = c.g[Y0 * c.f + X0] * (1 - fx) + c.g[Y0 * c.f + X1] * fx;
    const b = c.g[Y1 * c.f + X0] * (1 - fx) + c.g[Y1 * c.f + X1] * fx;
    return a * (1 - fy) + b * fy;
  };
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      let h = 0;
      for (const c of capas) h += muestra(c, x / N, y / N) * c.a;
      const i = (y * N + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = (h / total) * 255;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(lienzo);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(REPETICION_RELIEVE, REPETICION_RELIEVE);
  return t;
}
const texturaRelieve = crearTexturaRelieve();

const uVoroZ = { value: 1 };      // 1 = Voronoi 3D completo, 0 = 2D (más ligero, para gafas)
const uAguaFrame = { value: 1 };  // número de cuadro de Blender (lo usa el shader del agua)

const VERT_AGUA = `
  uniform vec3 uBmin; uniform vec3 uBsz;
  varying vec3 vGen; varying vec3 vWorld;
  void main() {
    vec4 wp = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      wp = instanceMatrix * wp;
    #endif
    vWorld = (modelMatrix * wp).xyz;
    // Coordenadas "Generated" de Blender (0..1 dentro de la caja del objeto). Blender tiene Z arriba, glTF Y arriba.
    vGen = vec3((position.x - uBmin.x) / uBsz.x, (-position.z - uBmin.y) / uBsz.y, (position.y - uBmin.z) / uBsz.z);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const FRAG_AGUA = `
  uniform float uFrame; uniform float uSuavidad; uniform vec2 uRampa; uniform float uVoroZ;
  uniform vec3 uEmision; uniform vec3 uTinte; uniform float uTinteOp;
  uniform vec3 uLuzAgua; uniform float uBrilloLineas; uniform vec3 uCielo; uniform float uReflejo;
  varying vec3 vGen; varying vec3 vWorld;

  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  float grad(vec3 cell, vec3 f) { return dot(normalize(hash33(cell) * 2.0 - 1.0 + 1e-4), f); }

  // "Noise Texture" 3D (ruido de Perlin)
  float gnoise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = mix(mix(grad(i, f), grad(i + vec3(1,0,0), f - vec3(1,0,0)), u.x),
                  mix(grad(i + vec3(0,1,0), f - vec3(0,1,0)), grad(i + vec3(1,1,0), f - vec3(1,1,0)), u.x), u.y);
    float b = mix(mix(grad(i + vec3(0,0,1), f - vec3(0,0,1)), grad(i + vec3(1,0,1), f - vec3(1,0,1)), u.x),
                  mix(grad(i + vec3(0,1,1), f - vec3(0,1,1)), grad(i + vec3(1,1,1), f - vec3(1,1,1)), u.x), u.y);
    return mix(a, b, u.z);
  }

  // "Voronoi Texture" 3D: distancia F1 y F1 suavizado (Smooth F1), como en Blender
  void voronoi(vec3 coord, float sm, out float f1, out float sf1) {
    vec3 cell = floor(coord); vec3 loc = coord - cell;
    f1 = 8.0; float sd = 8.0;
    for (int k = -1; k <= 1; k++) for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      if (uVoroZ < 0.5 && k != 0) continue;   // en gafas: solo la capa del medio (2D)
      vec3 off = vec3(float(i), float(j), float(k));
      vec3 pt = off + hash33(cell + off);
      float d = distance(pt, loc);
      f1 = min(f1, d);
      float h = smoothstep(0.0, 1.0, 0.5 + 0.5 * (sd - d) / sm);
      float corr = sm * h * (1.0 - h);
      corr /= 1.0 + 3.0 * sm;
      sd = mix(sd, d, h) - corr;
    }
    sf1 = sd;
  }

  void main() {
    // Mapping.001 (escala 2) con la posición animada por los drivers: frame/500, frame/550, frame/450
    vec3 loc = vGen * 2.0 + vec3(uFrame / 500.0, uFrame / 550.0, uFrame / 450.0);
    float n = 0.5 + 0.5 * gnoise(loc * 5.0);                       // Noise Texture (escala 5)
    vec3 p = vec3(vGen.x, vGen.y + n, vGen.z) + vec3(0.0, 0.122, 0.0); // Y + ruido, luego Mapping (0, 0.122, 0)
    float f1, sf1;
    voronoi(p * 12.0, max(uSuavidad, 0.001), f1, sf1);              // los dos Voronoi (escala 12)
    float a = clamp((f1 - sf1 - uRampa.x) / max(uRampa.y - uRampa.x, 1e-4), 0.0, 1.0); // resta + Color Ramp
    // Mix Shader: Emission donde a es alto, Transparent BSDF azul donde es bajo
    vec3 V = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 3.0) * uReflejo;          // más reflejo al mirar de lado
    vec3 col = uEmision * uBrilloLineas * a + uTinte * uLuzAgua * uTinteOp * (1.0 - a);
    float alpha = a + (1.0 - a) * uTinteOp;
    col += uCielo * fres * 0.6;                                             // reflejo del cielo
    alpha = clamp(alpha + fres * 0.6, 0.0, 1.0);
    gl_FragColor = vec4(col / max(alpha, 1e-4), alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

/** Crea el material de agua para una malla (necesita la caja de la malla para las coordenadas "Generated"). */
function crearMaterialAgua(geometria) {
  geometria.computeBoundingBox();
  const b = geometria.boundingBox;
  const tam = (v) => Math.max(v, 1e-5);
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    uniforms: {
      uFrame: uAguaFrame,
      uBmin: { value: new THREE.Vector3(b.min.x, -b.max.z, b.min.y) },
      uBsz: { value: new THREE.Vector3(tam(b.max.x - b.min.x), tam(b.max.z - b.min.z), tam(b.max.y - b.min.y)) },
      uEmision: { value: new THREE.Vector3(...AGUA.emision).multiplyScalar(AGUA.fuerzaEmision) },
      uTinte: { value: new THREE.Vector3(...AGUA.tinte) },
      uTinteOp: { value: AGUA.tinteOpacidad },
      uSuavidad: { value: AGUA.suavidad },
      uRampa: { value: new THREE.Vector2(AGUA.rampaDesde, AGUA.rampaHasta) },
      ...uAguaTiempo,
      uVoroZ: uVoroZ,
    },
    vertexShader: VERT_AGUA,
    fragmentShader: FRAG_AGUA,
  });
  mat.name = 'AGUA (shader propio)';
  mat.userData.agua = true;
  return mat;
}


// =====================================================================
//  5. ARREGLOS DE MATERIALES Y RENDIMIENTO
// =====================================================================
// Los materiales horneados por preparar_para_web.py se llaman  NOMBRE__objeto : aquí recuperamos NOMBRE
const nombreBase = (mat) => mat.name.split('__')[0];

function arreglarMaterial(mat) {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) {
    if (mat[k]) mat[k].anisotropy = maxAniso; // texturas nítidas vistas de lado
  }

  // Hojas con transparencia: recorte limpio en vez de semitransparencia (que se ve mal con miles de hojas)
  if (mat.transparent && mat.map && !mat.userData.agua) {
    mat.transparent = false;
    mat.alphaTest = 0.5;
    mat.alphaToCoverage = true;
    mat.depthWrite = true;
  }

  // Relieve: el nodo Bump de Blender no viaja en el .glb, lo reemplazamos por un relieve procedural
  const relieve = RELIEVE[nombreBase(mat)];
  if (relieve && !mat.bumpMap && !mat.normalMap && !mat.userData.relieve) {
    mat.userData.relieve = true;
    mat.bumpMap = texturaRelieve;
    mat.bumpScale = relieve;
    matsRelieve.push(mat);
    mat.needsUpdate = true;
  }

  // Materiales procedurales de Blender que llegaron sin color: usamos la tabla de arriba
  const aspecto = ASPECTO_MATERIALES[nombreBase(mat)];
  if (aspecto && !mat.map && !mat.userData.aspecto) {
    mat.userData.aspecto = true;
    if (aspecto.color !== undefined) mat.color.set(aspecto.color);
    if (aspecto.roughness !== undefined) mat.roughness = aspecto.roughness;
    if (aspecto.metalness !== undefined) mat.metalness = aspecto.metalness;
    if (aspecto.emissive !== undefined) mat.emissive.set(aspecto.emissive);
    if (aspecto.emissiveIntensity !== undefined) mat.emissiveIntensity = aspecto.emissiveIntensity;
  }

  // Objetos que brillan: en Blender fuerza 124, en Three.js se vuelve blanco. Lo bajamos.
  if (mat.emissiveIntensity > 10) {
    mat.emissiveIntensity = 2.5;
    mat.userData.brilla = true;
  }
  return mat.userData.brilla === true;
}

/** Añade a la malla las coordenadas "Generated" de Blender (0..1 dentro de su caja) y, si no tiene UV, unas básicas. */
function anadirGenerado(geo) {
  if (geo.attributes.generado) return;
  geo.computeBoundingBox();
  const b = geo.boundingBox, p = geo.attributes.position;
  const t = (v) => Math.max(v, 1e-5);
  const sx = t(b.max.x - b.min.x), sy = t(b.max.z - b.min.z), sz = t(b.max.y - b.min.y); // Blender: x=X, y=-Z, z=Y
  const gen = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    gen[i * 3] = (p.getX(i) - b.min.x) / sx;
    gen[i * 3 + 1] = (-p.getZ(i) + b.max.z) / sy;
    gen[i * 3 + 2] = (p.getY(i) - b.min.y) / sz;
  }
  geo.setAttribute('generado', new THREE.BufferAttribute(gen, 3));
  if (!geo.attributes.uv) { // (el relieve procedural también necesita UV)
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { uv[i * 2] = gen[i * 3]; uv[i * 2 + 1] = gen[i * 3 + 2]; }
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  }
}

const uCapaDetalle = { value: 16 };   // máximo de capas del ruido (en gafas baja a VR.detalleRuido)

const FRAG_RUIDO = `
  uniform float uModoPiedra; uniform float uEscalaRuido; uniform float uDetalle; uniform float uRug; uniform float uLac; uniform float uEscalaCaja;
  uniform float uDist; uniform float uTipo; uniform float uOrigen; uniform vec3 uMapEsc; uniform float uCapaDetalle;
  varying vec3 vGenerado; varying vec3 vPosObj; varying vec3 vNormObj; varying vec3 vObjB;
  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
  float grad(vec3 cell, vec3 f) { return dot(normalize(hash33(cell) * 2.0 - 1.0 + 1e-4), f); }
  float gnoise(vec3 x) {
    vec3 i = floor(x); vec3 f = fract(x);
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float a = mix(mix(grad(i, f), grad(i + vec3(1,0,0), f - vec3(1,0,0)), u.x),
                  mix(grad(i + vec3(0,1,0), f - vec3(0,1,0)), grad(i + vec3(1,1,0), f - vec3(1,1,0)), u.x), u.y);
    float b = mix(mix(grad(i + vec3(0,0,1), f - vec3(0,0,1)), grad(i + vec3(1,0,1), f - vec3(1,0,1)), u.x),
                  mix(grad(i + vec3(0,1,1), f - vec3(0,1,1)), grad(i + vec3(1,1,1), f - vec3(1,1,1)), u.x), u.y);
    return mix(a, b, u.z);
  }
  // "Noise Texture" en modo FBM (varias capas), normalizado a 0..1
  float fbmN(vec3 p) {
    float sum = 0.0, amp = 1.0, mx = 0.0, fr = 1.0;
    if (uDist > 0.0) p += uDist * vec3(gnoise(p + vec3(7.3, 1.1, 3.7)), gnoise(p + vec3(11.7, 5.3, 2.1)), gnoise(p + vec3(3.1, 9.9, 6.3))); // "Distortion" de Blender
    float oct = min(floor(uDetalle), uCapaDetalle);   // en gafas se limitan las capas
    for (int i = 0; i < 16; i++) {
      if (float(i) > oct) break;
      sum += amp * gnoise(p * fr);
      mx += amp; amp *= uRug; fr *= uLac;
    }
    return clamp(0.5 + 0.5 * (sum / max(mx, 1e-4)) * 1.4, 0.0, 1.0);
  }`;

const MAPA_PIEDRA = `
  #ifdef USE_MAP
    vec4 sampledDiffuseColor;
    if (uModoPiedra < 0.5) {
      // Como Blender: el ruido (o el Mapping) calcula la coordenada con la que se lee la imagen
      vec3 baseCoord = (uOrigen < 0.5 ? vGenerado : vObjB) * uMapEsc;     // Mapping (escala)
      vec2 uvr;
      if (uTipo < 0.5)      { vec3 pg = baseCoord * uEscalaRuido; uvr = vec2(fbmN(pg), fbmN(pg + vec3(17.31, 5.57, 23.13))); } // COLOR del ruido: R y G
      else if (uTipo < 1.5) { float fN = fbmN(baseCoord * uEscalaRuido); uvr = vec2(fN, fN); }                                  // FACTOR del ruido
      else                  { uvr = baseCoord.xy; }                                                                           // solo el Mapping
      sampledDiffuseColor = texture2D(map, vec2(uvr.x, 1.0 - uvr.y));   // Blender tiene V hacia arriba, glTF hacia abajo
    } else if (uModoPiedra < 1.5) {
      // Proyección en caja: la imagen se lee por los 3 ejes y se mezcla según hacia dónde mira la superficie
      vec3 w = pow(abs(vNormObj), vec3(4.0)); w /= (w.x + w.y + w.z + 1e-5);
      vec3 pp = vPosObj * uEscalaCaja;
      sampledDiffuseColor = texture2D(map, pp.zy) * w.x + texture2D(map, pp.xz) * w.y + texture2D(map, pp.xy) * w.z;
    } else {
      sampledDiffuseColor = texture2D(map, vMapUv);
    }
    diffuseColor *= sampledDiffuseColor;
  #endif`;

/** Hace que un material de piedra (rocas, estribos) lea su imagen sin depender de las UV del .glb. */
function configurarPiedra(mat) {
  const cfg = mat.userData.piedraCfg ?? PIEDRA[nombreBase(mat)];   // piedraCfg: ajuste propio (la losa de la cascada)
  if (!cfg || mat.userData.piedra || !mat.map) return;
  mat.userData.piedra = true;
  const tipo = cfg.tipo ?? 0;
  const modoGlobal = mat.userData.forzarCaja ? 1 : (MODO_PIEDRA === 'ruido' ? 0 : MODO_PIEDRA === 'caja' ? 1 : 2);   // forzarCaja: la roca grande de la cascada
  mat.map.wrapS = mat.map.wrapT = THREE.RepeatWrapping;   // las coordenadas pueden salirse de 0..1
  const uni = {
    uModoPiedra: { value: tipo === 0 ? modoGlobal : 0 },   // 'caja' y 'uv' solo para el ruido de color (rocas, troncos)
    uEscalaRuido: { value: cfg.escala }, uDetalle: { value: cfg.detalle },
    uRug: { value: cfg.rugosidad }, uLac: { value: cfg.lacunaridad }, uEscalaCaja: { value: mat.userData.escalaCaja ?? cfg.escalaCaja },
    uDist: { value: cfg.distorsion ?? 0 }, uTipo: { value: tipo }, uOrigen: { value: cfg.origen ?? 0 },
    uMapEsc: { value: new THREE.Vector3(...(cfg.mapEsc ?? [1, 1, 1])) },
    uCapaDetalle: uCapaDetalle,
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uni);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 generado;\nvarying vec3 vGenerado; varying vec3 vPosObj; varying vec3 vNormObj; varying vec3 vObjB;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGenerado = generado; vPosObj = position; vNormObj = normal; vObjB = vec3(position.x, -position.z, position.y);');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + FRAG_RUIDO)
      .replace('#include <map_fragment>', MAPA_PIEDRA);
  };
  mat.customProgramCacheKey = () => 'piedra_' + nombreBase(mat) + (mat.userData.piedraCfg ? '_losa' : '');
  mat.needsUpdate = true;
}

/** Ruido de valor 3D suave (0..1). Depende SOLO de la posición: vértices en el mismo punto se mueven igual y no se abren grietas. */
function ruido3(x, y, z) {
  const h = (a, b, c) => { const n = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return n - Math.floor(n); };
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  const sm = (t) => t * t * (3 - 2 * t);
  const fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(l(h(xi, yi, zi), h(xi + 1, yi, zi), fx), l(h(xi, yi + 1, zi), h(xi + 1, yi + 1, zi), fx), fy),
    l(l(h(xi, yi, zi + 1), h(xi + 1, yi, zi + 1), fx), l(h(xi, yi + 1, zi + 1), h(xi + 1, yi + 1, zi + 1), fx), fy), fz);
}

/** Hace la roca "medio deforme": desplaza los vértices con ruido en 3 tamaños (bultos grandes, medianos y pequeños). Medido en METROS. */
function deformarRoca(geo, esc, cfg) {
  const p = geo.attributes.position;
  let minY = Infinity;
  for (let i = 0; i < p.count; i++) minY = Math.min(minY, p.getY(i) * esc.y);
  const octavas = [[1 / 9, 1.0], [1 / 4, 0.45], [1 / 1.8, 0.15]];      // [frecuencia, fuerza]
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const wx = x * esc.x, wy = y * esc.y, wz = z * esc.z;
    let dx = 0, dy = 0, dz = 0;
    for (const [f, a] of octavas) {
      dx += (ruido3(wx * f + 11.3, wy * f + 3.7, wz * f + 5.1) - 0.5) * 2 * a;
      dy += (ruido3(wx * f + 41.9, wy * f + 17.2, wz * f + 29.4) - 0.5) * 2 * a * 0.6;   // menos hacia arriba/abajo: la montaña no pierde altura
      dz += (ruido3(wx * f + 73.1, wy * f + 61.8, wz * f + 9.9) - 0.5) * 2 * a;
    }
    const t = Math.min(1, Math.max(0, (wy - minY) / Math.max(cfg.base, 1e-3)));
    const k = cfg.amplitud * t * t * (3 - 2 * t);                          // la base no se mueve
    p.setXYZ(i, x + (dx * k) / esc.x, y + (dy * k) / esc.y, z + (dz * k) / esc.z);
  }
  p.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
}

/** UV "planares" por eje dominante (en metros / tesela): sirven para el relieve (bump) de mallas sin UV, como la losa de la cascada. */
function uvPlanares(geo, escalaObjeto, tesela) {
  if (!geo.attributes.normal) geo.computeVertexNormals();
  const p = geo.attributes.position, n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  const k = escalaObjeto / tesela;     // unidades locales -> repeticiones de la imagen
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = p.getX(i); v = p.getZ(i); }        // suelo / techo (lo que más se ve)
    else if (ax >= az)        { u = p.getZ(i); v = p.getY(i); }
    else                      { u = p.getX(i); v = p.getY(i); }
    uv[i * 2] = u * k; uv[i * 2 + 1] = v * k;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
}

/** Copia del material "rocas" para la losa gigante de la cascada, con la textura a la escala de una roca normal. */
function materialLosa(matRocas, obj, tamMundo, deformar = false) {
  const m = matRocas.clone();
  m.name = 'rocas__losa';                 // nombreBase() = 'rocas': hereda color, rugosidad, relieve, etc. de las demás rocas
  m.userData = {};
  const cfgBase = PIEDRA['rocas'];
  const esc = obj.getWorldScale(new THREE.Vector3());
  obj.geometry = obj.geometry.clone();    // por si el .glb comparte la malla con el agua
  obj.geometry.deleteAttribute('generado');
  if (deformar && ROCA_CASCADA.deformar.activa) deformarRoca(obj.geometry, esc, ROCA_CASCADA.deformar);
  uvPlanares(obj.geometry, esc.x, ROCA_CASCADA.tamanoRocaNormal);
  // Tamaño de la losa en los ejes de Blender (X, Y=-Z, Z=Y): el ruido se repite tantas veces más como más grande sea que una roca normal
  const r = ROCA_CASCADA.tamanoRocaNormal;
  m.userData.piedraCfg = { ...cfgBase, mapEsc: [tamMundo.x / r, tamMundo.z / r, tamMundo.y / r] };
  if (ROCA_CASCADA.modo === 'caja') {
    m.userData.forzarCaja = true;
    m.userData.escalaCaja = esc.x / ROCA_CASCADA.teselaCaja;
  }
  if (!ROCA_CASCADA.relieve) m.userData.relieve = true;   // "ya tiene relieve": arreglarMaterial() no le pone
  return m;
}

/** Pone a una malla el material de roca: el normal si es pequeña, o la copia escalada si es enorme (montaña, losa). Devuelve un texto para el log. */
function ponerRoca(o, matRocas, deformar = true) {
  o.updateWorldMatrix(true, false);
  const tam = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  const grande = Math.max(tam.x, tam.y, tam.z) >= ROCA_CASCADA.tamanoRocaNormal * 3;
  o.material = grande ? materialLosa(matRocas, o, tam, deformar) : matRocas;
  return `${o.name} (${grande ? `grande ${tam.x.toFixed(1)} x ${tam.z.toFixed(1)} x ${tam.y.toFixed(1)} m, modo ${ROCA_CASCADA.modo}` : 'tamaño normal'})`;
}

// ----- Selector de rocas: K activa/desactiva; con él activo, clic sobre un objeto = ponerle el material de roca -----
let aplicarRocaA = null;                    // se define cuando carga el modelo
const cajaCascada = new THREE.Box3();       // caja de la montaña de la cascada (destino del menú VR)
let modoSelector = false;
const rayoSelector = new THREE.Raycaster();
window.addEventListener('keydown', (e) => {
  if (e.code !== 'KeyK' || !aplicarRocaA) return;
  modoSelector = !modoSelector;
  ayuda.textContent = modoSelector ? 'SELECTOR: haz clic sobre la roca que quieras texturizar (K para salir)' : TEXTO_AYUDA[modo];
});
renderer.domElement.addEventListener('click', (e) => {
  if (!modoSelector || !aplicarRocaA || modo === 'vr') return;
  const r = renderer.domElement.getBoundingClientRect();
  rayoSelector.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), camara);
  const impacto = rayoSelector.intersectObjects(caminables, false)[0];
  if (!impacto) { ayuda.textContent = 'No le diste a ningún objeto. Prueba de nuevo (K para salir)'; return; }
  const o = impacto.object;
  if (o.isInstancedMesh) { ayuda.textContent = `"${o.name || 'objeto'}" es una copia agrupada: no se puede cambiar así`; return; }
  const texto = aplicarRocaA(o);
  console.log(`SELECTOR → material de roca puesto a: ${texto}. Para dejarlo fijo, añade '${o.name}' a ROCA_CASCADA.nombres.`);
  ayuda.textContent = `Listo: ${o.name} ahora tiene textura de roca (nombre en la consola F12)`;
});

/** Escribe en la consola (F12) qué trae cada material del .glb: sirve para ver qué se perdió al exportar. */
function informeMateriales(modelo) {
  const vistos = new Map();
  modelo.traverse((o) => { if (o.isMesh && !vistos.has(o.material.uuid)) vistos.set(o.material.uuid, o.material); });
  const filas = [...vistos.values()].map((m) => ({
    material: m.name,
    color: m.color ? '#' + m.color.getHexString() : '(shader propio)',
    textura: m.map ? `${m.map.image?.width}x${m.map.image?.height}` : '—',
  }));
  console.log(`Materiales en el .glb: ${filas.length}`);
  console.table(filas);
}

/** Agrupa copias de la misma forma en un solo "pedido de dibujo" (explicado en la versión 1). */
function agruparEnInstancias(modelo, animados = new Set()) {
  modelo.updateMatrixWorld(true);
  const grupos = new Map();
  modelo.traverse((obj) => {
    if (!obj.isMesh) return;
    // Lo que tiene animación NO se agrupa (al agrupar, el objeto deja de poder moverse solo)
    for (let a = obj; a && a !== modelo.parent; a = a.parent) if (animados.has(a.name)) return;
    const clave = obj.geometry.uuid + '|' + obj.material.uuid;
    if (!grupos.has(clave)) grupos.set(clave, []);
    grupos.get(clave).push(obj);
  });
  let antes = 0, despues = 0;
  for (const lista of grupos.values()) {
    antes += lista.length;
    despues += 1;
    if (lista.length < 2) continue;
    const base = lista[0];
    const inst = new THREE.InstancedMesh(base.geometry, base.material, lista.length);
    lista.forEach((obj, i) => inst.setMatrixAt(i, obj.matrixWorld));
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = base.castShadow;
    inst.receiveShadow = base.receiveShadow;
    inst.frustumCulled = false;
    escena.add(inst);
    lista.forEach((obj) => obj.removeFromParent());
  }
  console.log(`Instancias: ${antes} objetos -> ${despues} pedidos de dibujo`);
}

function ajustarAlEscenario(caja) {
  const centro = caja.getCenter(new THREE.Vector3());
  const tam = caja.getSize(new THREE.Vector3());
  const ancho = Math.max(tam.x, tam.z);
  centroEscena.copy(centro);
  anchoEscena = ancho;
  if (direccionSolBlender) {   // el Sol de Blender manda en el momento 'dia'
    const d = direccionSolBlender.clone().negate();
    MOMENTOS.dia.solEl = THREE.MathUtils.radToDeg(Math.asin(d.y));
    MOMENTOS.dia.solAz = THREE.MathUtils.radToDeg(Math.atan2(d.x, d.z));
  }

  camara.position.set(centro.x + ancho * 0.55, centro.y + ancho * 0.45, centro.z + ancho * 0.75);
  controles.target.copy(centro);
  controles.minDistance = 3;
  controles.maxDistance = ancho * 2;
  controles.update();

  // Si el .glb trae el Sol de Blender, la luz viene de su dirección; si no, usamos una por defecto
  const haciaElSol = direccionSolBlender
    ? direccionSolBlender.clone().multiplyScalar(-ancho * 0.9)
    : new THREE.Vector3(ancho * 0.5, ancho * 0.8, ancho * 0.4);
  sol.position.copy(centro).add(haciaElSol);
  sol.target.position.copy(centro);
  const r = ancho * 0.7;
  Object.assign(sol.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: ancho * 3 });
  sol.shadow.camera.updateProjectionMatrix();

  escena.fog.near = ancho * 1.3;
  escena.fog.far = ancho * 3.5;
  nieblaBase = { near: escena.fog.near, far: escena.fog.far };
}

function ponerSombras(activas) {
  renderer.shadowMap.enabled = activas;
  sol.castShadow = activas;
  escena.traverse((o) => { if (o.material) o.material.needsUpdate = true; }); // recompila materiales
}


// =====================================================================
//  6. MODOS: VISTA LIBRE / CAMINAR / VR
// =====================================================================
const controles = new OrbitControls(camara, renderer.domElement);   // vista libre
controles.enableDamping = true;
controles.dampingFactor = 0.06;
controles.maxPolarAngle = Math.PI * 0.495;

const mirar = new PointerLockControls(camara, renderer.domElement); // mirar con el ratón al caminar

let modo = 'orbita'; // 'orbita' | 'caminar' | 'vr'
const guardado = { pos: new THREE.Vector3(), quat: new THREE.Quaternion(), target: new THREE.Vector3() };
let limites = new THREE.Box3();

const TEXTO_AYUDA = {
  orbita: 'Arrastra para girar · Rueda para acercar · Clic derecho para mover · 1 ☀️ 2 🌇 3 🌙 · T ciclo',
  caminar: 'Clic para mirar · W A S D caminar · Shift correr · Esc suelta el ratón · 1 ☀️ 2 🌇 3 🌙 · T ciclo',
  vr: '',
};

// ----- Suelo: lanzamos un "rayo" hacia abajo para saber a qué altura está el piso -----
const caminables = [];                       // cosas sobre las que se puede pisar
const rayoSuelo = new THREE.Raycaster();
const ABAJO = new THREE.Vector3(0, -1, 0);
const origenRayo = new THREE.Vector3();
let ySuelo = 0;                              // altura a la que debe estar el jugador

function construirCaminables() {
  caminables.length = 0;
  escena.traverse((o) => {
    if (!o.isMesh || o === cielo) return;
    const m = o.material;
    if (m.userData.agua || m.alphaTest > 0) return;      // no se pisa el agua ni las hojas
    if (IGNORAR_AL_CAMINAR.length) {
      const nn = (n) => n.replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '');
      if (IGNORAR_AL_CAMINAR.includes(nn(o.name)) || (o.parent && IGNORAR_AL_CAMINAR.includes(nn(o.parent.name)))) return;
    }
    if (o.isInstancedMesh && o.count > 60) return;       // ni el pasto (miles de copias, muy pesado)
    caminables.push(o);
  });
}

/** Altura del piso en (x,z), mirando desde "yDesde" hacia abajo. null si no hay piso. */
function alturaSuelo(x, z, yDesde, alcance = 12, lista = caminables, salida = null) {
  origenRayo.set(x, yDesde, z);
  rayoSuelo.set(origenRayo, ABAJO);
  rayoSuelo.far = alcance;
  const impactos = rayoSuelo.intersectObjects(lista, false);
  if (salida) salida.obj = impactos.length ? impactos[0].object : null;
  return impactos.length ? impactos[0].point.y : null;
}

/** Piso al caminar. Las tablas del puente tienen rendijas de ~10 cm: si justo ahí hay un "hueco", se mira alrededor y se toma el punto más alto. */
const _info = { obj: null };
function sueloTolerante(x, z, yDesde, referencia) {
  let mejor = alturaSuelo(x, z, yDesde, 12, caminables, _info);
  sueloTolerante.obj = _info.obj;
  if (mejor !== null && referencia - mejor < 0.35) return mejor;     // piso normal
  for (const [ox, oz] of [[0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) {
    const yy = alturaSuelo(x + ox, z + oz, yDesde, 12, caminables, _info);
    if (yy !== null && (mejor === null || yy > mejor)) { mejor = yy; sueloTolerante.obj = _info.obj; }
  }
  return mejor;
}

/** Intenta mover al jugador (dx, dz) metros. Si hay pared o precipicio, no se mueve. */
let zonaPuente = null;   // caja (en X y Z) alrededor del puente, se calcula al cargar
let modeloEscena = null;   // todo el modelo (para comprobar si algo tapa la vista)
let cajaCasa = null, cajaBancas = null;   // la casita y la zona de descanso (para el recorrido), se calculan al cargar
const dentroZona = (x, z) => !!zonaPuente && x >= zonaPuente.min.x && x <= zonaPuente.max.x && z >= zonaPuente.min.z && z <= zonaPuente.max.z;
let ultimoBloqueo = '';
let distanciaPasos = 0;
function probarPaso(dx, dz, avisar) {
  const nx = jugador.position.x + dx;
  const nz = jugador.position.z + dz;
  const y = sueloTolerante(nx, nz, jugador.position.y + 1.5, jugador.position.y);
  const obj = sueloTolerante.obj;
  if (y === null) { if (avisar) avisarBloqueo('no hay piso aquí (borde del mundo o hueco)'); return false; }
  const escalon = (dentroZona(nx, nz) || dentroZona(jugador.position.x, jugador.position.z)) ? ESCALON_PUENTE : ESCALON_MAXIMO;
  if (y - jugador.position.y > escalon) { if (avisar) avisarBloqueo(`${obj ? obj.name || '(sin nombre)' : '?'} es muy alto (+${(y - jugador.position.y).toFixed(1)} m)`); return false; }   // pared / roca muy alta
  if (jugador.position.y - y > CAIDA_MAXIMA) { if (avisar) avisarBloqueo(`precipicio de ${(jugador.position.y - y).toFixed(1)} m`); return false; }                     // precipicio
  jugador.position.x = nx;
  jugador.position.z = nz;
  ySuelo = y;
  distanciaPasos += Math.hypot(dx, dz);                    // un paso cada ~0.8 m caminados
  if (distanciaPasos > 0.8) { distanciaPasos = 0; sonarPaso(tipoSuperficie(obj, dentroZona(nx, nz))); }
  return true;
}
function avisarBloqueo(texto) {
  if (texto === ultimoBloqueo) return;
  ultimoBloqueo = texto;
  console.warn('Te frena: ' + texto + '. Si no debería frenarte, añade el nombre del objeto a IGNORAR_AL_CAMINAR.');
}
function intentarMover(dx, dz) {
  if (probarPaso(dx, dz, false)) { ultimoBloqueo = ''; return; }
  // Deslizar: si de frente no se puede, probamos solo un eje (así rozar una baranda o un poste no te traba)
  if (Math.abs(dx) > 1e-6 && probarPaso(dx, 0, false)) return;
  if (Math.abs(dz) > 1e-6 && probarPaso(0, dz, false)) return;
  probarPaso(dx, dz, true);                      // atascado del todo: dice por qué en la consola (F12)
}

/** Pone al jugador en el suelo, justo debajo del punto que estabas mirando en vista libre. */
function colocarJugador() {
  const centro = guardado.target;
  const arriba = limites.max.y + 20;
  const intentos = [[0, 0]];
  for (let r = 2; r <= 10; r += 2) for (let a = 0; a < 8; a++) {
    intentos.push([Math.cos(a * Math.PI / 4) * r, Math.sin(a * Math.PI / 4) * r]);
  }
  for (const [ox, oz] of intentos) {
    const y = alturaSuelo(centro.x + ox, centro.z + oz, arriba, arriba - limites.min.y + 40);
    if (y !== null) {
      jugador.position.set(centro.x + ox, y, centro.z + oz);
      ySuelo = y;
      return;
    }
  }
  jugador.position.set(centro.x, limites.max.y, centro.z); // plan B
  ySuelo = jugador.position.y;
}

function cambiarModo(nuevo) {
  if (nuevo === modo) return;

  if (modo === 'orbita') { // guardamos dónde estaba la cámara para poder volver
    guardado.pos.copy(camara.position);
    guardado.quat.copy(camara.quaternion);
    guardado.target.copy(controles.target);
  }
  const miraba = new THREE.Vector3();
  camara.getWorldDirection(miraba);

  modo = nuevo;
  jugador.scale.setScalar(modo === 'vr' ? VR.tamano : 1);   // en gafas: VR.tamano te hace más grande
  controles.enabled = (modo === 'orbita');
  btnOrbita.classList.toggle('activo', modo === 'orbita');
  btnCaminar.classList.toggle('activo', modo === 'caminar');
  ayuda.textContent = TEXTO_AYUDA[modo];

  if (modo === 'orbita') {
    mirar.unlock();
    jugador.position.set(0, 0, 0);
    jugador.rotation.set(0, 0, 0);
    camara.position.copy(guardado.pos);
    camara.quaternion.copy(guardado.quat);
    controles.target.copy(guardado.target);
    controles.update();
  } else {
    colocarJugador();
    jugador.rotation.set(0, 0, 0);
    if (modo === 'caminar') {
      camara.position.set(0, ALTURA_OJOS, 0);
      camara.rotation.set(0, Math.atan2(-miraba.x, -miraba.z), 0, 'YXZ'); // mira hacia donde mirabas
    }
  }
}

btnOrbita.addEventListener('click', () => cambiarModo('orbita'));
btnCaminar.addEventListener('click', () => cambiarModo('caminar'));
renderer.domElement.addEventListener('click', () => { if (modo === 'caminar') mirar.lock(); });

// ----- Teclado -----
let modoLigeroPC = false;
const teclas = new Set();
window.addEventListener('keydown', (e) => {
  teclas.add(e.code);
  if (e.code === 'KeyC') cambiarModo(modo === 'caminar' ? 'orbita' : 'caminar'); // atajo: C
  if (e.code === 'Digit1') irA('dia');
  if (e.code === 'Digit2') irA('tarde');
  if (e.code === 'Digit3') irA('noche');
  if (e.code === 'KeyT') alternarAuto();
  if (e.code === 'KeyL' && modo !== 'vr') { modoLigeroPC = !modoLigeroPC; aplicarModoVR(modoLigeroPC); console.log('Modo ligero (prueba en PC):', modoLigeroPC); } // atajo: L
});
window.addEventListener('keyup', (e) => teclas.delete(e.code));

// ----- Cálculo del movimiento (común a teclado y VR) -----
const _dir = new THREE.Vector3();
const _der = new THREE.Vector3();
function moverRelativoAMirada(adelante, derecha, velocidad, dt) {
  camara.getWorldDirection(_dir);
  _dir.y = 0;
  if (_dir.lengthSq() < 1e-6) return;
  _dir.normalize();
  _der.set(-_dir.z, 0, _dir.x);                     // "derecha" = perpendicular a hacia dónde miras
  const largo = Math.hypot(adelante, derecha);
  if (largo < 0.01) return;
  const k = velocidad * dt / Math.max(1, largo);
  intentarMover((_dir.x * adelante + _der.x * derecha) * k, (_dir.z * adelante + _der.z * derecha) * k);
}

function actualizarCaminar(dt) {
  const adelante = (teclas.has('KeyW') || teclas.has('ArrowUp') ? 1 : 0) - (teclas.has('KeyS') || teclas.has('ArrowDown') ? 1 : 0);
  const derecha = (teclas.has('KeyD') || teclas.has('ArrowRight') ? 1 : 0) - (teclas.has('KeyA') || teclas.has('ArrowLeft') ? 1 : 0);
  const correr = teclas.has('ShiftLeft') || teclas.has('ShiftRight');
  moverRelativoAMirada(adelante, derecha, correr ? VELOCIDAD_CORRER : VELOCIDAD_CAMINAR, dt);
}

// ----- Realidad virtual: joystick izquierdo = caminar, derecho = girar a saltos -----
let giroListo = true;
let botonMenuAntes = false;
function girarJugador(angulo) {
  // Gira alrededor de la cabeza (no del centro), para que no te "muevas" sin querer.
  const cabeza = new THREE.Vector3();
  camara.getWorldPosition(cabeza);
  const rel = jugador.position.clone().sub(cabeza).applyAxisAngle(new THREE.Vector3(0, 1, 0), angulo);
  jugador.position.copy(cabeza).add(rel);
  jugador.rotation.y += angulo;
}

function actualizarVR(dt) {
  const sesion = renderer.xr.getSession();
  if (!sesion) return;
  for (const fuente of sesion.inputSources) {
    const pad = fuente.gamepad;
    if (!pad) continue;
    const ejeX = pad.axes.length >= 4 ? pad.axes[2] : pad.axes[0];
    const ejeY = pad.axes.length >= 4 ? pad.axes[3] : pad.axes[1];
    if (fuente.handedness === 'left') {
      const botonMenu = !!((pad.buttons[4] && pad.buttons[4].pressed) || (pad.buttons[5] && pad.buttons[5].pressed));   // X o Y (Quest)
      if (botonMenu && !botonMenuAntes) alternarMenu();
      botonMenuAntes = botonMenu;
      if (VR.caminarSuave && Math.hypot(ejeX, ejeY) > 0.15) moverRelativoAMirada(-ejeY, ejeX, VR.velocidad, dt);
    } else if (fuente.handedness === 'right') {
      if (Math.abs(ejeX) > 0.7 && giroListo) {          // giro por "saltos" (marea menos que el giro suave)
        girarJugador(-Math.sign(ejeX) * THREE.MathUtils.degToRad(VR.giroSaltos));
        giroListo = false;
      } else if (Math.abs(ejeX) < 0.3) giroListo = true;
    }
  }
}

// ----- Teletransporte: apuntas con el mando (rayo) y aprietas el gatillo -----
const matsRelieve = [];          // materiales con relieve procedural (para apagarlo en VR)
const lucesPuntuales = [];       // luces puntuales (para limitarlas en VR)
let nieblaBase = null;           // niebla original
let hojasCopaMalla = null;       // hojas sobre las copas (se aligera en VR)

const rayoTele = new THREE.Raycaster();
rayoTele.far = 18;
const _o = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
const marcador = new THREE.Mesh(
  new THREE.RingGeometry(0.18, 0.28, 32).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x66ff88, transparent: true, opacity: 0.9, depthWrite: false })
);
marcador.visible = false;
escena.add(marcador);

/** Punto del suelo al que apunta un mando (o null). */
function apuntarSuelo(mando) {
  mando.getWorldPosition(_o);
  mando.getWorldQuaternion(_q);
  _d.set(0, 0, -1).applyQuaternion(_q);
  rayoTele.set(_o, _d);
  const hits = rayoTele.intersectObjects(caminables, false);
  for (const h of hits) {
    if (h.face && !h.object.isInstancedMesh) {          // descartamos paredes: la cara debe mirar hacia arriba
      const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
      if (n.y < 0.5) continue;
    }
    if (Math.abs(h.point.y - jugador.position.y) > 4) continue;   // ni cielos ni precipicios
    return h.point;
  }
  return null;
}

function teletransportar(punto) {
  const cabeza = camara.getWorldPosition(new THREE.Vector3());
  jugador.position.x += punto.x - cabeza.x;             // la cabeza queda justo sobre el punto
  jugador.position.z += punto.z - cabeza.z;
  jugador.position.y = punto.y;
  ySuelo = punto.y;
  sonarTeleport();
}

const mandos = [0, 1].map((i) => {
  const m = renderer.xr.getController(i);
  const rayo = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -1)]),
    new THREE.LineBasicMaterial({ color: 0xffffff })
  );
  rayo.scale.z = 6;
  rayo.visible = false;
  m.add(rayo);
  m.userData.rayo = rayo;
  m.addEventListener('connected', (e) => { m.userData.mano = e.data.handedness; m.userData.fuente = e.data; });
  m.addEventListener('selectstart', () => {              // gatillo
    if (modo === 'vr' && tourVR.visible && pulsarTour(m)) return;      // cartel del recorrido
    if (modo === 'vr' && menuVisible && pulsarMenu(m)) return;   // si apuntas al menú, el gatillo elige el botón (no te teletransporta)
    if (!VR.teletransporte || modo !== 'vr') return;
    const p = apuntarSuelo(m);
    if (p) teletransportar(p);
  });
  m.addEventListener('squeezestart', () => {              // botón de agarre (grip)
    if (modo !== 'vr') return;
    if (m.userData.mano === 'right') siguienteMomento();   // derecho: cambia día/tarde/noche
    else alternarMenu();                                   // izquierdo: abre/cierra el menú
  });
  jugador.add(m);                                        // los mandos viajan con el jugador
  return m;
});

let cuadroTele = 0;
function actualizarMarcador() {
  const activo = VR.teletransporte && modo === 'vr';
  for (const m of mandos) m.userData.rayo.visible = activo;
  if (!activo) { marcador.visible = false; return; }
  if (++cuadroTele % 4) return;                          // el rayo contra toda la escena es caro: 1 de cada 4 cuadros
  const m = mandos.find((x) => x.userData.mano === 'right') || mandos[0];
  const p = apuntarSuelo(m);
  marcador.visible = !!p;
  if (p) marcador.position.copy(p).y += 0.03;
}

// =====================================================================
//  MENÚ VR: panel flotante que se maneja con los mandos
// =====================================================================
// Se abre al entrar a las gafas. Cierra/abre con el AGARRE (grip) del mando IZQUIERDO o con el botón X/Y.
// Apunta con cualquiera de los dos mandos (sale un rayo) y aprieta el GATILLO para elegir un botón.
const MENU_W = 1024, MENU_H = 768;            // píxeles del dibujo
const MENU_ANCHO_M = 1.2, MENU_ALTO_M = 0.9;  // tamaño real del panel en metros
const menuCanvas = document.createElement('canvas');
menuCanvas.width = MENU_W; menuCanvas.height = MENU_H;
const menuCtx = menuCanvas.getContext('2d');
const menuTex = new THREE.CanvasTexture(menuCanvas);
menuTex.colorSpace = THREE.SRGBColorSpace;
menuTex.anisotropy = 8;
const menuVR = new THREE.Mesh(
  new THREE.PlaneGeometry(MENU_ANCHO_M, MENU_ALTO_M),
  new THREE.MeshBasicMaterial({ map: menuTex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide })
);
menuVR.renderOrder = 1000;       // siempre encima de todo
menuVR.visible = false;
escena.add(menuVR);

let menuVisible = false;
let menuAviso = '';
let menuAvisoHasta = 0;
let puntoInicioVR = null;        // dónde apareciste al entrar (botón "Inicio")
const rayoMenu = new THREE.Raycaster();
rayoMenu.far = 8;
const _cab = new THREE.Vector3(), _fw = new THREE.Vector3();

const alturaTxt = () => (VR.alturaExtra >= 0 ? '+' : '') + VR.alturaExtra.toFixed(1) + ' m';
// Cada botón: rect [x, y, ancho, alto], texto (puede ser función), y qué hace. "marca" = se ve resaltado cuando devuelve true.
const MENU_BOTONES = [];
function botonesFila(y, h, textos, gap = 14) {
  const n = textos.length, w = (976 - gap * (n - 1)) / n;
  return textos.map((t, i) => ({ rect: [24 + i * (w + gap), y, w, h], ...t }));
}
MENU_BOTONES.push(
  ...botonesFila(104, 70, [
    { texto: 'Día',   marca: () => momentoActual === 'dia',   accion: () => irA('dia') },
    { texto: 'Tarde', marca: () => momentoActual === 'tarde', accion: () => irA('tarde') },
    { texto: 'Noche', marca: () => momentoActual === 'noche', accion: () => irA('noche') },
    { texto: () => 'Ciclo auto: ' + (autoCiclo ? 'SÍ' : 'NO'), marca: () => autoCiclo, accion: () => alternarAuto() },
  ], 16),
  ...botonesFila(216, 70, [
    { texto: 'Inicio',   accion: () => irALugar('inicio') },
    { texto: 'Puente',   accion: () => irALugar('puente') },
    { texto: 'Cascada',  accion: () => irALugar('cascada') },
    { texto: 'Orilla izq.', accion: () => irALugar('orillaIzq') },
    { texto: 'Orilla der.', accion: () => irALugar('orillaDer') },
  ]),
  ...botonesFila(328, 70, [
    { texto: () => 'Caminar: ' + (VR.caminarSuave ? 'SÍ' : 'NO'), marca: () => VR.caminarSuave, accion: () => { VR.caminarSuave = !VR.caminarSuave; } },
    { texto: () => 'Giro: ' + VR.giroSaltos + '°', accion: () => { VR.giroSaltos = VR.giroSaltos >= 60 ? 30 : VR.giroSaltos + 15; } },
    { texto: () => 'Velocidad: ' + VR.velocidad.toFixed(1), accion: () => { VR.velocidad = VR.velocidad >= 4 ? 1 : VR.velocidad + 1; } },
    { texto: 'Más bajo', accion: () => { VR.alturaExtra = Math.max(-1, +(VR.alturaExtra - 0.1).toFixed(1)); } },
    { texto: 'Más alto', accion: () => { VR.alturaExtra = Math.min(1, +(VR.alturaExtra + 0.1).toFixed(1)); } },
  ]),
  ...botonesFila(440, 70, [
    { texto: () => 'Bruma: ' + (brumaOn ? 'SÍ' : 'NO'), marca: () => brumaOn, accion: () => { brumaOn = !brumaOn; if (brumaGrupo) brumaGrupo.visible = brumaOn && nivelBruma > 0.01; } },
    { texto: () => 'Rayos de luz: ' + (rayosOn ? 'SÍ' : 'NO'), marca: () => rayosOn, accion: () => { rayosOn = !rayosOn; if (rayosGrupo) rayosGrupo.visible = rayosOn && nivelRayos > 0.01; } },
    { texto: () => 'Calidad: ' + (VR.modoLigero ? 'ligera' : 'completa'), accion: () => { VR.modoLigero = !VR.modoLigero; aplicarModoVR(true); } },
    { texto: () => 'Sonido: ' + (SONIDO.activo ? 'SÍ' : 'NO'), marca: () => SONIDO.activo, accion: () => alternarSonido() },
  ], 14),
  ...botonesFila(548, 74, [
    { texto: 'Recorrido guiado', marca: () => tourActivo, accion: () => { alternarMenu(false); iniciarRecorrido(); } },
    { texto: 'Cerrar menú', accion: () => alternarMenu(false) },
    { texto: 'Salir de VR', peligro: true, accion: () => { const se = renderer.xr.getSession(); if (se) se.end(); } },
  ], 20)
);
const MENU_SECCIONES = [['MOMENTO DEL DÍA', 84], ['TELETRANSPORTE (ir a…)', 196], ['MOVERSE', 308], ['AMBIENTE Y RENDIMIENTO', 420]];

function rectRedondo(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}

function dibujarMenu() {
  const c = menuCtx;
  c.clearRect(0, 0, MENU_W, MENU_H);
  c.fillStyle = 'rgba(20, 32, 28, 0.94)'; rectRedondo(c, 0, 0, MENU_W, MENU_H, 36); c.fill();
  c.strokeStyle = 'rgba(155, 227, 122, 0.8)'; c.lineWidth = 4; rectRedondo(c, 3, 3, MENU_W - 6, MENU_H - 6, 34); c.stroke();
  c.textBaseline = 'middle';
  c.fillStyle = '#eaf5e4'; c.font = 'bold 40px system-ui, sans-serif'; c.textAlign = 'left';
  c.fillText('Menú', 28, 40);
  c.font = '22px system-ui, sans-serif'; c.fillStyle = '#9fb8a6'; c.textAlign = 'right';
  c.fillText(menuAviso && performance.now() < menuAvisoHasta ? menuAviso : 'Apunta con el mando y aprieta el gatillo', MENU_W - 28, 40);
  c.textAlign = 'left'; c.font = 'bold 20px system-ui, sans-serif'; c.fillStyle = '#9be37a';
  for (const [t, y] of MENU_SECCIONES) c.fillText(t, 28, y + 2);
  c.textAlign = 'center'; c.font = 'bold 28px system-ui, sans-serif';
  MENU_BOTONES.forEach((b, i) => {
    const [x, y, w, h] = b.rect;
    const marcado = b.marca && b.marca();
    c.fillStyle = b.peligro ? (i === PANEL_MENU.hover ? '#d9544f' : '#8f2f2c')
      : i === PANEL_MENU.hover ? '#3fbf6a' : marcado ? '#2f9e4f' : '#2d4a3c';
    rectRedondo(c, x, y, w, h, 18); c.fill();
    if (i === PANEL_MENU.hover) { c.strokeStyle = '#ffffff'; c.lineWidth = 4; rectRedondo(c, x, y, w, h, 18); c.stroke(); }
    c.fillStyle = '#ffffff';
    c.fillText(typeof b.texto === 'function' ? b.texto() : b.texto, x + w / 2, y + h / 2 + 1, w - 14);
  });
  c.textAlign = 'left'; c.font = '25px system-ui, sans-serif'; c.fillStyle = '#cfe3d4';
  c.fillText('Gatillo: elegir y teletransportarte donde apuntas al suelo', 28, 670);
  c.fillText('Joystick izquierdo: caminar  ·  Joystick derecho: girar', 28, 706);
  c.fillText('Agarre izquierdo (o botón X/Y): abrir o cerrar este menú', 28, 742);
  menuTex.needsUpdate = true;
}

function colocarPanel(malla, distancia, dy) {
  camara.getWorldPosition(_cab);
  camara.getWorldDirection(_fw); _fw.y = 0;
  if (_fw.lengthSq() < 1e-4) _fw.set(0, 0, -1);
  _fw.normalize();
  const k = jugador.scale.x;                                  // el mundo del jugador está escalado (VR.tamano)
  malla.position.copy(_cab).addScaledVector(_fw, distancia * k);
  malla.position.y = _cab.y + dy * k;
  malla.scale.setScalar(k);
  malla.lookAt(_cab.x, malla.position.y, _cab.z);             // mira hacia ti
  malla.updateMatrixWorld(true);
}

function alternarMenu(abrir = !menuVisible) {
  menuVisible = abrir && modo === 'vr';
  menuVR.visible = menuVisible;
  if (menuVisible) { if (tourActivo) tourVR.visible = false; colocarPanel(menuVR, 1.3, -0.12); PANEL_MENU.hover = -1; dibujarMenu(); }
}

// ---- Paneles (menú y recorrido): cada uno tiene su malla, sus botones y qué botón está resaltado ----
const PANEL_MENU = { malla: menuVR, botones: MENU_BOTONES, W: MENU_W, H: MENU_H, hover: -1, dibujar: () => dibujarMenu(), visible: () => menuVisible };

/** Rayo de un mando contra un panel: devuelve { indice del botón o -1, distancia } o null si no lo toca. */
function apuntarPanel(mando, panel) {
  mando.getWorldPosition(_o);
  mando.getWorldQuaternion(_q);
  _d.set(0, 0, -1).applyQuaternion(_q);
  rayoMenu.set(_o, _d);
  const h = rayoMenu.intersectObject(panel.malla, false)[0];
  if (!h || !h.uv) return null;
  const px = h.uv.x * panel.W, py = (1 - h.uv.y) * panel.H;
  const indice = panel.botones.findIndex((b) => px >= b.rect[0] && px <= b.rect[0] + b.rect[2] && py >= b.rect[1] && py <= b.rect[1] + b.rect[3]);
  return { indice, dist: h.distance };
}
const apuntarMenu = (mando) => apuntarPanel(mando, PANEL_MENU);

function vibrar(mando, fuerza = 0.5, ms = 40) {
  try { const a = mando.userData.fuente?.gamepad?.hapticActuators?.[0]; if (a && a.pulse) a.pulse(fuerza, ms); } catch (e) { /* algunos mandos no vibran */ }
}

/** Gatillo sobre un panel. Devuelve true si el rayo tocaba el panel (así no se teletransporta). */
function pulsarPanel(mando, panel) {
  const r = apuntarPanel(mando, panel);
  if (!r) return false;
  if (r.indice >= 0) {
    vibrar(mando);
    sonarClic();
    try { panel.botones[r.indice].accion(); } catch (e) { console.warn('Panel VR:', e); }
    if (panel.visible()) panel.dibujar();
  }
  return true;
}
const pulsarMenu = (mando) => pulsarPanel(mando, PANEL_MENU);
const pulsarTour = (mando) => pulsarPanel(mando, PANEL_TOUR);

function avisoMenu(texto) { menuAviso = texto; menuAvisoHasta = performance.now() + 3500; if (menuVisible) dibujarMenu(); setTimeout(() => { if (menuVisible) dibujarMenu(); }, 3600); }

/** Punto del suelo (de los lugares del menú). Devuelve null si no existe en esta escena. */
function puntoDeLugar(nombre) {
  const techo = (limites ? limites.max.y : 50) + 10;
  const suelo = (x, z) => {                       // el punto más alto entre el centro y alrededor (las tablas del puente tienen rendijas)
    let y = null;
    for (const [ox, oz] of [[0, 0], [0.22, 0], [-0.22, 0], [0, 0.22], [0, -0.22]]) {
      const yy = alturaSuelo(x + ox, z + oz, techo, 120);
      if (yy !== null && (y === null || yy > y)) y = yy;
    }
    return y === null ? null : new THREE.Vector3(x, y, z);
  };
  if (zonaPuente && (nombre === 'puente' || nombre === 'orillaIzq' || nombre === 'orillaDer')) {
    const cx = (zonaPuente.min.x + zonaPuente.max.x) / 2, cz = (zonaPuente.min.z + zonaPuente.max.z) / 2;
    const dx = nombre === 'puente' ? 0 : nombre === 'orillaIzq' ? -(zonaPuente.max.x - zonaPuente.min.x) / 2 - 3 : (zonaPuente.max.x - zonaPuente.min.x) / 2 + 3;
    return suelo(cx + dx, cz);
  }
  // ---- Lugares del recorrido: se busca el primer punto "en seco" (no bajo el agua) de una lista de candidatos ----
  const enSeco = (lista) => {
    let respaldo = null;
    for (const [x, z] of lista) {
      const p = suelo(x, z);
      if (!p) continue;
      respaldo = respaldo || p;
      const yAgua = aguasMallas.length ? alturaSuelo(p.x, p.z, techo, 120, aguasMallas) : null;
      if (yAgua === null || yAgua <= p.y + 0.3) return p;
    }
    return respaldo;
  };
  // Candidatos alrededor de (tx,tz): a cada distancia, girando la dirección (dx,dz) varios ángulos
  const anillo = (tx, tz, dx, dz, dists, angs) => {
    const L = [], len = Math.hypot(dx, dz) || 1; dx /= len; dz /= len;
    for (const d of dists) for (const a of angs) {
      const c = Math.cos(a), s2 = Math.sin(a);
      L.push([tx + (dx * c - dz * s2) * d, tz + (dx * s2 + dz * c) * d]);
    }
    return L;
  };
  const eje = ejeRio();
  const haciaPuente = (cx, cz) => eje ? [eje.B.x - cx, eje.B.z - cz] : [0, -1];

  if (nombre === 'cascada' && !cajaCascada.isEmpty()) {
    // Vista amplia de la montaña: río abajo y de lado (en las orillas), lejos para que se vea completa
    const cx = (cajaCascada.min.x + cajaCascada.max.x) / 2, z0 = cajaCascada.min.z;
    const L = [];
    for (const d of [20, 16, 24, 13, 9]) for (const ox of [-9, 9, -13, 13, -5, 5, 0]) L.push([cx + ox, z0 - d]);
    return enSeco(L);
  }
  if (nombre === 'rio' && eje) {
    // A mitad de camino entre la cascada y el puente, en una orilla, mirando río abajo
    const mx = eje.F.x + (eje.B.x - eje.F.x) * 0.45, mz = eje.F.z + (eje.B.z - eje.F.z) * 0.45;
    return enSeco([[mx - 8, mz], [mx + 8, mz], [mx - 11, mz], [mx + 11, mz], [mx - 6, mz], [mx + 6, mz], [mx - 8, mz + 6], [mx + 8, mz + 6]]);
  }
  if (nombre === 'puenteOrilla' && zonaPuente) {
    // Vista de 3/4 del puente desde la orilla de río arriba (se ven las tablas, las barandas y el río)
    const cx = (zonaPuente.min.x + zonaPuente.max.x) / 2, cz = (zonaPuente.min.z + zonaPuente.max.z) / 2;
    const hw = (zonaPuente.max.x - zonaPuente.min.x) / 2;
    return enSeco([[cx - hw - 1, cz + 8], [cx + hw + 1, cz + 8], [cx - hw - 3, cz + 5], [cx + hw + 3, cz + 5], [cx - hw - 3, cz], [cx + hw + 3, cz]]);
  }
  if (nombre === 'cieloLibre' && modeloEscena) {
    // Busca un sitio desde donde la luna se vea SIN árboles delante: lanza rayos hacia la luna y descarta los puntos donde algo los tapa
    const m = MOMENTOS.noche, el0 = THREE.MathUtils.degToRad(m.solEl), az0 = THREE.MathUtils.degToRad(m.solAz);
    const rc = new THREE.Raycaster(); rc.far = 300;
    const libres = (p) => {
      let ok = 0, tot = 0;
      for (const da of [-10, 0, 10]) for (const de of [-6, 0, 6]) {
        const az = az0 + THREE.MathUtils.degToRad(da), el = el0 + THREE.MathUtils.degToRad(de);
        rc.set(new THREE.Vector3(p.x, p.y + ALTURA_OJOS, p.z), new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)));
        const golpes = rc.intersectObject(modeloEscena, true).filter((h) => !aguasMallas.includes(h.object));
        tot++; if (!golpes.length) ok++;
      }
      return ok / tot;
    };
    const L = [];
    if (zonaPuente) { const cx = (zonaPuente.min.x + zonaPuente.max.x) / 2, cz = (zonaPuente.min.z + zonaPuente.max.z) / 2; L.push([cx, cz], [cx, cz + 3], [cx, cz - 3]); }
    if (cajaBancas) { const c = cajaBancas.getCenter(new THREE.Vector3()); L.push(...anillo(c.x, c.z, 1, 0, [4, 8, 12, 16], [0, 0.8, 1.6, 2.4, 3.2, 4.0, 4.8, 5.6])); }
    if (eje) for (const t of [0.5, 0.75]) for (const ox of [-8, 8]) L.push([eje.F.x + (eje.B.x - eje.F.x) * t + ox, eje.F.z + (eje.B.z - eje.F.z) * t]);
    let mejor = null, mejorN = -1;
    for (const [x, z] of L.slice(0, 40)) {
      const p = suelo(x, z); if (!p) continue;
      const yAgua = aguasMallas.length ? alturaSuelo(p.x, p.z, techo, 120, aguasMallas) : null;
      if (yAgua !== null && yAgua > p.y + 0.3) continue;       // bajo el agua: no
      const f = libres(p);
      if (f > mejorN) { mejorN = f; mejor = p; }
      if (f >= 1) break;
    }
    console.log('Vista de la luna: despejada en', Math.round(mejorN * 100) + '%');
    return mejor;
  }
  if (nombre === 'casa' && cajaCasa) {
    const c = cajaCasa.getCenter(new THREE.Vector3());
    const [dx, dz] = haciaPuente(c.x, c.z);
    return enSeco(anillo(c.x, c.z, dx, dz, [14, 17, 11, 20], [0, 0.5, -0.5, 1.0, -1.0]));
  }
  if (nombre === 'bancas' && cajaBancas) {
    const c = cajaBancas.getCenter(new THREE.Vector3());
    const [dx, dz] = haciaPuente(c.x, c.z);
    return enSeco(anillo(c.x, c.z, dx, dz, [7, 9, 5, 11], [0, 0.5, -0.5, 1.0, -1.0]));
  }
  return null;
}

/** Eje del río: de la base de la cascada (F) al centro del puente (B). */
function ejeRio() {
  if (cajaCascada.isEmpty() || !zonaPuente) return null;
  return {
    F: new THREE.Vector3((cajaCascada.min.x + cajaCascada.max.x) / 2, 0, cajaCascada.min.z),
    B: new THREE.Vector3((zonaPuente.min.x + zonaPuente.max.x) / 2, 0, (zonaPuente.min.z + zonaPuente.max.z) / 2),
  };
}

/** Te lleva a un lugar. Devuelve true si lo logró. */
function irALugar(nombre) {
  if (nombre === 'inicio') {
    if (!puntoInicioVR) { avisoMenu('Aún no hay punto de inicio'); return false; }
    jugador.position.copy(puntoInicioVR); ySuelo = puntoInicioVR.y; avisoMenu('Estás en el inicio'); return true;
  }
  const punto = puntoDeLugar(nombre);
  if (!punto) { avisoMenu('No encontré ese lugar en la escena'); return false; }
  teletransportar(punto);
  avisoMenu('Listo');
  return true;
}

/** Cada cuadro en VR: resalta el botón al que apuntas (en el panel que toques) y acorta el rayo hasta el panel. */
function actualizarMenuVR() {
  const paneles = [];
  if (menuVisible) paneles.push(PANEL_MENU);
  if (tourVR.visible) paneles.push(PANEL_TOUR);
  const mejorDist = paneles.map(() => Infinity), nuevoHover = paneles.map(() => -1);
  for (const m of mandos) {
    let corto = 6;
    paneles.forEach((pn, k) => {
      const r = apuntarPanel(m, pn);
      if (!r) return;
      corto = Math.min(corto, r.dist);
      if (r.indice >= 0 && r.dist < mejorDist[k]) { mejorDist[k] = r.dist; nuevoHover[k] = r.indice; }
    });
    m.userData.rayo.scale.z = corto;
  }
  paneles.forEach((pn, k) => {
    if (nuevoHover[k] !== pn.hover) {
      if (nuevoHover[k] >= 0) { const m = mandos.find((x) => x.userData.mano === 'right') || mandos[0]; vibrar(m, 0.15, 15); sonarTick(); }
      pn.hover = nuevoHover[k]; pn.dibujar();
    }
  });
}

// =====================================================================
//  SONIDO AMBIENTE (se fabrica con código: no hace falta ningún archivo de audio)
// =====================================================================
// Cascada y río suenan DESDE su lugar (más fuerte al acercarte, y con estéreo 3D). Viento siempre. De día cantan pájaros, de noche
// grillos. Al caminar suenan los pasos según el piso (madera del puente, pasto, piedra, tierra). Tecla M = silencio. Menú VR: "Sonido".
const SONIDO = {
  activo: true, volumen: 0.8,
  hrtf: false,   // true = sonido 3D más realista pero MUCHO más pesado (puede cortarse); false = estéreo simple y liviano
  cascada: 0.30, rio: 0.12, viento: 0.5, follaje: 0.5, pajaros: 1.0, grillos: 0.6, pasos: 0.5, efectos: 0.35,   // cascada y rio: BAJA/SUBE aquí si el agua suena muy fuerte o muy suave
};
// 'playback' = el navegador usa un colchón de audio más grande: evita los cortes cuando la escena exige mucho al procesador
try { THREE.AudioContext.setContext(new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' })); } catch (e) { /* si falla, queda el contexto normal */ }
const oyente = new THREE.AudioListener();
camara.add(oyente);                       // el "oído" va con tu cabeza (también en VR)
const ctxAudio = oyente.context;
oyente.setMasterVolume(SONIDO.activo ? SONIDO.volumen : 0);
let sonidoCreado = false;

function reanudarAudio() { if (ctxAudio.state === 'suspended') ctxAudio.resume(); }   // los navegadores exigen un clic/tecla antes de dar sonido
for (const ev of ['pointerdown', 'keydown', 'touchstart']) window.addEventListener(ev, reanudarAudio);

function alternarSonido(valor = !SONIDO.activo) {
  SONIDO.activo = valor;
  oyente.setMasterVolume(SONIDO.activo ? SONIDO.volumen : 0);
  if (SONIDO.activo) reanudarAudio();
}
window.addEventListener('keydown', (e) => { if (e.code === 'KeyM') alternarSonido(); });
// Tecla G = prender/apagar la bruma (para probar si es lo que hace lenta la escena)
window.addEventListener('keydown', (e) => { if (e.code === 'KeyG') { brumaOn = !brumaOn; if (brumaGrupo) brumaGrupo.visible = brumaOn && nivelBruma > 0.01; } });

function bufferRuido(segundos, tipo) {
  const n = Math.floor(ctxAudio.sampleRate * segundos), buf = ctxAudio.createBuffer(2, n, ctxAudio.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c); let ultimo = 0, b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < n; i++) {
      const b = Math.random() * 2 - 1;
      if (tipo === 'blanco') d[i] = b * 0.5;
      else if (tipo === 'rosa') {   // ruido "rosa" (más natural que el blanco: menos siseo, más cuerpo)
        b0 = 0.99886 * b0 + b * 0.0555179; b1 = 0.99332 * b1 + b * 0.0750759; b2 = 0.969 * b2 + b * 0.153852;
        b3 = 0.8665 * b3 + b * 0.3104856; b4 = 0.55 * b4 + b * 0.5329522; b5 = -0.7616 * b5 - b * 0.016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + b * 0.5362) * 0.11; b6 = b * 0.115926;
      }
      else { ultimo = (ultimo + 0.02 * b) / 1.02; d[i] = ultimo * 3.5; }   // ruido "marrón": graves suaves, como agua lejana
    }
  }
  return buf;
}
/** Agua "de verdad": miles de burbujitas (un tono que sube y se apaga rápido) mezcladas. Así suena a agua que corre, no a ruido de radio.
 *  dens = burbujas por segundo · fMin/fMax = tono (Hz) · durMs = duración media · amp = fuerza */
function bufferBurbujas(seg, dens, fMin, fMax, durMs) {
  const sr = ctxAudio.sampleRate, n = Math.floor(sr * seg), buf = ctxAudio.createBuffer(2, n, sr);
  const nb = Math.floor(dens * seg);
  for (let c = 0; c < 2; c++) {
    const d = buf.getChannelData(c);
    for (let b = 0; b < nb; b++) {
      const t0 = Math.floor(Math.random() * n);
      const f0 = fMin * Math.pow(fMax / fMin, Math.pow(Math.random(), 1.4));       // más burbujas graves que agudas
      const dur = Math.floor(sr * (durMs / 1000) * (0.5 + Math.random()) * Math.pow(fMin / f0, 0.25));
      const amp = 0.15 + Math.pow(Math.random(), 3) * 1.2;                          // pocas fuertes, muchas suaves
      const subida = 0.25 + Math.random() * 0.6;                                    // cuánto sube el tono mientras suena
      const tau = dur / 4;
      let fase = 0;
      for (let i = 0; i < dur; i++) {
        fase += 2 * Math.PI * f0 * (1 + subida * i / dur) / sr;
        const ataque = Math.min(1, i / (sr * 0.0015));
        d[(t0 + i) % n] += amp * ataque * Math.exp(-i / tau) * Math.sin(fase);      // (% n) = se enlaza al principio: el bucle no se corta
      }
    }
    let pico = 0; for (let i = 0; i < n; i++) pico = Math.max(pico, Math.abs(d[i]));
    for (let i = 0; i < n; i++) d[i] = d[i] / pico * 0.6;
  }
  return buf;
}
let bufAguaRio = null, bufAguaMedia = null, bufAguaGrave = null;
let bufMarron = null, bufBlanco = null, bufPasos = null, bufRosa = null;
const panGotas = [];   // puntos del río donde suenan gotas

function filtro(tipo, freq, q = 0.7) { const f = ctxAudio.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = q; return f; }
function ganancia(v) { const g = ctxAudio.createGain(); g.gain.value = v; return g; }
function lfo(hz, profundidad, destino) {            // oscilador lento que mueve un parámetro (para que el sonido "respire")
  const o = ctxAudio.createOscillator(); o.frequency.value = hz;
  const g = ganancia(profundidad); o.connect(g); g.connect(destino); o.start();
}
function bucleRuido(buf) { const s = ctxAudio.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * 3); return s; }
function ubicado(x, y, z, ref, rolloff) {
  const p = ctxAudio.createPanner();
  p.panningModel = SONIDO.hrtf ? 'HRTF' : 'equalpower'; p.distanceModel = 'inverse'; p.refDistance = ref; p.maxDistance = 400; p.rolloffFactor = rolloff;
  if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
  p.connect(oyente.getInput());
  return p;
}
const nivelDia = () => Math.max(0, 1 - nivelLuciernagas * 1.2);   // 1 de día, ~0.6 en la tarde, 0 de noche

function crearSonido() {
  if (sonidoCreado) return;
  sonidoCreado = true;
  bufRosa = bufferRuido(14, 'rosa');
  bufAguaRio = bufferBurbujas(10, 900, 450, 2600, 14); bufAguaMedia = bufferBurbujas(10, 1500, 300, 1800, 11); bufAguaGrave = bufferBurbujas(10, 70, 140, 520, 38); bufMarron = bufferRuido(9, 'marron'); bufBlanco = bufferRuido(4, 'blanco'); bufPasos = bufferRuido(0.4, 'blanco');
  const techo = (limites ? limites.max.y : 50) + 10;
  const yAgua = (x, z, def) => { const y = aguasMallas.length ? alturaSuelo(x, z, techo, 120, aguasMallas) : null; return y === null ? def : y; };

  // --- Cascada: rugido grave + chorro agudo, desde la base de la montaña ---
  let origenX = 0, origenZ = 0;
  if (!cajaCascada.isEmpty()) {
    origenX = (cajaCascada.min.x + cajaCascada.max.x) / 2; origenZ = cajaCascada.min.z - 1.5;
    const y = yAgua(origenX, origenZ, cajaCascada.min.y + 2) + 0.6;
    const pan = ubicado(origenX, y, origenZ, 9, 1.7);   // se oye fuerte solo muy cerca; se aleja más rápido
    const salida = ganancia(SONIDO.cascada * 0.9); salida.connect(pan);
    // Cascada = muchísimas burbujas (agudas y medias) + "glugs" graves + un cuerpo suave de ruido con los agudos cortados (sin siseo de radio)
    for (const [buf, corte, g0, hz] of [[bufAguaMedia, 3200, 1.0, 0.09], [bufAguaGrave, 900, 0.9, 0.13], [bufAguaRio, 2600, 0.6, 0.07]]) {
      const fuente = bucleRuido(buf), g = ganancia(g0);
      fuente.connect(filtro('lowpass', corte)).connect(g).connect(salida);
      lfo(hz, g0 * 0.12, g.gain);
    }
    const cuerpo = bucleRuido(bufRosa); cuerpo.connect(filtro('lowpass', 700)).connect(ganancia(0.35)).connect(salida);
    const base = bucleRuido(bufMarron); base.connect(filtro('lowpass', 260)).connect(ganancia(0.7)).connect(salida);   // el "peso" grave
  } else console.warn('Sonido: no se encontró la cascada; solo habrá río, viento y animales.');

  // --- Río: burbujitas de agua corriendo en varios puntos + alguna gota suelta ---
  const centroPuente = zonaPuente ? [(zonaPuente.min.x + zonaPuente.max.x) / 2, (zonaPuente.min.z + zonaPuente.max.z) / 2] : null;
  if (centroPuente && !cajaCascada.isEmpty()) {
    for (const t of [0.3, 0.6, 1.0, 1.35]) {
      const x = origenX + (centroPuente[0] - origenX) * t, z = origenZ + (centroPuente[1] - origenZ) * t;
      const pan = ubicado(x, yAgua(x, z, 1) + 0.4, z, 5, 1.8);
      panGotas.push(pan);
      const fuente = bucleRuido(bufAguaRio), g = ganancia(SONIDO.rio * 1.1);
      fuente.connect(filtro('lowpass', 2800)).connect(g).connect(pan);
      lfo(0.1 + t * 0.04, SONIDO.rio * 0.15, g.gain);
      const grave = bucleRuido(bufAguaGrave), g2 = ganancia(SONIDO.rio * 0.7);
      grave.connect(filtro('lowpass', 700)).connect(g2).connect(pan);
    }
    gotear();
  }

  // --- Viento suave, siempre presente ---
  const viento = bucleRuido(bufMarron);
  const gv = ganancia(SONIDO.viento * 0.5);
  viento.connect(filtro('lowpass', 450)).connect(gv); gv.connect(oyente.getInput());
  lfo(0.06, SONIDO.viento * 0.3, gv.gain);

  // --- Follaje: el susurro de las hojas de los árboles que te rodean, con ráfagas de viento que suben y bajan ---
  {
    const hoja = bucleRuido(bufRosa), bp = filtro('bandpass', 2600, 0.45), gh = ganancia(SONIDO.follaje * 0.5);
    hoja.connect(bp); bp.connect(gh); gh.connect(oyente.getInput());
    lfo(0.05, SONIDO.follaje * 0.15, gh.gain);
    lfo(0.09, 500, bp.frequency);
    const rafaga = () => {                       // cada tanto una ráfaga: las hojas suenan más fuerte un momento
      const t = ctxAudio.currentTime, pico = SONIDO.follaje * (0.9 + Math.random() * 0.6);
      gh.gain.cancelScheduledValues(t); gh.gain.setValueAtTime(gh.gain.value, t);
      gh.gain.linearRampToValueAtTime(pico, t + 1.5 + Math.random()); gh.gain.linearRampToValueAtTime(SONIDO.follaje * 0.5, t + 5 + Math.random() * 2);
      setTimeout(rafaga, 7000 + Math.random() * 9000);
    };
    rafaga();
  }

  // --- Animales: se programan solos según la hora (pájaros de día, grillos de noche) ---
  trinoPajaro(); cantoGrillo();
}

/** Gotas y burbujitas sueltas del río: un "bloop" corto con tono que sube, en un punto al azar del cauce. */
function gotear() {
  if (sonidoCreado && sonando() && panGotas.length) {
    const t0 = ctxAudio.currentTime + 0.01, o = ctxAudio.createOscillator(), g = ctxAudio.createGain();
    const f = 350 + Math.random() * 900, dur = 0.05 + Math.random() * 0.07;
    o.type = 'sine';
    o.frequency.setValueAtTime(f, t0);
    o.frequency.exponentialRampToValueAtTime(f * (1.5 + Math.random()), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(SONIDO.rio * (0.15 + Math.random() * 0.25), t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.04);
    o.connect(g).connect(panGotas[Math.floor(Math.random() * panGotas.length)]);
    o.start(t0); o.stop(t0 + dur + 0.1);
  }
  setTimeout(gotear, 250 + Math.random() * 900);
}

/** Un nodo de sonido ubicado al azar alrededor de ti (para pájaros y grillos). */
function ubicadoAlRededor(rMin, rMax, yMin, yMax) {
  camara.getWorldPosition(_cab);
  const a = Math.random() * Math.PI * 2, r = rMin + Math.random() * (rMax - rMin);
  return ubicado(_cab.x + Math.cos(a) * r, _cab.y + yMin + Math.random() * (yMax - yMin), _cab.z + Math.sin(a) * r, 5, 1.2);
}
const sonando = () => SONIDO.activo && ctxAudio.state === 'running';

/** Arrullo grave de paloma: tres notas lentas. */
function paloma(p, nivel) {
  const t0 = ctxAudio.currentTime + 0.02, f = 360 + Math.random() * 90;
  for (let k = 0; k < 3; k++) {
    const o = ctxAudio.createOscillator(), g = ctxAudio.createGain(), ts = t0 + k * 0.36;
    o.type = 'sine'; o.frequency.setValueAtTime(f * (k === 0 ? 1.1 : 1), ts); o.frequency.linearRampToValueAtTime(f * 0.92, ts + 0.28);
    g.gain.setValueAtTime(0.0001, ts); g.gain.linearRampToValueAtTime(SONIDO.pajaros * nivel * 0.16, ts + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.3);
    o.connect(g); g.connect(p); o.start(ts); o.stop(ts + 0.35);
  }
}
function trinoPajaro() {
  const nivel = nivelDia();
  if (sonidoCreado && nivel > 0.05 && sonando()) {
    const p = ubicadoAlRededor(6, 28, 2, 12);
    if (Math.random() < 0.25) paloma(p, nivel);
    const t0 = ctxAudio.currentTime + 0.02, base = 2100 + Math.random() * 2300, notas = 2 + Math.floor(Math.random() * 4);
    for (let k = 0; k < notas; k++) {
      const o = ctxAudio.createOscillator(), g = ctxAudio.createGain(), ts = t0 + k * (0.09 + Math.random() * 0.05);
      o.type = 'sine';
      o.frequency.setValueAtTime(base * (0.9 + Math.random() * 0.25), ts);
      o.frequency.exponentialRampToValueAtTime(base * (1.25 + Math.random() * 0.5), ts + 0.07);
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.linearRampToValueAtTime(SONIDO.pajaros * nivel * 0.22, ts + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.09);
      o.connect(g); g.connect(p); o.start(ts); o.stop(ts + 0.11);
    }
    setTimeout(() => p.disconnect(), 2000);
  }
  setTimeout(trinoPajaro, 450 + Math.random() * 1900);
}

function cantoGrillo() {
  const nivel = nivelLuciernagas;                                    // 0 de día, 1 de noche
  if (sonidoCreado && nivel > 0.1 && sonando()) {
    const p = ubicadoAlRededor(3, 14, -1.5, 0.5);
    const t0 = ctxAudio.currentTime + 0.02, f = 4200 + Math.random() * 600;
    for (let k = 0; k < 3; k++) {
      const o = ctxAudio.createOscillator(), g = ctxAudio.createGain(), ts = t0 + k * 0.05;
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, ts);
      g.gain.linearRampToValueAtTime(SONIDO.grillos * nivel * 0.08, ts + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, ts + 0.035);
      o.connect(g); g.connect(p); o.start(ts); o.stop(ts + 0.05);
    }
    setTimeout(() => p.disconnect(), 1500);
  }
  setTimeout(cantoGrillo, 220 + Math.random() * 650);
}

/** Tipo de piso según lo que pisas. */
function tipoSuperficie(obj, enPuente) {
  const nombre = ((obj && obj.material && obj.material.name) || '').toUpperCase();
  if (nombre.includes('MADERA') || nombre.includes('WOOD') || (enPuente && !nombre)) return 'madera';
  if (nombre.includes('PASTO')) return 'pasto';
  if (nombre.includes('ROCA') || nombre.includes('MONTA') || nombre.includes('STONE')) return 'piedra';
  return enPuente ? 'madera' : 'tierra';
}
const PISADAS = {            // [tipo de filtro, frecuencia, Q, duración s, fuerza]
  madera: ['bandpass', 420, 2.2, 0.13, 1.0],
  pasto: ['lowpass', 900, 0.7, 0.09, 0.45],
  piedra: ['bandpass', 1600, 1.0, 0.06, 0.8],
  tierra: ['lowpass', 520, 0.8, 0.1, 0.6],
};
function sonarPaso(tipo) {
  if (!sonidoCreado || !sonando()) return;
  const [ft, fq, q, dur, fuerza] = PISADAS[tipo] || PISADAS.tierra;
  const t = ctxAudio.currentTime;
  const src = ctxAudio.createBufferSource(); src.buffer = bufPasos;
  const g = ctxAudio.createGain();
  g.gain.setValueAtTime(fuerza * SONIDO.pasos, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  const f = filtro(ft, fq * (0.88 + Math.random() * 0.25), q);
  src.connect(f); f.connect(g);
  src.start(t, Math.random() * 0.2); src.stop(t + dur + 0.03);
  g.connect(oyente.getInput());
}

function sonarTeleport() {       // "fuuu" corto al teletransportarte
  if (!sonidoCreado || !sonando()) return;
  const t = ctxAudio.currentTime, src = ctxAudio.createBufferSource(); src.buffer = bufBlanco;
  const bp = filtro('bandpass', 300, 1.5), g = ctxAudio.createGain();
  bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 0.35);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(SONIDO.efectos, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  src.connect(bp); bp.connect(g); g.connect(oyente.getInput()); src.start(t); src.stop(t + 0.42);
}
function bip(freq, dur, vol) {
  if (!sonidoCreado || !sonando()) return;
  const t = ctxAudio.currentTime, o = ctxAudio.createOscillator(), g = ctxAudio.createGain();
  o.type = 'sine'; o.frequency.value = freq;
  g.gain.setValueAtTime(vol * SONIDO.efectos, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(oyente.getInput()); o.start(t); o.stop(t + dur + 0.02);
}
const sonarClic = () => { bip(880, 0.09, 0.5); setTimeout(() => bip(1320, 0.09, 0.4), 60); };
const sonarTick = () => bip(1500, 0.03, 0.25);

// =====================================================================
//  RECORRIDO GUIADO: te lleva por estaciones, mirando a cada punto de interés, con un cartel que explica
// =====================================================================
// Se inicia con: la tecla R, el botón "Recorrido" (arriba a la izquierda) o "Recorrido guiado" en el menú VR.
// En PC: N = siguiente, B = atrás, X = salir (o los botones del cartel). En VR: botones del cartel con el gatillo.
// EDITA ESTA LISTA a tu gusto: lugar = inicio | cascada | rio | puenteOrilla | puente | orillaIzq | orillaDer | casa | bancas
//   mirarA = cascada | rioAbajo | puente | casa | bancas · cielo: true = mira al sol (día/tarde) o a la luna (noche) en vez de a un lugar
// momento (opcional) = dia | tarde | noche
const RECORRIDO = [
  { lugar: 'cascada', mirarA: 'cascada', momento: 'dia', titulo: 'Bienvenido: la cascada',
    texto: 'Un recorrido por una escena hecha en Blender y publicada con Three.js. Aquí nace el río: una montaña de roca con relieve irregular y agua animada. Usa «Siguiente» para avanzar.' },
  { lugar: 'rio', mirarA: 'rioAbajo', momento: 'dia', titulo: 'El río y la bruma',
    texto: 'El agua corre desde la cascada hacia el puente. Fíjate en la bruma blanca que flota sobre la superficie, más densa al pie de la montaña. Escucha también el viento entre las hojas y los pájaros.' },
  { lugar: 'rio', cielo: true, momento: 'dia', titulo: 'El día',
    texto: 'El sol del mediodía sobre los árboles. Es la luz más clara de la escena: las sombras son cortas y el agua refleja el cielo.' },
  { lugar: 'puenteOrilla', mirarA: 'puente', momento: 'tarde', titulo: 'El puente',
    texto: 'Un puente de madera con tablas separadas y estribos de piedra. Busca los rayos de luz que se cuelan entre los árboles y las hojas que caen despacio.' },
  { lugar: 'puente', mirarA: 'cascada', momento: 'tarde', titulo: 'Desde el puente',
    texto: 'Sobre las tablas, los pasos suenan distinto. Mira río arriba: el cauce, los árboles de las orillas y al fondo la montaña de la cascada.' },
  { lugar: 'casa', mirarA: 'casa', momento: 'tarde', titulo: 'La casita',
    texto: 'Una casa pequeña entre los árboles, con su techo, su chimenea y una farola en la entrada.' },
  { lugar: 'casa', cielo: true, momento: 'tarde', titulo: 'El atardecer',
    texto: 'El sol bajo y anaranjado tiñe el cielo y el paisaje de tonos cálidos. La bruma y los rayos de luz se ven más.' },
  { lugar: 'bancas', mirarA: 'bancas', momento: 'noche', titulo: 'Zona de descanso',
    texto: 'Las bancas junto a la farola. Ya es de noche: cantan los grillos y aparecen las luciérnagas.' },
  { lugar: 'cieloLibre', cielo: true, momento: 'noche', titulo: 'La luna y las estrellas',
    texto: 'Un lugar despejado, sin árboles delante: la luna grande, el cielo lleno de estrellas (mira si ves pasar una estrella fugaz), las luciérnagas y el río reflejando la noche. Este es el final del recorrido. ¡Gracias por visitarla!' },
];
let tourActivo = false, tourIdx = 0;

function puntoDeMirada(nombre) {
  if (nombre === 'cascada' && !cajaCascada.isEmpty()) {            // la parte alta-media de la montaña (no el centro del bloque)
    const c = cajaCascada.getCenter(new THREE.Vector3());
    c.y = cajaCascada.min.y + (cajaCascada.max.y - cajaCascada.min.y) * 0.5;
    return c;
  }
  if (nombre === 'puente' && zonaPuente) return zonaPuente.getCenter(new THREE.Vector3());
  if (nombre === 'casa' && cajaCasa) { const c = cajaCasa.getCenter(new THREE.Vector3()); c.y = cajaCasa.min.y + (cajaCasa.max.y - cajaCasa.min.y) * 0.45; return c; }
  if (nombre === 'bancas' && cajaBancas) { const c = cajaBancas.getCenter(new THREE.Vector3()); c.y += 0.6; return c; }
  if (nombre === 'rioAbajo') {                                       // un punto del río, a ~65% del camino entre la cascada y el puente
    const e = ejeRio(); if (!e) return null;
    const p = e.F.clone().lerp(e.B, 0.65);
    const yA = aguasMallas.length ? alturaSuelo(p.x, p.z, (limites ? limites.max.y : 50) + 10, 120, aguasMallas) : null;
    p.y = yA === null ? 0.5 : yA + 0.5;
    return p;
  }
  return null;
}
/** Gira al jugador (alrededor de su cabeza) para que mire hacia un punto. En PC también inclina la cabeza arriba/abajo. */
function mirarHacia(punto, cabeceo = null) {
  if (!punto) return;
  jugador.updateMatrixWorld(true);
  camara.getWorldPosition(_cab);
  camara.getWorldDirection(_fw); _fw.y = 0;
  const bx = punto.x - _cab.x, bz = punto.z - _cab.z;
  if (_fw.lengthSq() < 1e-6 || Math.hypot(bx, bz) < 0.1) return;
  _fw.normalize();
  const theta = Math.atan2(_fw.z * bx - _fw.x * bz, _fw.x * bx + _fw.z * bz);   // ángulo (alrededor de Y) para pasar de la mirada actual al punto
  if (modo === 'vr') girarJugador(theta);
  else {
    camara.rotation.y += theta;
    // Inclinación: el cartel tapa la parte baja de la pantalla, así que miramos un poco más arriba del punto
    camara.rotation.x = cabeceo !== null ? cabeceo : THREE.MathUtils.clamp(Math.atan2(punto.y - _cab.y, Math.hypot(bx, bz)) + 0.05, -0.5, 0.75);
  }
}

// --- Cartel del recorrido en VR (panel 3D con 3 botones) ---
const TOUR_W = 1024, TOUR_H = 600;
const tourCanvas = document.createElement('canvas'); tourCanvas.width = TOUR_W; tourCanvas.height = TOUR_H;
const tourCtx = tourCanvas.getContext('2d');
const tourTex = new THREE.CanvasTexture(tourCanvas); tourTex.colorSpace = THREE.SRGBColorSpace; tourTex.anisotropy = 8;
const tourVR = new THREE.Mesh(
  new THREE.PlaneGeometry(1.2, 1.2 * TOUR_H / TOUR_W),
  new THREE.MeshBasicMaterial({ map: tourTex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false, side: THREE.DoubleSide })
);
tourVR.renderOrder = 1000; tourVR.visible = false; escena.add(tourVR);
const TOUR_BOTONES = botonesFila(500, 80, [
  { texto: '◀ Anterior', accion: () => tourAnterior() },
  { texto: () => (tourIdx >= RECORRIDO.length - 1 ? 'Terminar' : 'Siguiente ▶'), accion: () => tourSiguiente() },
  { texto: 'Salir', peligro: true, accion: () => terminarRecorrido() },
], 20);
const PANEL_TOUR = { malla: tourVR, botones: TOUR_BOTONES, W: TOUR_W, H: TOUR_H, hover: -1, dibujar: () => dibujarTour(), visible: () => tourVR.visible };

function lineasTexto(c, texto, ancho) {
  const L = []; let l = '';
  for (const palabra of texto.split(' ')) {
    const t = l ? l + ' ' + palabra : palabra;
    if (c.measureText(t).width > ancho && l) { L.push(l); l = palabra; } else l = t;
  }
  if (l) L.push(l);
  return L;
}
function dibujarTour() {
  const c = tourCtx, e = RECORRIDO[tourIdx];
  c.clearRect(0, 0, TOUR_W, TOUR_H);
  c.fillStyle = 'rgba(20, 32, 28, 0.95)'; rectRedondo(c, 0, 0, TOUR_W, TOUR_H, 36); c.fill();
  c.strokeStyle = 'rgba(155, 227, 122, 0.85)'; c.lineWidth = 4; rectRedondo(c, 3, 3, TOUR_W - 6, TOUR_H - 6, 34); c.stroke();
  c.textBaseline = 'middle'; c.textAlign = 'left';
  c.fillStyle = '#9be37a'; c.font = 'bold 24px system-ui, sans-serif';
  c.fillText(`ESTACIÓN ${tourIdx + 1} DE ${RECORRIDO.length}`, 32, 40);
  c.fillStyle = '#ffffff'; c.font = 'bold 52px system-ui, sans-serif';
  c.fillText(e.titulo, 32, 98, TOUR_W - 64);
  c.fillStyle = '#e1eee4'; c.font = '30px system-ui, sans-serif';
  lineasTexto(c, e.texto, TOUR_W - 64).slice(0, 8).forEach((l, i) => c.fillText(l, 32, 168 + i * 42));
  c.textAlign = 'center'; c.font = 'bold 30px system-ui, sans-serif';
  TOUR_BOTONES.forEach((b, i) => {
    const [x, y, w, h] = b.rect, hov = i === PANEL_TOUR.hover;
    c.fillStyle = b.peligro ? (hov ? '#d9544f' : '#8f2f2c') : hov ? '#3fbf6a' : '#2d4a3c';
    rectRedondo(c, x, y, w, h, 18); c.fill();
    if (hov) { c.strokeStyle = '#ffffff'; c.lineWidth = 4; rectRedondo(c, x, y, w, h, 18); c.stroke(); }
    c.fillStyle = '#ffffff';
    c.fillText(typeof b.texto === 'function' ? b.texto() : b.texto, x + w / 2, y + h / 2 + 1, w - 14);
  });
  tourTex.needsUpdate = true;
}

// --- Cartel del recorrido en PC (tarjeta HTML abajo al centro) ---
const tarjetaTour = document.createElement('div');
tarjetaTour.style.cssText = 'position:fixed;left:50%;bottom:56px;transform:translateX(-50%);width:min(680px,92vw);box-sizing:border-box;padding:16px 20px;border-radius:20px;background:#14201cf0;color:#e1eee4;border:2px solid #9be37a;font-family:system-ui,sans-serif;z-index:7;display:none;';
tarjetaTour.innerHTML = '<div id="tour-paso" style="color:#9be37a;font-weight:700;font-size:13px;letter-spacing:.06em"></div>' +
  '<div id="tour-titulo" style="font-size:26px;font-weight:700;margin:4px 0 8px;color:#fff"></div>' +
  '<div id="tour-texto" style="font-size:16px;line-height:1.45"></div>' +
  '<div style="display:flex;gap:8px;margin-top:14px;align-items:center;flex-wrap:wrap">' +
  '<button id="tour-ant" style="padding:8px 14px;border:0;border-radius:99px;background:#2d4a3c;color:#fff;font-size:14px;cursor:pointer">◀ Anterior (B)</button>' +
  '<button id="tour-sig" style="padding:8px 14px;border:0;border-radius:99px;background:#2f9e4f;color:#fff;font-size:14px;cursor:pointer">Siguiente (N) ▶</button>' +
  '<button id="tour-salir" style="padding:8px 14px;border:0;border-radius:99px;background:#8f2f2c;color:#fff;font-size:14px;cursor:pointer;margin-left:auto">Salir (X)</button></div>';
document.body.appendChild(tarjetaTour);
document.getElementById('tour-ant').addEventListener('click', () => tourAnterior());
document.getElementById('tour-sig').addEventListener('click', () => tourSiguiente());
document.getElementById('tour-salir').addEventListener('click', () => terminarRecorrido());

const btnRecorrido = document.createElement('button');
btnRecorrido.id = 'btn-recorrido'; btnRecorrido.textContent = 'Recorrido (R)';
document.getElementById('modos').appendChild(btnRecorrido);
btnRecorrido.addEventListener('click', () => (tourActivo ? terminarRecorrido() : iniciarRecorrido()));
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyR') (tourActivo ? terminarRecorrido() : iniciarRecorrido());
  else if (tourActivo && e.code === 'KeyN') tourSiguiente();
  else if (tourActivo && e.code === 'KeyB') tourAnterior();
  else if (tourActivo && e.code === 'KeyX') terminarRecorrido();
});

function mostrarEstacion(i) {
  tourIdx = Math.max(0, Math.min(RECORRIDO.length - 1, i));
  const e = RECORRIDO[tourIdx];
  irALugar(e.lugar);
  if (e.momento) irA(e.momento);
  if (e.cielo) {
    // Mirar al sol (día/tarde) o a la luna (noche): hacia donde está en ese momento, sin perder de vista el paisaje abajo
    const m = MOMENTOS[e.momento || momentoActual], el = THREE.MathUtils.degToRad(m.solEl), az = THREE.MathUtils.degToRad(m.solAz);
    camara.getWorldPosition(_cab);
    const punto = new THREE.Vector3(Math.cos(el) * Math.sin(az), 0, Math.cos(el) * Math.cos(az)).multiplyScalar(100).add(_cab);
    mirarHacia(punto, THREE.MathUtils.clamp(el - THREE.MathUtils.degToRad(14), 0.05, 0.75));
  } else mirarHacia(puntoDeMirada(e.mirarA));
  document.getElementById('tour-paso').textContent = `ESTACIÓN ${tourIdx + 1} DE ${RECORRIDO.length}`;
  document.getElementById('tour-titulo').textContent = e.titulo;
  document.getElementById('tour-texto').textContent = e.texto;
  document.getElementById('tour-sig').textContent = tourIdx >= RECORRIDO.length - 1 ? 'Terminar' : 'Siguiente (N) ▶';
  if (modo === 'vr') { tourVR.visible = true; PANEL_TOUR.hover = -1; colocarPanel(tourVR, 1.5, 0.0); dibujarTour(); }
}
function iniciarRecorrido() {
  if (tourActivo) return;
  if (modo === 'orbita') cambiarModo('caminar');          // el recorrido se hace "a pie"
  tourActivo = true;
  alternarMenu(false);
  btnRecorrido.classList.add('activo');
  if (modo !== 'vr') tarjetaTour.style.display = 'block';
  mostrarEstacion(0);
}
function tourSiguiente() { if (!tourActivo) return; if (tourIdx >= RECORRIDO.length - 1) terminarRecorrido(); else mostrarEstacion(tourIdx + 1); }
function tourAnterior() { if (tourActivo && tourIdx > 0) mostrarEstacion(tourIdx - 1); }
function terminarRecorrido() {
  tourActivo = false; tourVR.visible = false; tarjetaTour.style.display = 'none';
  btnRecorrido.classList.remove('activo');
  if (modo === 'vr') alternarMenu(true);
}

// ----- Modo ligero para gafas -----
function aplicarModoVR(activo) {
  const ligero = activo && VR.modoLigero;

  // Sombras
  const sombras = activo ? (VR.sombras && SOMBRAS) : SOMBRAS;
  ponerSombras(sombras);

  // Relieve procedural
  for (const m of matsRelieve) {
    m.bumpMap = (ligero && !VR.relieve) ? null : texturaRelieve;
    m.needsUpdate = true;
  }

  // Hojas: se dibuja solo una fracción (están mezcladas al azar, así se aclara parejo)
  if (hojas) hojas.count = Math.floor(datosHojas.length * (ligero ? VR.hojasCayendo : 1));
  if (motas) motas.geometry.setDrawRange(0, Math.floor(datosMotas.length * (ligero ? VR.motas : 1)));
  if (hojasCopaMalla) hojasCopaMalla.count = Math.floor(hojasCopaMalla.userData.total * (ligero ? VR.hojasCopa : 1));

  // Luciérnagas, luces de luciérnaga y nubes
  if (luciernagas) luciernagas.geometry.setDrawRange(0, Math.floor(datosLuciernagas.length * (ligero ? VR.luciernagas : 1)));
  luzLuciernagas.forEach((l, i) => { l.visible = !ligero || i < VR.luciernagasLuces; });
  nubesGrupo.children.forEach((n, i) => { n.visible = !ligero || i < nubesGrupo.children.length * VR.nubes; });
  if (brumaGrupo) brumaGrupo.children.forEach((n, i) => { n.visible = !ligero || i < brumaGrupo.children.length * VR.bruma; });
  if (rayosGrupo) rayosGrupo.children.forEach((n, i) => { n.visible = !ligero || i < rayosGrupo.children.length * VR.rayos; });

  // Ruido de rocas/troncos y agua más ligeros
  uCapaDetalle.value = ligero ? VR.detalleRuido : 16;
  uVoroZ.value = (ligero && VR.aguaSimple) ? 0 : 1;

  // Niebla más cercana = menos que dibujar
  if (nieblaBase) {
    const k = ligero ? VR.niebla : 1;
    escena.fog.near = nieblaBase.near * k;
    escena.fog.far = nieblaBase.far * k;
  }

  // Luces puntuales: en gafas solo las N más fuertes
  const orden = [...lucesPuntuales].sort((a, b) => b.intensity - a.intensity);
  orden.forEach((l, i) => { l.visible = !ligero || i < VR.maxLucesPuntuales; });
  escena.traverse((o) => { if (o.material) o.material.needsUpdate = true; });  // recompila por el cambio de luces/sombras
}

renderer.xr.addEventListener('sessionstart', () => {
  renderer.xr.setFoveation(VR.foveacion);
  aplicarModoVR(true);
  cambiarModo('vr');
  puntoInicioVR = jugador.position.clone();   // para el botón "Inicio" del menú
  reanudarAudio();
  tarjetaTour.style.display = 'none';
  if (tourActivo) { tourVR.visible = true; colocarPanel(tourVR, 1.5, 0.0); dibujarTour(); }
  setTimeout(() => { if (!tourActivo) alternarMenu(true); }, 600);   // el menú aparece al entrar (así sabes qué hacer); se cierra con el agarre izquierdo
});
renderer.xr.addEventListener('sessionend', () => {
  menuVisible = false; menuVR.visible = false; tourVR.visible = false;
  if (tourActivo) tarjetaTour.style.display = 'block';
  aplicarModoVR(false);
  cambiarModo('orbita');
});


// =====================================================================
//  6b. HOJAS QUE CAEN  (réplica de tu sistema de partículas "CAEN HOJAS")
// =====================================================================
// En Blender son partículas (no viajan en el .glb). Aquí se simula igual que Blender: cada emisor
// "da a luz" hojas a un ritmo fijo, cada hoja sale con la velocidad inicial hacia donde mira el emisor,
// la gravedad la jala, y desaparece al cumplir su vida. Todo en un solo InstancedMesh (liviano).
let direccionSolBlender = null; // hacia dónde apunta el Sol de Blender (si el .glb lo trae)
let mezclador = null;           // reproduce las animaciones del .glb
let matHoja = null;             // material de hoja (el que ya trae tu modelo)
let hojas = null;               // la malla instanciada
const datosHojas = [];          // una entrada por "ranura" de hoja
let emisores = [];              // los planos emisores (posición, caja y hacia dónde miran)
let hojaGeo = null, hojaMat = null;

const TASA_HOJAS = HOJAS.cantidad / (HOJAS.frameFin - HOJAS.frameInicio); // nacimientos por cuadro y por emisor
const RANURAS_HOJAS = Math.ceil(TASA_HOJAS * HOJAS.vida) + 2;              // cuántas hojas viven a la vez por emisor
const CICLO_HOJAS = RANURAS_HOJAS / TASA_HOJAS;                            // cada ranura se reutiliza cada tantos cuadros
const EJE_X = new THREE.Vector3(1, 0, 0);
const _obj = new THREE.Object3D();
const _pos = new THREE.Vector3(), _vel = new THREE.Vector3();
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();

function leerEmisor(obj) {
  obj.updateMatrixWorld(true);
  const geo = obj.geometry;
  geo.computeBoundingBox();
  const n = geo.attributes.normal;
  const normalLocal = n ? new THREE.Vector3(n.getX(0), n.getY(0), n.getZ(0)) : new THREE.Vector3(0, 1, 0);
  return {
    matriz: obj.matrixWorld.clone(),
    min: geo.boundingBox.min.clone(),
    max: geo.boundingBox.max.clone(),
    normal: normalLocal.transformDirection(obj.matrixWorld), // hacia dónde "mira" el plano emisor
  };
}

/** Una hoja nace: punto al azar sobre el plano emisor, velocidad inicial, tamaño y giro al azar. */
function nacerHoja(h, em) {
  h.p0 = new THREE.Vector3(
    THREE.MathUtils.lerp(em.min.x, em.max.x, Math.random()),
    THREE.MathUtils.lerp(em.min.y, em.max.y, Math.random()),
    THREE.MathUtils.lerp(em.min.z, em.max.z, Math.random())
  ).applyMatrix4(em.matriz);
  h.v0 = em.normal.clone().multiplyScalar(HOJAS.velocidadNormal);
  h.tam = HOJAS.tamano * (1 - HOJAS.tamanoAzar * Math.random());
  h.giro = Math.random() * TAU;
  h.giroVel = (Math.random() - 0.5) * HOJAS.giroLibre;   // cada hoja gira a su ritmo
  h.fase = Math.random() * TAU;                          // y se mece en otro momento
}

function crearHojasCayendo() {
  if (!HOJAS.activas || !emisores.length) return;
  // Si la hoja no vino en el .glb (su colección está excluida en Blender), usamos un plano con la textura de hoja
  if (!hojaGeo) hojaGeo = new THREE.PlaneGeometry(2.348, 2.236).rotateX(-Math.PI / 2);
  if (!hojaMat) hojaMat = matHoja || new THREE.MeshStandardMaterial({ color: 0x6aa84f, side: THREE.DoubleSide });
  const total = RANURAS_HOJAS * emisores.length;
  hojas = new THREE.InstancedMesh(hojaGeo, hojaMat, total);
  hojas.frustumCulled = false;
  hojas.castShadow = false;
  // índice = ranura * (nº de emisores) + emisor  -> si en VR se dibuja solo una fracción, se aclara parejo
  for (let s = 0; s < RANURAS_HOJAS; s++) for (let e = 0; e < emisores.length; e++) datosHojas.push({ s, e, ciclo: -1 });
  escena.add(hojas);
  console.log(`Hojas que caen: ${emisores.length} emisores x ${RANURAS_HOJAS} ranuras = ${total} instancias`);
}

/** frame = número de cuadro de Blender (24 por segundo) */
function actualizarHojas(frame, t) {   // frame = reloj (ya frenado) ; t = segundos reales (para el balanceo)
  if (!hojas) return;
  const g = HOJAS.gravedad;
  for (let i = 0; i < datosHojas.length; i++) {
    const h = datosHojas[i];
    const t = frame - h.s / TASA_HOJAS;           // cuadros desde que esta ranura empezó
    let vivo = t >= 0;
    let edad = 0;
    if (vivo) {
      const ciclo = Math.floor(t / CICLO_HOJAS);
      edad = t - ciclo * CICLO_HOJAS;
      if (edad > HOJAS.vida) vivo = false;
      else if (h.ciclo !== ciclo) { nacerHoja(h, emisores[h.e]); h.ciclo = ciclo; }
    }
    if (!vivo) {
      _obj.scale.set(0, 0, 0); _obj.updateMatrix();
      hojas.setMatrixAt(i, _obj.matrix);
      continue;
    }
    const ts = edad * HOJAS.segundosPorCuadro;     // segundos simulados de vida
    _pos.copy(h.p0).addScaledVector(h.v0, ts);
    _pos.y -= 0.5 * g * ts * ts;                   // caída por gravedad
    const sube = Math.min(1, ts / 0.6);            // el balanceo se va notando poco a poco
    _pos.x += HOJAS.viento[0] * ts + Math.sin(t * 1.3 + h.fase) * HOJAS.balanceo * sube;
    _pos.y += HOJAS.viento[1] * ts;
    _pos.z += HOJAS.viento[2] * ts + Math.cos(t * 1.1 + h.fase * 1.3) * HOJAS.balanceo * sube;
    _vel.copy(h.v0); _vel.y -= g * ts;             // velocidad actual
    _vel.normalize();
    _qa.setFromUnitVectors(EJE_X, _vel);           // Blender (rotación "Velocity"): el eje X de la hoja sigue la velocidad
    _qb.setFromAxisAngle(_vel, h.giro + t * h.giroVel);            // y un giro al azar sobre ese eje
    _obj.position.copy(_pos);
    _obj.quaternion.copy(_qb).multiply(_qa);
    _obj.scale.set(HOJAS.escalaHoja[0] * h.tam, HOJAS.escalaHoja[1] * h.tam, HOJAS.escalaHoja[2] * h.tam);
    _obj.updateMatrix();
    hojas.setMatrixAt(i, _obj.matrix);
  }
  hojas.instanceMatrix.needsUpdate = true;
}


// ---------- Hojas sobre las copas (reemplazo del sistema de partículas de Blender) ----------
// Reparte hojas por la superficie de cada copa (las esferas con material "HOJAS ARBOL"),
// con el borde de cada hoja mirando hacia afuera y un giro al azar. Un solo InstancedMesh = liviano.
function poblarCopas(mallasCopa) {
  if (!HOJAS_POR_COPA || !mallasCopa.length || !matHoja) return 0;
  const total = HOJAS_POR_COPA * mallasCopa.length;
  const mat = matHoja.clone();
  mat.side = THREE.DoubleSide;
  const inst = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, total);
  inst.frustumCulled = false;
  inst.receiveShadow = SOMBRAS;

  const o = new THREE.Object3D();
  const p = new THREE.Vector3(), n = new THREE.Vector3();
  const q = new THREE.Quaternion(), giro = new THREE.Quaternion();
  const Z = new THREE.Vector3(0, 0, 1);
  const color = new THREE.Color();
  const muestreadores = mallasCopa.map((m) => new MeshSurfaceSampler(m).build());
  let k = 0;
  // Intercaladas (hoja 1 de cada copa, luego hoja 2 de cada copa...) para poder aligerar en VR quitando las últimas
  for (let i = 0; i < HOJAS_POR_COPA; i++) {
    for (let c = 0; c < mallasCopa.length; c++, k++) {
      const malla = mallasCopa[c];
      muestreadores[c].sample(p, n);
      p.applyMatrix4(malla.matrixWorld);
      n.transformDirection(malla.matrixWorld);
      q.setFromUnitVectors(Z, n);                                   // el plano mira hacia afuera de la copa
      giro.setFromAxisAngle(Z, Math.random() * TAU);                // y gira sobre sí mismo
      q.multiply(giro);
      o.position.copy(p).addScaledVector(n, 0.05);
      o.quaternion.copy(q);
      o.scale.setScalar(TAMANO_HOJA_COPA * THREE.MathUtils.lerp(0.7, 1.3, Math.random()));
      o.updateMatrix();
      inst.setMatrixAt(k, o.matrix);
      color.set(0xffffff).lerp(new THREE.Color(0xffb050), Math.random() < 0.25 ? Math.random() * 0.8 : 0);
      inst.setColorAt(k, color);
    }
  }
  inst.userData.total = total;
  hojasCopaMalla = inst;
  escena.add(inst);
  return total;
}


// ---------- Motas de polen (detalle opcional de ambiente) ----------
let motas = null;
const datosMotas = [];

function crearMotas(centro) {
  if (!AMBIENTE.motas || !AMBIENTE.cantidad) return;
  const n = AMBIENTE.cantidad;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * AMBIENTE.radio;
    const x = centro.x + Math.cos(a) * r, z = centro.z + Math.sin(a) * r;
    const arriba = limites.max.y + 20;
    const suelo = alturaSuelo(x, z, arriba, arriba - limites.min.y + 40) ?? centro.y;
    datosMotas.push({
      x, z, y: suelo + THREE.MathUtils.lerp(AMBIENTE.alturaMin, AMBIENTE.alturaMax, Math.random()),
      fase: Math.random() * TAU, vel: 0.6 + Math.random() * 0.8,
    });
  }
  // Textura redonda y suave (si no, cada mota sería un cuadrito)
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 64;
  const ctx = lienzo.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  motas = new THREE.Points(geo, new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(lienzo), color: AMBIENTE.color, size: AMBIENTE.tamano, sizeAttenuation: true,
    transparent: true, opacity: AMBIENTE.opacidad, depthWrite: false, fog: false,
  }));
  motas.frustumCulled = false;
  escena.add(motas);
  console.log(`Motas de polen: ${n}`);
}

function actualizarMotas(t) {
  if (!motas) return;
  const p = motas.geometry.attributes.position;
  const v = AMBIENTE.velocidad;
  for (let i = 0; i < datosMotas.length; i++) {
    const m = datosMotas[i];
    p.setXYZ(i,
      m.x + Math.sin(t * v * m.vel + m.fase) * 0.8,
      m.y + Math.sin(t * v * 0.8 * m.vel + m.fase * 1.7) * 0.3,
      m.z + Math.cos(t * v * 0.9 * m.vel + m.fase * 1.3) * 0.8);
  }
  p.needsUpdate = true;
}


// ---------- Luciérnagas ----------
// Las "companeras" (las primeras) dan vueltas cerca de ti y llevan una luz real que parpadea con ellas.
// El resto se reparte por la escena como las motas de polen, pero brillan y parpadean.
const centroCompaneras = new THREE.Vector3();
let companerasListas = false;
function crearLuciernagas(centro) {
  if (!LUCIERNAGAS.activas || !LUCIERNAGAS.cantidad) return;
  const n = LUCIERNAGAS.cantidad;
  const arriba = limites.max.y + 20;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * LUCIERNAGAS.radio;
    const x = centro.x + Math.cos(a) * r, z = centro.z + Math.sin(a) * r;
    const suelo = alturaSuelo(x, z, arriba, arriba - limites.min.y + 40) ?? centro.y;
    datosLuciernagas.push({
      x, z, y: suelo + THREE.MathUtils.lerp(LUCIERNAGAS.alturaMin, LUCIERNAGAS.alturaMax, Math.random()),
      fase: Math.random() * TAU, vel: 0.6 + Math.random() * 0.8, frec: 0.8 + Math.random() * 1.6,
      compa: i < LUCIERNAGAS.companeras,
      radio: THREE.MathUtils.lerp(LUCIERNAGAS.radioCompaneras[0], LUCIERNAGAS.radioCompaneras[1], Math.random()),
      alt: THREE.MathUtils.lerp(0.6, 2.6, Math.random()),
      b: 1,
    });
  }
  // Textura: núcleo blanco brillante + halo suave
  const lienzo = document.createElement('canvas');
  lienzo.width = lienzo.height = 64;
  const ctx = lienzo.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.18, 'rgba(255,255,255,0.9)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.28)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));   // el brillo de cada una se mueve aquí
  luciernagas = new THREE.Points(geo, new THREE.PointsMaterial({
    map: new THREE.CanvasTexture(lienzo), color: LUCIERNAGAS.color, size: LUCIERNAGAS.tamano, sizeAttenuation: true,
    vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, fog: false, toneMapped: false,
  }));
  luciernagas.frustumCulled = false;
  luciernagas.visible = false;
  escena.add(luciernagas);
  // Luces reales (fijas en número para no recompilar los materiales; de día quedan en intensidad 0)
  for (let k = 0; k < Math.min(LUCIERNAGAS.companeras, n); k++) {
    const luz = new THREE.PointLight(LUCIERNAGAS.colorLuz, 0, LUCIERNAGAS.luzAlcance, 2);
    luz.castShadow = false;
    escena.add(luz);
    luzLuciernagas.push(luz);
  }
  console.log(`Luciérnagas: ${n} (${luzLuciernagas.length} con luz)`);
}

const _cLuc = new THREE.Color(), _vCam = new THREE.Vector3();
function actualizarLuciernagas(t, dt) {
  if (!luciernagas) return;
  const nivel = nivelLuciernagas;
  const ver = nivel > 0.01;
  luciernagas.visible = ver;
  luciernagas.material.opacity = nivel;
  for (const l of luzLuciernagas) if (!ver) l.intensity = 0;
  if (!ver) return;

  // Centro alrededor del cual vuelan las companeras: el jugador (o el punto que miras en vista libre)
  let tx, ty, tz;
  if (modo === 'orbita') { tx = controles.target.x; ty = controles.target.y; tz = controles.target.z; }
  else { camara.getWorldPosition(_vCam); tx = _vCam.x; tz = _vCam.z; ty = jugador.position.y; }
  if (!companerasListas) { centroCompaneras.set(tx, ty, tz); companerasListas = true; }
  const k = Math.min(1, dt * 1.2);
  centroCompaneras.x += (tx - centroCompaneras.x) * k;
  centroCompaneras.y += (ty - centroCompaneras.y) * k;
  centroCompaneras.z += (tz - centroCompaneras.z) * k;

  const pos = luciernagas.geometry.attributes.position;
  const col = luciernagas.geometry.attributes.color;
  _cLuc.set(0xffffff);
  let luz = 0;
  for (let i = 0; i < datosLuciernagas.length; i++) {
    const d = datosLuciernagas[i];
    const s = 0.5 + 0.5 * Math.sin(t * d.frec + d.fase);
    d.b = 0.22 + 0.78 * s * s;                                   // parpadeo: casi siempre se ven, a ratos brillan fuerte
    let x, y, z;
    if (d.compa) {
      const a = d.fase + t * 0.18 * d.vel;
      x = centroCompaneras.x + Math.cos(a) * d.radio + Math.sin(t * 0.7 * d.vel + d.fase) * 0.8;
      z = centroCompaneras.z + Math.sin(a) * d.radio + Math.cos(t * 0.6 * d.vel + d.fase) * 0.8;
      y = centroCompaneras.y + d.alt + Math.sin(t * 0.5 * d.vel + d.fase * 1.7) * 0.4;
    } else {
      x = d.x + Math.sin(t * 0.35 * d.vel + d.fase) * 1.6 + Math.sin(t * 0.9 + d.fase * 2.0) * 0.4;
      y = d.y + Math.sin(t * 0.28 * d.vel + d.fase * 1.7) * 0.5;
      z = d.z + Math.cos(t * 0.32 * d.vel + d.fase * 1.3) * 1.6 + Math.cos(t * 0.8 + d.fase) * 0.4;
    }
    pos.setXYZ(i, x, y, z);
    col.setXYZ(i, d.b, d.b, d.b);
    if (d.compa && luz < luzLuciernagas.length) {
      const l = luzLuciernagas[luz++];
      l.position.set(x, y, z);
      l.intensity = LUCIERNAGAS.luzFuerza * nivel * (0.45 + 0.55 * d.b);
    }
  }
  pos.needsUpdate = true;
  col.needsUpdate = true;
}


// =====================================================================
//  7. CARGAR EL MODELO
// =====================================================================
new GLTFLoader().load(
  ARCHIVO + '?v=' + Date.now(),   // el número final evita que el navegador use una copia vieja guardada
  (gltf) => {
    const modelo = gltf.scene;
    modeloEscena = modelo;
    escena.add(modelo);
    modelo.updateMatrixWorld(true);

    // --- Hoja y planos emisores del sistema de partículas "CAEN HOJAS": se leen y se QUITAN de la escena ---
    // (los emisores no tienen material en Blender y la hoja vive en una colección excluida: no deben verse)
    {
      const nombreThree = (n) => n.replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, ''); // así renombra Three.js los objetos
      const malla = (o) => (o ? (o.isMesh ? o : o.getObjectByProperty('isMesh', true)) : null);
      const hojaObj = malla(modelo.getObjectByName(nombreThree(HOJAS.hoja)));
      if (hojaObj) {
        hojaGeo = hojaObj.geometry;
        hojaMat = hojaObj.material;
        arreglarMaterial(hojaMat);
        hojaObj.removeFromParent();
      } else {
        console.warn(`No está "${HOJAS.hoja}" en el .glb (su colección está excluida): se usa un plano con la textura de hoja.`);
      }
      let quitados = 0;
      for (const nombre of HOJAS.emisores) {
        const o = malla(modelo.getObjectByName(nombreThree(nombre)));
        if (!o) continue;
        emisores.push(leerEmisor(o));
        o.removeFromParent();
        quitados++;
      }
      console.log(`Emisores de hojas encontrados: ${quitados} de ${HOJAS.emisores.length}`);
      modelo.updateMatrixWorld(true);
    }
    limites = new THREE.Box3().setFromObject(modelo);

    const luces = [];     // dónde poner luces puntuales
    const follajes = [];  // cajas de las copas de los árboles (de ahí caen las hojas)
    const mallasCopa = [];// las copas mismas (sobre ellas se reparten hojas)

    // --- Luces que vengan de Blender (solo si exportaste con "Punctual Lights") ---
    const lucesGlb = [];
    modelo.traverse((obj) => { if (obj.isLight) lucesGlb.push(obj); });
    if (USAR_LUCES_BLENDER && lucesGlb.length) {
      const maxPuntual = Math.max(0, ...lucesGlb.filter((l) => l.isPointLight || l.isSpotLight).map((l) => l.intensity));
      for (const l of lucesGlb) {
        if (l.isDirectionalLight) {                      // el Sol: tomamos color y dirección; la fuerza la controla INTENSIDAD_SOL
          const desde = l.getWorldPosition(new THREE.Vector3());
          const hasta = l.target.getWorldPosition(new THREE.Vector3());
          direccionSolBlender = hasta.sub(desde).normalize();
          sol.color.copy(l.color);
          l.visible = false;
        } else if (l.isPointLight || l.isSpotLight) {    // luces puntuales: normalizadas para que no cieguen
          if (maxPuntual > 0) l.intensity *= FUERZA_MAX_LUZ_PUNTUAL / maxPuntual;
          l.distance = 0; l.decay = 2; l.castShadow = false;
          lucesPuntuales.push(l);
        }
      }
    }
    console.log(`Luces de Blender en el .glb: ${lucesGlb.length}${lucesGlb.length ? '' : ' (exporta con "Punctual Lights" para traerlas)'}`);

    // --- Animaciones que vengan en el .glb ---
    const animados = new Set();
    for (const clip of gltf.animations) for (const pista of clip.tracks) animados.add(pista.name.split('.')[0]);
    console.log(`Animaciones en el .glb: ${gltf.animations.length}${gltf.animations.length ? '' : ' (ninguna: revisa la exportación)'}`);

    const aOcultar = [];
    modelo.traverse((obj) => { if (OCULTAR.includes(obj.name)) aOcultar.push(obj); });
    aOcultar.forEach((o) => o.removeFromParent());
    if (aOcultar.length) console.log(`Objetos ocultados (lista OCULTAR): ${aOcultar.map((o) => o.name).join(', ')}`);

    // --- Materiales que faltaban en el .glb ---
    // La roca de la cascada (causal-agua.002, la losa grande bajo el agua) llegó SIN material: en tu .blend su ranura de
    // material está vacía. roca.005 tampoco tiene. Les ponemos el MISMO material "rocas" que a las demás rocas.
    // La losa mide ~15 x 23 m: si usara el ruido tal cual (pensado para rocas de ~2 m) la imagen se estiraría hasta verse lisa.
    // Por eso recibe una COPIA del material con la textura a la misma escala que una roca normal (ver ROCA_CASCADA arriba).
    {
      const nombreNodo = (n) => n.replace(/\s/g, '_').replace(/[\[\]\.:\/]/g, '');
      let matRocas = null, matMaderaN = null;
      modelo.traverse((o) => {
        if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
        const b = nombreBase(o.material);
        if (!matRocas && b === 'rocas' && o.material.map) matRocas = o.material;
        if (!matMaderaN && b === 'MADERA NORMAL' && o.material.map) matMaderaN = o.material;
      });
      if (matRocas) {
        const objetivos = new Set(ROCA_CASCADA.nombres.map(nombreNodo));
        const materialesObj = new Set(ROCA_CASCADA.materiales.map((n) => n.normalize('NFC')));
        const hechos = [];
        modelo.traverse((o) => {
          if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
          // Por nombre (el nodo puede llamarse igual que la malla o ser su "padre") o por el material que traía de Blender
          const porNombre = objetivos.has(nombreNodo(o.name)) || (o.parent && objetivos.has(nombreNodo(o.parent.name)));
          const porMaterial = materialesObj.has(nombreBase(o.material).normalize('NFC'));
          if (!porNombre && !porMaterial) return;
          hechos.push(ponerRoca(o, matRocas, porMaterial));   // la losa del río (solo por nombre) no se deforma
          if (porMaterial) cajaCascada.expandByObject(o);   // para el destino "Cascada" del menú VR
        });
        // Selector (tecla K): marca cualquier objeto con clic y le pone el material de roca al instante
        aplicarRocaA = (o) => {
          const txt = ponerRoca(o, matRocas);
          const mat = o.material;
          if (PIEDRA[nombreBase(mat)] && mat.map) { anadirGenerado(o.geometry); configurarPiedra(mat); }
          arreglarMaterial(mat);
          mat.needsUpdate = true;
          return txt;
        };
        console.log(`Material de roca añadido a: ${hechos.join(', ') || '(no se encontró la roca)'}`);
        if (!hechos.length) {
          const parecidos = [];
          modelo.traverse((o) => { if (o.isMesh && /causal|roca/i.test(o.name)) parecidos.push(o.name); });
          console.warn('No se encontró la roca de la cascada. Nombres parecidos en el .glb:', parecidos.join(', ') || '(ninguno)');
        }
      } else console.warn('No se encontró el material "rocas" para ponérselo a la roca de la cascada.');

      // Casita y zona de las bancas (para el recorrido). Casita = cubos y cilindros de la colección CASA.001 de tu .blend;
      // bancas = tablones.012 y tablones.013 (los dos tablones sueltos junto a la farola, fuera del puente).
      {
        const cc = new THREE.Box3(), cb = new THREE.Box3();
        modelo.traverse((o) => {
          const n = nombreNodo(o.name);
          if (/^(Cube(109|111|113|117|12\d|13[01])|Cylinder00[4-7])$/.test(n)) cc.expandByObject(o);
          if (/^tablones01[23]$/.test(n)) cb.expandByObject(o);
        });
        // Si no se encuentran por nombre, se usan las posiciones de tu .blend (Blender x,y → Three x,-y)
        cajaCasa = cc.isEmpty() ? new THREE.Box3(new THREE.Vector3(-23, 0, -8), new THREE.Vector3(-13, 8, 1.4)) : cc;
        cajaBancas = cb.isEmpty() ? new THREE.Box3(new THREE.Vector3(15, 0, -7), new THREE.Vector3(20, 3, 0)) : cb;
        console.log('Casita:', cc.isEmpty() ? '(por posición)' : 'encontrada', ' Bancas:', cb.isEmpty() ? '(por posición)' : 'encontradas');
      }

      // Zona del puente (para poder subir/bajar de los estribos). Se calcula con las tablas del puente.
      const cajaPuente = new THREE.Box3();
      modelo.traverse((o) => { if (/^tablones(00[1-9]|01[01])?$/.test(nombreNodo(o.name))) cajaPuente.expandByObject(o); });
      if (!cajaPuente.isEmpty()) {
        zonaPuente = cajaPuente.clone();
        zonaPuente.min.x -= 1.8; zonaPuente.max.x += 1.8; zonaPuente.min.z -= 0.6; zonaPuente.max.z += 0.6;
        console.log('Zona del puente:', zonaPuente.min.toArray().map((v) => v.toFixed(1)), zonaPuente.max.toArray().map((v) => v.toFixed(1)));
      } else console.warn('No se encontraron las tablas del puente: no se aplica ESCALON_PUENTE.');
    }

    modelo.traverse((obj) => {
      if (!obj.isMesh) return;
      // El agua se reemplaza por el shader que replica tus nodos de Blender
      if (obj.material.name.toLowerCase().includes('agua')) {
        obj.material = crearMaterialAgua(obj.geometry);
        aguasMallas.push(obj);
        obj.castShadow = false;
        obj.receiveShadow = false;
        return;
      }
      obj.castShadow = SOMBRAS;
      obj.receiveShadow = SOMBRAS;
      const mat = obj.material;
      if (PIEDRA[nombreBase(mat)] && mat.map) { anadirGenerado(obj.geometry); configurarPiedra(mat); }
      if (arreglarMaterial(mat)) {
        luces.push({ pos: new THREE.Vector3().setFromMatrixPosition(obj.matrixWorld), color: 0xff7a2a, fuerza: 40, alcance: 14 });
      }
      if (nombreBase(mat) === 'lampara') { // una luz cálida en el centro de cada farol
        luces.push({ pos: new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3()), color: 0xffc070, fuerza: 6, alcance: 9 });
      }
      if ((nombreBase(mat) === 'lampara' || mat.userData.brilla) && !emisivos.has(mat)) emisivos.set(mat, mat.emissiveIntensity);
      if (nombreBase(mat) === 'HOJAS ARBOL') { follajes.push(new THREE.Box3().setFromObject(obj)); mallasCopa.push(obj); }
      if (mat.name.toLowerCase().includes('leaf') && !matHoja) matHoja = mat;
    });

    for (const l of luces) {
      const luz = new THREE.PointLight(l.color, l.fuerza, l.alcance, 2);
      luz.position.copy(l.pos);
      escena.add(luz);
      lucesPuntuales.push(luz);
    }

    const nHojasCopa = poblarCopas(mallasCopa);
    console.log(`Hojas añadidas sobre ${mallasCopa.length} copas: ${nHojasCopa}`);

    if (gltf.animations.length) {
      mezclador = new THREE.AnimationMixer(modelo);
      for (const clip of gltf.animations) mezclador.clipAction(clip).play();
    }

    informeMateriales(modelo);
    agruparEnInstancias(modelo, animados);
    construirCaminables();
    crearBruma();
    crearRayos();
    crearSonido();
    crearHojasCayendo();
    crearMotas(limites.getCenter(new THREE.Vector3()));
    crearLuciernagas(limites.getCenter(new THREE.Vector3()));
    ajustarAlEscenario(limites);
    irA(momentoActual, true);   // aplica el momento inicial (cielo, luces, farolas...)
    mostrarInicio();   // en vez de entrar de golpe: pantalla de inicio con botón (así el sonido arranca con tu clic)
  },
  (progreso) => {
    if (progreso.lengthComputable) {
      const pct = Math.round((progreso.loaded / progreso.total) * 100);
      barra.style.width = pct + '%';
      textoCarga.textContent = `Cargando escena… ${pct}%`;
    }
  },
  (error) => {
    console.error('No se pudo cargar el modelo:', error);
    textoCarga.innerHTML =
      `No se pudo cargar <b>${ARCHIVO}</b>.<br>Revisa que esté en la misma carpeta que index.html ` +
      'y que el nombre sea exactamente igual. Mira la consola (F12) para más detalles.';
  }
);


// =====================================================================
//  7b. EXTRAS: BRUMA SOBRE EL RÍO Y RAYOS DE LUZ
// =====================================================================
const brumaSprites = [];   // { sp, bx, bz, fase, mat }
const rayosLista = [];     // { mats, fase }

/** Neblina baja: manchas suaves que flotan justo sobre la superficie del agua (solo donde el agua es más alta que el suelo). */
/** Textura de bruma: manchas de ruido suave (no un círculo perfecto), varias variantes para que no se repitan. */
function texturasBruma(n = 4) {
  const res = [];
  for (let v = 0; v < n; v++) {
    const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d'), img = x.createImageData(S, S);
    const ph = Array.from({ length: 6 }, () => Math.random() * 6.28);
    const ruido = (u, w) => {   // suma de ondas = nubecita
      let r = 0, a = 1, f = 2.2;
      for (let k = 0; k < 3; k++) { r += a * (Math.sin(u * f + ph[k * 2]) * Math.cos(w * f * 1.3 + ph[k * 2 + 1]) * 0.5 + 0.5); a *= 0.5; f *= 2.1; }
      return r / 1.75;
    };
    for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
      const u = (i + 0.5) / S * 2 - 1, w = (j + 0.5) / S * 2 - 1;
      const d = Math.min(1, Math.hypot(u, w * 1.15));
      const borde = Math.pow(1 - d, 1.8);               // se desvanece hacia el borde
      const a = Math.max(0, Math.min(1, borde * (0.35 + 0.9 * ruido(u * 2.4, w * 2.4))));
      const k = (j * S + i) * 4;
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = Math.round(a * 255 * 0.85);
    }
    x.putImageData(img, 0, 0);
    res.push(new THREE.CanvasTexture(c));
  }
  return res;
}

function crearBruma() {
  const cfg = EXTRAS.bruma;
  if (!cfg.activa || !aguasMallas.length) return;
  brumaGrupo = new THREE.Group();
  const texs = texturasBruma(4);
  const caja = limites;
  let intentos = 0;
  while (brumaSprites.length < cfg.cantidad && intentos++ < 1500) {
    const x = THREE.MathUtils.lerp(caja.min.x, caja.max.x, Math.random());
    const z = THREE.MathUtils.lerp(caja.min.z, caja.max.z, Math.random());
    const yAgua = alturaSuelo(x, z, caja.max.y + 10, 80, aguasMallas);
    if (yAgua === null) continue;
    const ySue = alturaSuelo(x, z, caja.max.y + 10, 80);
    if (ySue !== null && ySue > yAgua - 0.05) continue;     // ahí hay tierra/puente sobre el agua: sin bruma
    const mat = new THREE.SpriteMaterial({ map: texs[Math.floor(Math.random() * texs.length)], rotation: (Math.random() - 0.5) * 0.5, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
    const sp = new THREE.Sprite(mat);
    const ancho = THREE.MathUtils.lerp(cfg.tamano[0], cfg.tamano[1], Math.random());
    sp.scale.set(ancho, ancho * 0.45, 1);
    sp.position.set(x, yAgua + THREE.MathUtils.lerp(cfg.alturaMin, cfg.alturaMax, Math.random()), z);
    brumaGrupo.add(sp);
    brumaSprites.push({ sp, bx: x, bz: z, fase: Math.random() * TAU, mat });
  }
  // Rocío de la cascada: manchas extra sobre el agua al pie de la montaña
  if (cfg.cascada && !cajaCascada.isEmpty()) {
    const cx = (cajaCascada.min.x + cajaCascada.max.x) / 2;
    let extra = 0, int2 = 0;
    while (extra < cfg.cascada && int2++ < 800) {
      const x = cx + (Math.random() - 0.5) * 18;
      const z = cajaCascada.min.z - 8 + Math.random() * 10;
      const yAgua = alturaSuelo(x, z, caja.max.y + 10, 80, aguasMallas);
      if (yAgua === null) continue;
      const ySue = alturaSuelo(x, z, caja.max.y + 10, 80);
      if (ySue !== null && ySue > yAgua - 0.05) continue;
      const mat = new THREE.SpriteMaterial({ map: texs[Math.floor(Math.random() * texs.length)], rotation: (Math.random() - 0.5) * 0.5, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false });
      const sp = new THREE.Sprite(mat);
      const ancho = THREE.MathUtils.lerp(cfg.tamano[0], cfg.tamano[1], Math.random()) * 1.1;
      sp.scale.set(ancho, ancho * 0.5, 1);
      sp.position.set(x, yAgua + THREE.MathUtils.lerp(0.3, 2.2, Math.random()), z);
      brumaGrupo.add(sp);
      brumaSprites.push({ sp, bx: x, bz: z, fase: Math.random() * TAU, mat });
      extra++;
    }
  }
  if (!brumaSprites.length) { console.warn('Bruma: no se encontró agua visible donde ponerla.'); brumaGrupo = null; return; }
  escena.add(brumaGrupo);
  console.log(`Bruma sobre el río: ${brumaSprites.length} manchas`);
}

/** Rayos de luz: planos cruzados con brillo aditivo, alineados con el sol. Los árboles los tapan (hay prueba de profundidad). */
function crearRayos() {
  const cfg = EXTRAS.rayos;
  if (!cfg.activos) return;
  // Textura: se desvanece a los lados y en las puntas
  const W = 64, H = 128, l = document.createElement('canvas');
  l.width = W; l.height = H;
  const x = l.getContext('2d'), img = x.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W - 0.5, v = (j + 0.5) / H;
    const a = Math.exp(-(u * u) / 0.03) * Math.pow(Math.sin(Math.PI * v), 1.4);
    const k = (j * W + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = 255; img.data[k + 3] = Math.round(a * 255);
  }
  x.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(l);
  rayosGrupo = new THREE.Group();
  const c = limites.getCenter(new THREE.Vector3());
  for (let n = 0; n < cfg.cantidad; n++) {
    const ang = Math.random() * TAU, rad = Math.sqrt(Math.random()) * cfg.radio;
    const px = c.x + Math.cos(ang) * rad, pz = c.z + Math.sin(ang) * rad;
    const suelo = alturaSuelo(px, pz, limites.max.y + 20, 80);
    const py = suelo === null ? c.y : suelo;
    const ancho = THREE.MathUtils.lerp(cfg.ancho[0], cfg.ancho[1], Math.random());
    const grupo = new THREE.Group();
    const mats = [];
    for (let k = 0; k < 2; k++) {                          // dos planos en cruz: se ven desde cualquier lado
      const mat = new THREE.MeshBasicMaterial({
        map: tex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
        depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false,
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, cfg.largo), mat);
      m.rotation.y = k * Math.PI / 2;
      m.renderOrder = 2;
      grupo.add(m); mats.push(mat);
    }
    // el centro del rayo queda "hacia el sol" desde el suelo, y su extremo bajo toca el suelo
    grupo.userData.base = new THREE.Vector3(px, py, pz);
    grupo.position.set(px, py, pz).addScaledVector(dirSol, cfg.largo * 0.5 - 1.5);
    rayosGrupo.add(grupo);
    rayosLista.push({ mats, fase: Math.random() * TAU, grupo });
  }
  escena.add(rayosGrupo);
}

/** Cada cuadro: deriva de la bruma y respiración de los rayos (su fuerza base viene del momento del día). */
function actualizarExtras(t) {
  actualizarFugaz(t);
  if (brumaGrupo && brumaGrupo.visible) {
    camara.getWorldPosition(_cab);
    for (const b of brumaSprites) {
      b.sp.position.x = b.bx + Math.sin(t * 0.05 + b.fase) * 2.2 + Math.sin(t * 0.13 + b.fase * 2) * 0.5;
      b.sp.position.z = b.bz + Math.cos(t * 0.04 + b.fase) * 1.6;
      b.mat.color.copy(colorBruma);
      // se desvanece si la cámara se acerca (así nunca se ve el "parche" de cerca)
      const dc = b.sp.position.distanceTo(_cab);
      const cerca = THREE.MathUtils.smoothstep(dc, 3, 11);
      b.mat.opacity = nivelBruma * 0.8 * cerca * (0.6 + 0.4 * Math.sin(t * 0.18 + b.fase));
    }
  }
  if (rayosGrupo && rayosGrupo.visible) {
    for (const r of rayosLista) {
      const o = THREE.MathUtils.clamp(nivelRayos * (0.65 + 0.35 * Math.sin(t * 0.35 + r.fase)), 0, 1) * 0.5;
      r.grupo.position.copy(r.grupo.userData.base).addScaledVector(dirSol, EXTRAS.rayos.largo * 0.5 - 1.5);
      for (const m of r.mats) { m.opacity = o; m.color.copy(colorRayos); }
    }
  }
}


// =====================================================================
//  8. BUCLE (con gafas VR hay que usar setAnimationLoop, no requestAnimationFrame)
// =====================================================================
let tAnterior = 0;
renderer.setAnimationLoop((tMs) => {
  const t = tMs / 1000;
  const dt = Math.min(t - tAnterior, 0.1); // segundos desde el cuadro anterior (con tope)
  tAnterior = t;

  // Reloj de Blender: 24 cuadros por segundo. Empezamos en el cuadro 61 para que las hojas ya estén cayendo.
  const frameBlender = 61 + t * FPS_BLENDER * VELOCIDAD_ANIMACION;
  uAguaFrame.value = frameBlender;                    // el agua se mueve con el número de cuadro (drivers de Blender)
  actualizarHojas(61 + t * FPS_BLENDER * VELOCIDAD_ANIMACION * HOJAS.lentitud, t);   // las hojas con su propio reloj, más lento
  actualizarMotas(t);
  actualizarLuciernagas(t, dt);
  actualizarExtras(t);
  if (mezclador) mezclador.update(dt);                // animaciones del .glb

  if (modo === 'orbita') controles.update();
  if (modo === 'caminar' && mirar.isLocked) actualizarCaminar(dt);
  if (modo === 'vr') actualizarVR(dt);

  // El jugador "se pega" suavemente al suelo (sube y baja por el terreno)
  if (modo !== 'orbita') jugador.position.y += ((ySuelo + (modo === 'vr' ? VR.alturaExtra : 0)) - jugador.position.y) * Math.min(1, 12 * dt);
  if (modo === 'vr') { actualizarMarcador(); actualizarMenuVR(); }

  // El cielo siempre está centrado en tu cabeza, así nunca llegas a su borde
  camara.getWorldPosition(cielo.position);
  estrellas.position.copy(cielo.position);
  astroGrupo.position.copy(cielo.position);
  nubesGrupo.position.copy(cielo.position);
  nubesGrupo.rotation.y += dt * NUBES.velocidad;
  actualizarMomento(dt);

  renderer.render(escena, camara);
});

window.addEventListener('resize', () => {
  camara.aspect = window.innerWidth / window.innerHeight;
  camara.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});