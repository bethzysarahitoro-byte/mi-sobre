// =========================================================
//  1. Elementos del HTML
// =========================================================
const $ = (id) => document.getElementById(id);

const vistaSobre    = $("vista-sobre");
const vistaCrear    = $("vista-crear");
const sobre         = $("sobre");
const sello         = $("sello");
const carta         = document.querySelector(".carta");
const lectura       = $("lectura");
const hoja          = $("hoja");
const btnCrearOtro  = $("btn-crear-otro");
const form          = $("form-mensaje");
const btnGenerar    = $("btn-generar");
const errorEnvio    = $("error-envio");
const resultado     = $("resultado");
const btnCopiar     = $("btn-copiar");
const btnCompartir  = $("btn-compartir");
const menuCompartir = $("menu-compartir");
const compartirMas  = $("compartir-mas");

// Extras del formulario
const inputFoto       = $("foto");
const zonaFoto        = $("zona-foto");
const vistaFoto       = $("vista-foto");
const inputAudio      = $("audio");
const opcionesAudio   = $("opciones-audio");
const btnGrabar       = $("btn-grabar");
const vistaAudio      = $("vista-audio");
const previewAudio    = $("preview-audio");
const buscarCancion   = $("buscar-cancion");
const btnBuscar       = $("btn-buscar");
const resultadosLista = $("resultados-cancion");
const buscador        = $("buscador");
const cancionElegida  = $("cancion-elegida");

// Lo que la persona va eligiendo
let medios       = [];     // fotos y videos elegidos: { archivo, tipo, vista }
let archivoAudio = null;
let cancion      = null;   // { audio, titulo, artista, portada }
let sobreListo   = null;   // { texto, enlace }

// La dirección de la página sin "?s=..." ni "#..." al final
const urlBase = location.href.split(/[?#]/)[0];

// =========================================================
//  2. Mensaje cuando no viene ninguno en el enlace
// =========================================================
const mensajePorDefecto = {
  para: "ti",
  mensaje: "Alguien pensó que hoy merecías leer algo bonito.\nAhora te toca a ti: escribe un mensaje y mándaselo a alguien especial.",
  de: ""
};

// =========================================================
//  3. Convertir el mensaje en texto para el link y al revés
// =========================================================
// Base64 "segura para enlaces": cambiamos + y / por - y _ y quitamos los =
function codificar(datos) {
  return btoa(encodeURIComponent(JSON.stringify(datos)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function decodificar(codigo) {
  const base64 = codigo.replace(/-/g, "+").replace(/_/g, "/");
  return JSON.parse(decodeURIComponent(atob(base64)));
}

// Solo aceptamos fotos, videos y audios de nuestra nube
const esArchivoDeLaNube = (url) =>
  typeof url === "string" && url.startsWith("https://res.cloudinary.com/");

// La canción viene de Apple Music: aceptamos solo sus direcciones de audio y portada
const esCancionValida = (c) =>
  c && typeof c.audio === "string" && c.audio.startsWith("https://audio-ssl.itunes.apple.com/");

const esPortadaValida = (url) =>
  typeof url === "string" && /^https:\/\/is\d+-ssl\.mzstatic\.com\//.test(url);

// =========================================================
//  4. Leer el mensaje que viene en el enlace
// =========================================================
// Si el sobre no se puede abrir, mostramos esto en lugar de romper la página
const mensajeNoEncontrado = {
  para: "ti",
  mensaje: "No pudimos abrir este sobre 😔\nPídele a quien te lo mandó que te comparta el link otra vez.",
  de: ""
};

// Los links nuevos son cortos: mi-sobre.vercel.app/?s=CODIGO
// El código es el nombre del archivo donde guardamos la carta en Cloudinary.
async function obtenerMensaje() {
  const codigoCorto = new URLSearchParams(location.search).get("s");

  if (codigoCorto) {
    if (!/^[a-z0-9]{10,40}$/i.test(codigoCorto)) return mensajeNoEncontrado;
    try {
      const respuesta = await fetch(
        "https://res.cloudinary.com/" + CONFIG.cloudinary.cloudName + "/raw/upload/" + codigoCorto + ".json"
      );
      if (!respuesta.ok) throw new Error();
      return await respuesta.json();
    } catch (error) {
      return mensajeNoEncontrado;
    }
  }

  // Links viejos (largos): la carta viene escondida después del #
  const codigo = location.hash.slice(1);
  if (!codigo) return mensajePorDefecto;

  try {
    return decodificar(codigo);
  } catch (error) {
    return mensajeNoEncontrado;
  }
}

// =========================================================
//  5. Poner el mensaje en el sobre y en la hoja grande
// =========================================================
let datosRecibidos = mensajePorDefecto;   // se llena al cargar (ver el final del archivo)

function llenarSobre(datos) {
  const para    = datos.para || "ti";
  const mensaje = datos.mensaje || "";
  const firma   = datos.de ? "— " + datos.de : "";

  // La carta pequeña que sale del sobre
  $("carta-mensaje").textContent = mensaje;
  $("carta-de").textContent      = firma;

  // La hoja grande
  $("hoja-para").textContent    = "Para " + para + ":";
  $("hoja-mensaje").textContent = mensaje;
  $("hoja-de").textContent      = firma;

  // Fotos y videos (los sobres viejos traían una sola "foto")
  let lista = Array.isArray(datos.medios) ? datos.medios : [];
  if (lista.length === 0 && datos.foto) lista = [{ tipo: "foto", url: datos.foto }];
  lista = lista.filter((m) => m && esArchivoDeLaNube(m.url)).slice(0, MAX_MEDIOS);
  if (lista.length > 0) mostrarGaleria(lista);

  if (esArchivoDeLaNube(datos.audio)) {
    construirNotaDeVoz(datos.audio);
  }
}

// ---------- Nota de voz: reproductor propio con forma de onda ----------
function construirNotaDeVoz(url) {
  const nota = $("hoja-audio");
  // Cloudinary la convierte a MP3: así se escucha en cualquier celular
  nota.src = url.replace(/\.[a-z0-9]+$/i, ".mp3");

  const caja = $("reproductor-nota");
  caja.innerHTML = "";

  const boton = document.createElement("button");
  boton.type = "button";
  boton.className = "btn-nota";
  boton.setAttribute("aria-label", "Reproducir la nota de voz");
  boton.textContent = "▶";

  // Barritas de la onda (siempre las mismas para el mismo audio)
  const onda = document.createElement("div");
  onda.className = "onda";
  let semilla = [...url].reduce((suma, letra) => suma + letra.charCodeAt(0), 0);
  const azar = () => ((semilla = (semilla * 9301 + 49297) % 233280) / 233280);
  const barras = [];
  for (let i = 0; i < 34; i++) {
    const barra = document.createElement("span");
    barra.style.height = Math.round(25 + azar() * 75) + "%";
    onda.appendChild(barra);
    barras.push(barra);
  }

  const tiempo = document.createElement("span");
  tiempo.className = "tiempo-nota";
  tiempo.textContent = "0:00";

  // En medio: la etiqueta y la onda (igual que el nombre en el widget de la canción)
  const centro = document.createElement("div");
  centro.className = "centro-nota";
  const etiqueta = document.createElement("span");
  etiqueta.className = "etiqueta-cancion";
  etiqueta.textContent = "Nota de voz";
  centro.append(etiqueta, onda);

  caja.append(boton, centro, tiempo);

  const formato = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");

  boton.addEventListener("click", () => {
    if (nota.paused) nota.play();
    else nota.pause();
  });

  // Tocar la onda adelanta o regresa la nota
  onda.addEventListener("click", (e) => {
    if (!isFinite(nota.duration)) return;
    const caja = onda.getBoundingClientRect();
    nota.currentTime = ((e.clientX - caja.left) / caja.width) * nota.duration;
  });

  nota.addEventListener("loadedmetadata", () => {
    if (isFinite(nota.duration)) tiempo.textContent = formato(nota.duration);
  });

  nota.addEventListener("timeupdate", () => {
    const avance = isFinite(nota.duration) ? nota.currentTime / nota.duration : 0;
    barras.forEach((barra, i) => barra.classList.toggle("reproducida", i / barras.length < avance));
    tiempo.textContent = formato(nota.currentTime);
  });

  // Mientras suena la nota, la música baja y se queda de fondo
  nota.addEventListener("play", () => {
    caja.classList.add("reproduciendo");
    boton.textContent = "❚❚";
    volumenMusica(0.12, 0.6);
  });

  const alTerminar = () => {
    caja.classList.remove("reproduciendo");
    boton.textContent = "▶";
    volumenMusica(1, 1.5);   // la música regresa poco a poco
  };
  nota.addEventListener("pause", alTerminar);
  nota.addEventListener("ended", () => {
    barras.forEach((barra) => barra.classList.remove("reproducida"));
    if (isFinite(nota.duration)) tiempo.textContent = formato(nota.duration);
  });

  $("hoja-nota").classList.remove("oculto");
  $("hoja-escuchar").classList.remove("oculto");
  hoja.classList.add("con-extras");
}

// Arma las fotos y videos dentro de la hoja, como instantáneas pegadas
function mostrarGaleria(lista) {
  const galeria = $("hoja-galeria");
  galeria.innerHTML = "";
  galeria.classList.toggle("una-sola", lista.length === 1);
  // Con 3 o 5 fotos, la primera va grande arriba para que no quede un hueco
  galeria.classList.toggle("impar", lista.length > 1 && lista.length % 2 === 1);

  lista.forEach((medio) => {
    const marco = document.createElement("figure");
    marco.className = "instantanea";

    if (medio.tipo === "video") {
      const video = document.createElement("video");
      video.src = urlDeVideo(medio.url) + "#t=0.1";   // muestra el primer cuadro
      video.controls = true;
      video.playsInline = true;
      video.preload = "metadata";
      marco.appendChild(video);
    } else {
      const img = document.createElement("img");
      img.src = medio.url.replace("/upload/", "/upload/f_auto,q_auto/");
      img.alt = "Foto de la carta";
      img.loading = "lazy";
      marco.appendChild(img);
    }
    galeria.appendChild(marco);
  });

  $("hoja-recuerdos").classList.remove("oculto");
  hoja.classList.add("con-extras");
}

// Cloudinary convierte el video a MP4 (para que se vea en cualquier celular),
// solo cambiando la dirección
const urlDeVideo = (url) =>
  url.replace("/upload/", "/upload/q_auto/").replace(/\.[a-z0-9]+$/i, ".mp4");

const MAX_MEDIOS = 6;


// ---------- La canción: audio de Apple Music, listo para sonar al abrir ----------
const musica = new Audio();
musica.crossOrigin = "anonymous";   // necesario para poder controlar su volumen
musica.loop = true;          // el fragmento se repite mientras leen la carta
musica.preload = "auto";

// En iPhone el volumen de un audio no se puede cambiar directamente,
// así que pasamos la música por un "control de volumen" de Web Audio
let contextoAudio = null;
let gananciaMusica = null;

function prepararControlDeVolumen() {
  if (!contextoAudio) {
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    contextoAudio = new Contexto();
    const fuente = contextoAudio.createMediaElementSource(musica);
    gananciaMusica = contextoAudio.createGain();
    fuente.connect(gananciaMusica).connect(contextoAudio.destination);
  }
  if (contextoAudio.state === "suspended") contextoAudio.resume();
}

// Sube o baja el volumen de la música poco a poco
function volumenMusica(objetivo, segundos) {
  if (gananciaMusica) {
    const ahora = contextoAudio.currentTime;
    const g = gananciaMusica.gain;
    g.cancelScheduledValues(ahora);
    g.setValueAtTime(g.value, ahora);
    g.linearRampToValueAtTime(objetivo, ahora + segundos);
  } else {
    musica.volume = objetivo;
  }
}
let tarjetaCancion = null;
let etiquetaCancion = null;

// Si el navegador no deja que la música empiece sola, el vinilo lo avisa
function avisarQueToquen() {
  if (!tarjetaCancion || !musica.paused) return;
  tarjetaCancion.classList.add("esperando");
  etiquetaCancion.textContent = "Toca ▶ para escuchar";
}

function prepararCancion(datos) {
  if (!esCancionValida(datos.cancion)) return;
  musica.src = datos.cancion.audio;

  const contenedor = $("hoja-cancion");
  contenedor.innerHTML = "";

  // Widget: vinilo que gira + nombre + artista + botón de pausa
  tarjetaCancion = document.createElement("div");
  tarjetaCancion.className = "tarjeta-cancion";

  // El vinilo: disco negro con la portada como etiqueta del centro
  const vinilo = document.createElement("div");
  vinilo.className = "vinilo";
  const portada = document.createElement("img");
  portada.className = "etiqueta-vinilo";
  portada.alt = "";
  if (esPortadaValida(datos.cancion.portada)) portada.src = datos.cancion.portada;
  vinilo.appendChild(portada);

  const info = document.createElement("div");
  info.className = "info-cancion";
  const etiqueta = document.createElement("span");
  etiqueta.className = "etiqueta-cancion";
  etiqueta.textContent = "Sonando para ti";
  etiquetaCancion = etiqueta;
  const nombre = document.createElement("p");
  nombre.className = "cancion-nombre";
  nombre.textContent = datos.cancion.titulo || "Una canción para ti";
  const artista = document.createElement("p");
  artista.className = "cancion-artista";
  artista.textContent = datos.cancion.artista || "";
  info.append(etiqueta, nombre, artista);

  const pausa = document.createElement("button");
  pausa.type = "button";
  pausa.className = "btn-pausa";
  pausa.setAttribute("aria-label", "Pausar o reanudar la canción");
  pausa.textContent = "❚❚";
  pausa.addEventListener("click", () => {
    if (musica.paused) reproducirCancion();
    else musica.pause();
  });

  tarjetaCancion.append(vinilo, info, pausa);
  contenedor.appendChild(tarjetaCancion);

  contenedor.classList.remove("oculto");
  $("hoja-escuchar").classList.remove("oculto");
  hoja.classList.add("con-extras");

  // El ecualizador y el botón cambian según si suena o no
  musica.addEventListener("play", () => {
    tarjetaCancion.classList.add("sonando");
    tarjetaCancion.classList.remove("esperando");
    etiqueta.textContent = "Sonando para ti";
    pausa.textContent = "❚❚";
  });
  musica.addEventListener("pause", () => {
    tarjetaCancion.classList.remove("sonando");
    pausa.textContent = "▶";
  });
}

// La música entra suavecito (sube el volumen poco a poco)
function reproducirCancion() {
  if (!musica.src) return;
  prepararControlDeVolumen();
  volumenMusica(0, 0.01);
  const notaSonando = !$("hoja-audio").paused;
  musica.play().then(() => {
    volumenMusica(notaSonando ? 0.12 : 1, 2);
  }).catch(avisarQueToquen);   // el navegador no dejó: el vinilo invita a tocar
}


// =========================================================
//  6. Abrir el sobre
// =========================================================
sello.addEventListener("click", () => {
  sobre.classList.add("abierto");
  reproducirCancion();   // la música empieza al romper el sello
});

// Cuando la carta termina de salir: el sobre se va al fondo y aparece la hoja
carta.addEventListener("transitionend", (evento) => {
  if (evento.propertyName === "transform" && sobre.classList.contains("abierto")) {
    vistaSobre.classList.add("leyendo");
    lectura.classList.add("visible");
    lectura.scrollTop = 0;   // la carta siempre se ve desde el inicio

    // Si el navegador no dejó que sonara sola, mostramos un botón para darle play
    if (esCancionValida(datosRecibidos.cancion) && musica.paused) {
      avisarQueToquen();
    }
  }
});

// Cuando la hoja termina de crecer, aparece el botón
hoja.addEventListener("animationend", (evento) => {
  if (evento.animationName === "crecer") {
    const posicion = lectura.scrollTop;
    btnCrearOtro.classList.remove("oculto");
    lectura.scrollTop = posicion;   // que aparecer el botón no mueva la carta
  }
});

// =========================================================
//  7. Ir a escribir uno propio
// =========================================================
btnCrearOtro.addEventListener("click", () => {
  // Detenemos la música y el audio de la carta
  musica.pause();
  $("hoja-audio").pause();

  history.replaceState(null, "", urlBase);   // quita el mensaje de la URL
  vistaSobre.classList.add("oculto");
  vistaCrear.classList.remove("oculto");
});

// =========================================================
//  8. Foto
// =========================================================
const LIMITE_VIDEO = 100 * 1024 * 1024;   // 100 MB

inputFoto.addEventListener("change", () => {
  agregarMedios(inputFoto.files);
  inputFoto.value = "";   // para poder volver a elegir el mismo archivo
});

function agregarMedios(archivos) {
  ocultarError();

  for (const archivo of archivos) {
    // Solo fotos y videos (al arrastrar podrían venir otros archivos)
    if (!archivo.type.startsWith("image/") && !archivo.type.startsWith("video/")) continue;

    if (medios.length >= MAX_MEDIOS) {
      mostrarError("Puedes agregar hasta " + MAX_MEDIOS + " fotos o videos.");
      break;
    }

    const tipo = archivo.type.startsWith("video/") ? "video" : "foto";
    if (tipo === "video" && archivo.size > LIMITE_VIDEO) {
      mostrarError("«" + archivo.name + "» pesa más de 100 MB. Prueba con un video más corto.");
      continue;
    }

    medios.push({ archivo, tipo, vista: URL.createObjectURL(archivo) });
  }

  dibujarMiniaturas();
}

// En la computadora: arrastrar fotos y videos desde la app Fotos (o el escritorio)
const zonaArrastre = zonaFoto.parentElement;

["dragenter", "dragover"].forEach((evento) => {
  zonaArrastre.addEventListener(evento, (e) => {
    e.preventDefault();
    zonaArrastre.classList.add("arrastrando");
  });
});

["dragleave", "drop"].forEach((evento) => {
  zonaArrastre.addEventListener(evento, (e) => {
    e.preventDefault();
    if (evento === "dragleave" && zonaArrastre.contains(e.relatedTarget)) return;
    zonaArrastre.classList.remove("arrastrando");
  });
});

zonaArrastre.addEventListener("drop", (e) => {
  if (e.dataTransfer.files.length > 0) agregarMedios(e.dataTransfer.files);
});

// En la computadora mostramos la pista de arrastrar; en el celular no hace falta
const esComputadora = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

// Muestra las miniaturas de lo que se eligió, cada una con su botón para quitarla
function dibujarMiniaturas() {
  vistaFoto.innerHTML = "";

  medios.forEach((medio, posicion) => {
    const caja = document.createElement("div");
    caja.className = "miniatura";

    if (medio.tipo === "video") {
      const video = document.createElement("video");
      video.src = medio.vista + "#t=0.1";   // muestra el primer cuadro
      video.muted = true;
      video.playsInline = true;
      video.preload = "metadata";
      caja.appendChild(video);

      const marca = document.createElement("span");
      marca.className = "marca-video";
      marca.textContent = "▶";
      caja.appendChild(marca);
    } else {
      const img = document.createElement("img");
      img.src = medio.vista;
      img.alt = "";
      // Las fotos HEIC del iPhone no se ven en todos los navegadores, pero sí se suben bien
      img.addEventListener("error", () => {
        img.remove();
        caja.classList.add("sin-vista");
        caja.dataset.nombre = medio.archivo.name;
      });
      caja.appendChild(img);
    }

    const quitar = document.createElement("button");
    quitar.type = "button";
    quitar.className = "quitar-miniatura";
    quitar.setAttribute("aria-label", "Quitar");
    quitar.textContent = "×";
    quitar.addEventListener("click", () => {
      URL.revokeObjectURL(medio.vista);
      medios.splice(posicion, 1);
      dibujarMiniaturas();
    });
    caja.appendChild(quitar);

    vistaFoto.appendChild(caja);
  });

  vistaFoto.classList.toggle("oculto", medios.length === 0);
  zonaFoto.classList.toggle("oculto", medios.length >= MAX_MEDIOS);
  zonaFoto.textContent = medios.length === 0
    ? "＋ Agregar fotos o videos"
    : "＋ Agregar más (" + medios.length + " de " + MAX_MEDIOS + ")";

  if (esComputadora) {
    const pista = document.createElement("small");
    pista.className = "pista-arrastre";
    pista.textContent = "o arrástralos aquí desde la app Fotos";
    zonaFoto.appendChild(pista);
  }
}

dibujarMiniaturas();   // pone el texto inicial del botón

// Hacemos la foto más ligera antes de subirla (máximo 1600 px)
async function comprimirImagen(archivo) {
  try {
    const imagen = await createImageBitmap(archivo);
    const escala = Math.min(1, 1600 / Math.max(imagen.width, imagen.height));
    const lienzo = document.createElement("canvas");
    lienzo.width  = Math.round(imagen.width * escala);
    lienzo.height = Math.round(imagen.height * escala);
    lienzo.getContext("2d").drawImage(imagen, 0, 0, lienzo.width, lienzo.height);

    const blob = await new Promise((listo) => lienzo.toBlob(listo, "image/jpeg", 0.85));
    return blob ? new File([blob], "foto.jpg", { type: "image/jpeg" }) : archivo;
  } catch (error) {
    return archivo;   // si algo falla, subimos la original
  }
}

// =========================================================
//  9. Audio: subir un archivo o grabar una nota de voz
// =========================================================
const LIMITE_AUDIO = 10 * 1024 * 1024;   // 10 MB

function mostrarAudio(archivo) {
  if (archivo.size > LIMITE_AUDIO) {
    mostrarError("El audio pesa más de 10 MB. Prueba con uno más corto.");
    return;
  }
  ocultarError();
  archivoAudio = archivo;
  previewAudio.src = URL.createObjectURL(archivo);
  vistaAudio.classList.remove("oculto");
  opcionesAudio.classList.add("oculto");
}

inputAudio.addEventListener("change", () => {
  if (inputAudio.files[0]) mostrarAudio(inputAudio.files[0]);
});

$("quitar-audio").addEventListener("click", () => {
  archivoAudio = null;
  inputAudio.value = "";
  previewAudio.pause();
  vistaAudio.classList.add("oculto");
  opcionesAudio.classList.remove("oculto");
});

// Grabar con el micrófono
let grabadora = null;
let reloj = null;

if (!navigator.mediaDevices || !window.MediaRecorder) {
  btnGrabar.classList.add("oculto");   // el navegador no permite grabar
}

btnGrabar.addEventListener("click", async () => {
  // Si ya está grabando, este clic la detiene
  if (grabadora && grabadora.state === "recording") {
    grabadora.stop();
    return;
  }

  try {
    const microfono = await navigator.mediaDevices.getUserMedia({ audio: true });
    const trozos = [];
    grabadora = new MediaRecorder(microfono);

    grabadora.addEventListener("dataavailable", (e) => trozos.push(e.data));
    grabadora.addEventListener("stop", () => {
      clearInterval(reloj);
      microfono.getTracks().forEach((pista) => pista.stop());
      btnGrabar.classList.remove("grabando");
      btnGrabar.textContent = "● Grabar nota de voz";

      const tipo = grabadora.mimeType || "audio/webm";
      const extension = tipo.includes("mp4") ? "m4a" : "webm";
      mostrarAudio(new File([new Blob(trozos, { type: tipo })], "nota-de-voz." + extension, { type: tipo }));
    });

    grabadora.start();
    btnGrabar.classList.add("grabando");

    // Contador de segundos; se detiene solo al minuto
    let segundos = 0;
    btnGrabar.textContent = "■ Detener (0:00)";
    reloj = setInterval(() => {
      segundos++;
      btnGrabar.textContent = "■ Detener (0:" + String(segundos).padStart(2, "0") + ")";
      if (segundos >= 60) grabadora.stop();
    }, 1000);
  } catch (error) {
    mostrarError("No se pudo usar el micrófono. Revisa que le hayas dado permiso al navegador.");
  }
});

// =========================================================
//  10. Buscar canciones en Apple Music
// =========================================================
const vistaPrevia = new Audio();   // para escuchar la canción antes de elegirla
vistaPrevia.crossOrigin = "anonymous";

function mostrarAvisoResultados(texto) {
  resultadosLista.innerHTML = "";
  const aviso = document.createElement("li");
  aviso.className = "resultados-aviso";
  aviso.textContent = texto;
  resultadosLista.appendChild(aviso);
  resultadosLista.classList.remove("oculto");
}

const esLinkDeSpotify = (texto) => /open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\//.test(texto);

// Portada más grande que la que manda Apple (100 px → 300 px)
const portadaGrande = (url) => url.replace(/\/\d+x\d+bb\./, "/300x300bb.");

// Primero preguntamos a nuestro servidor de Vercel (funciona en cualquier celular);
// si no existe (por ejemplo, en Live Server), vamos directo al servicio.
async function pedirAlServidor(parametros, urlDirecta) {
  try {
    const respuesta = await fetch("/api/buscar?" + parametros);
    if (respuesta.ok) return await respuesta.json();
  } catch (error) {
    // seguimos con el plan B
  }
  const respuesta = await fetch(urlDirecta);
  if (!respuesta.ok) throw new Error("Sin respuesta");
  return await respuesta.json();
}

// El buscador entiende un nombre o un link de Spotify
async function buscarMusica() {
  const texto = buscarCancion.value.trim();
  if (!texto) return;

  // Link de Spotify: leemos el nombre de la canción y la buscamos
  if (esLinkDeSpotify(texto)) {
    mostrarAvisoResultados("Leyendo la canción de Spotify…");
    try {
      const datos = await pedirAlServidor(
        "spotify=" + encodeURIComponent(texto),
        "https://open.spotify.com/oembed?url=" + encodeURIComponent(texto)
      );
      buscarCancion.value = datos.title;
      await buscarEnApple(datos.title, "Encontré «" + datos.title + "» de Spotify. Elige la tuya:");
    } catch (error) {
      mostrarAvisoResultados("No pude leer ese link de Spotify. Prueba escribiendo el nombre de la canción.");
    }
    return;
  }

  await buscarEnApple(texto);
}

async function buscarEnApple(busqueda, encabezado) {
  mostrarAvisoResultados("Buscando…");

  try {
    const datos = await pedirAlServidor(
      "q=" + encodeURIComponent(busqueda),
      "https://itunes.apple.com/search?media=music&entity=song&limit=8&country=mx" +
        "&term=" + encodeURIComponent(busqueda)
    );

    // Solo canciones que tengan fragmento para escuchar
    const canciones = (datos.results || []).filter((c) => c.previewUrl);
    if (canciones.length === 0) {
      mostrarAvisoResultados("No encontré canciones con esa búsqueda.");
      return;
    }

    resultadosLista.innerHTML = "";
    if (encabezado) {
      const aviso = document.createElement("li");
      aviso.className = "resultados-aviso";
      aviso.textContent = encabezado;
      resultadosLista.appendChild(aviso);
    }

    canciones.forEach((c) => {
      const opcion = {
        audio: c.previewUrl,
        titulo: c.trackName,
        artista: c.artistName,
        portada: portadaGrande(c.artworkUrl100)
      };

      const fila = document.createElement("li");
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "resultado";

      const img = document.createElement("img");
      img.src = c.artworkUrl100;
      img.alt = "";

      const textos = document.createElement("span");
      const titulo = document.createElement("strong");
      titulo.textContent = opcion.titulo;
      const artista = document.createElement("small");
      artista.textContent = opcion.artista;
      textos.append(titulo, artista);

      boton.append(img, textos);
      boton.addEventListener("click", () => elegirCancion(opcion));
      fila.appendChild(boton);
      resultadosLista.appendChild(fila);
    });
  } catch (error) {
    mostrarAvisoResultados("No se pudo buscar. Revisa tu conexión a internet.");
  }
}

function elegirCancion(opcion) {
  cancion = opcion;
  $("cancion-miniatura").src = opcion.portada;
  $("cancion-titulo").textContent = opcion.titulo + " — " + opcion.artista;
  $("btn-escuchar-previa").textContent = "▶";
  cancionElegida.classList.remove("oculto");
  resultadosLista.classList.add("oculto");
  buscador.classList.add("oculto");
}

// Escuchar el fragmento antes de mandar el sobre
$("btn-escuchar-previa").addEventListener("click", () => {
  if (!cancion) return;
  if (vistaPrevia.paused || vistaPrevia.src !== cancion.audio) {
    vistaPrevia.src = cancion.audio;
    vistaPrevia.play();
    $("btn-escuchar-previa").textContent = "❚❚";
  } else {
    vistaPrevia.pause();
    $("btn-escuchar-previa").textContent = "▶";
  }
});

vistaPrevia.addEventListener("ended", () => {
  $("btn-escuchar-previa").textContent = "▶";
});

btnBuscar.addEventListener("click", buscarMusica);

// Enter en el buscador busca (en vez de enviar el formulario)
buscarCancion.addEventListener("keydown", (evento) => {
  if (evento.key === "Enter") {
    evento.preventDefault();
    buscarMusica();
  }
});

$("quitar-cancion").addEventListener("click", () => {
  cancion = null;
  vistaPrevia.pause();
  cancionElegida.classList.add("oculto");
  buscador.classList.remove("oculto");
  buscarCancion.focus();
});

// =========================================================
//  11. Subir archivos a la nube (Cloudinary)
// =========================================================
const nubeConfigurada = () =>
  Boolean(CONFIG.cloudinary.cloudName && CONFIG.cloudinary.uploadPreset);

async function subirArchivo(archivo) {
  const paquete = new FormData();
  paquete.append("file", archivo);
  paquete.append("upload_preset", CONFIG.cloudinary.uploadPreset);

  const respuesta = await fetch(
    "https://api.cloudinary.com/v1_1/" + CONFIG.cloudinary.cloudName + "/auto/upload",
    { method: "POST", body: paquete }
  );

  if (!respuesta.ok) throw new Error("No se pudo subir el archivo a la nube.");
  const datos = await respuesta.json();
  return datos.secure_url;
}

// Sube la carta como un archivo pequeño (.json) y regresa su código corto
async function guardarCarta(datos) {
  const archivo = new File([JSON.stringify(datos)], "sobre.json", { type: "application/json" });
  const paquete = new FormData();
  paquete.append("file", archivo);
  paquete.append("upload_preset", CONFIG.cloudinary.uploadPreset);

  const respuesta = await fetch(
    "https://api.cloudinary.com/v1_1/" + CONFIG.cloudinary.cloudName + "/raw/upload",
    { method: "POST", body: paquete }
  );
  if (!respuesta.ok) throw new Error("No se pudo guardar la carta.");
  const resultado = await respuesta.json();
  return resultado.public_id.replace(/\.json$/, "");   // ej. "j4f4avkj6ouqlhwoeync"
}

function mostrarError(texto) {
  errorEnvio.textContent = texto;
  errorEnvio.classList.remove("oculto");
}

function ocultarError() {
  errorEnvio.classList.add("oculto");
}

// =========================================================
//  12. Preparar el sobre para enviarlo
// =========================================================
form.addEventListener("submit", async (evento) => {
  evento.preventDefault();   // evita que la página se recargue
  ocultarError();

  const hayArchivos = medios.length > 0 || archivoAudio;
  if (!nubeConfigurada()) {
    mostrarError("Falta poner tus datos de Cloudinary en config.js para poder subir fotos, videos y audios.");
    return;
  }

  vistaPrevia.pause();
  btnGenerar.disabled = true;
  btnGenerar.textContent = hayArchivos ? "Subiendo…" : "Preparando…";

  try {
    // Subimos fotos, videos y audio al mismo tiempo, contando cuántos van
    const total = medios.length + (archivoAudio ? 1 : 0);
    let listos = 0;
    const avance = (url) => {
      listos++;
      btnGenerar.textContent = "Subiendo " + listos + " de " + total + "…";
      return url;
    };

    const [mediosSubidos, urlAudio] = await Promise.all([
      Promise.all(medios.map(async (medio) => {
        const archivo = medio.tipo === "foto" ? await comprimirImagen(medio.archivo) : medio.archivo;
        const url = avance(await subirArchivo(archivo));
        return { tipo: medio.tipo, url };
      })),
      archivoAudio ? subirArchivo(archivoAudio).then(avance) : null
    ]);

    const datos = {
      para:    $("para").value.trim(),
      mensaje: $("mensaje").value.trim(),
      de:      $("de").value.trim()
    };
    if (mediosSubidos.length > 0) datos.medios = mediosSubidos;
    if (urlAudio) datos.audio = urlAudio;
    if (cancion)  datos.cancion = {
      audio: cancion.audio,
      titulo: cancion.titulo,
      artista: cancion.artista,
      portada: cancion.portada
    };

    // Guardamos la carta en la nube y el link solo lleva su código
    btnGenerar.textContent = "Guardando tu carta…";
    const codigo = await guardarCarta(datos);
    const enlaceSobre = urlBase + "?s=" + codigo;
    const quien = datos.de ? datos.de + " te" : "Alguien te";
    const texto = quien + " mandó un sobre 💌 Ábrelo aquí:";

    sobreListo = { texto, enlace: enlaceSobre };
    prepararOpciones(texto, enlaceSobre);

    btnCopiar.textContent = "Copiar link";
    cerrarMenu();
    resultado.classList.remove("oculto");
    resultado.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (error) {
    mostrarError("Algo falló al guardar tu sobre. Revisa tu conexión e inténtalo otra vez.");
  } finally {
    btnGenerar.disabled = false;
    btnGenerar.textContent = "Generar sobre";
  }
});

// =========================================================
//  13. Copiar el link con un clic
// =========================================================
btnCopiar.addEventListener("click", async () => {
  if (!sobreListo) return;

  try {
    await navigator.clipboard.writeText(sobreListo.enlace);
  } catch (error) {
    // Plan B para navegadores que no permiten la forma moderna
    const temporal = document.createElement("textarea");
    temporal.value = sobreListo.enlace;
    document.body.appendChild(temporal);
    temporal.select();
    document.execCommand("copy");
    temporal.remove();
  }

  btnCopiar.textContent = "¡Link copiado! ✓";
  setTimeout(() => {
    btnCopiar.textContent = "Copiar link";
  }, 2500);
});

// =========================================================
//  14. Menú de compartir
// =========================================================
// Cada opción es un enlace especial que abre la app con el mensaje ya escrito
function prepararOpciones(texto, enlace) {
  const completo = encodeURIComponent(texto + " " + enlace);

  $("compartir-whatsapp").href = "https://wa.me/?text=" + completo;
  $("compartir-mensajes").href = "sms:?&body=" + completo;
  $("compartir-correo").href =
    "mailto:?subject=" + encodeURIComponent("Te mandaron un sobre 💌") + "&body=" + completo;

  // "Más opciones" solo aparece en celulares que tienen menú de compartir
  if (navigator.share) {
    compartirMas.classList.remove("oculto");
  }
}

function cerrarMenu() {
  menuCompartir.classList.add("oculto");
  btnCompartir.setAttribute("aria-expanded", "false");
}

btnCompartir.addEventListener("click", () => {
  const estaAbierto = !menuCompartir.classList.contains("oculto");
  if (estaAbierto) {
    cerrarMenu();
  } else {
    menuCompartir.classList.remove("oculto");
    btnCompartir.setAttribute("aria-expanded", "true");
  }
});

// Al elegir una opción, el menú se cierra
menuCompartir.addEventListener("click", (evento) => {
  if (evento.target.closest("a")) cerrarMenu();
});

// "Más opciones": el menú de compartir del celular
compartirMas.addEventListener("click", async () => {
  if (!sobreListo) return;
  try {
    await navigator.share({ title: "Un sobre para ti", text: sobreListo.texto, url: sobreListo.enlace });
  } catch (error) {
    // La persona cerró el menú sin compartir; no pasa nada
  }
  cerrarMenu();
});

// Si das clic fuera del menú, se cierra
document.addEventListener("click", (evento) => {
  if (!menuCompartir.contains(evento.target) && evento.target !== btnCompartir) {
    cerrarMenu();
  }
});

// Si pegas otro enlace en la misma pestaña, recarga para mostrar ese sobre
window.addEventListener("hashchange", () => location.reload());

// =========================================================
//  Al abrir la página: cargar la carta antes de dejar abrir el sobre
// =========================================================
async function iniciarSobre() {
  const instruccion = document.querySelector(".instruccion");
  const textoInstruccion = instruccion.textContent;
  sello.disabled = true;
  instruccion.textContent = "Cargando tu carta…";

  datosRecibidos = await obtenerMensaje();
  llenarSobre(datosRecibidos);
  prepararCancion(datosRecibidos);

  sello.disabled = false;
  instruccion.textContent = textoInstruccion;
}

iniciarSobre();
