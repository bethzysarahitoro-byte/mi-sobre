// =========================================================
//  Función del servidor (Vercel): busca canciones en Apple Music
//  y lee links de Spotify. Así el celular no tiene que hablar
//  directo con Apple ni con Spotify, solo con nuestra página.
//
//  /api/buscar?q=golden hour          → busca canciones
//  /api/buscar?spotify=https://open.spotify.com/track/...  → nombre de la canción
// =========================================================
module.exports = async (req, res) => {
  const busqueda = String(req.query.q || "").trim().slice(0, 100);
  const linkSpotify = String(req.query.spotify || "").trim();

  try {
    // 1. Link de Spotify: pedimos el nombre de la canción
    if (linkSpotify) {
      if (!/^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?track\/[A-Za-z0-9]+/.test(linkSpotify)) {
        return res.status(400).json({ error: "Ese no es un link de canción de Spotify" });
      }
      const respuesta = await fetch("https://open.spotify.com/oembed?url=" + encodeURIComponent(linkSpotify));
      if (!respuesta.ok) throw new Error("Spotify respondió " + respuesta.status);
      const datos = await respuesta.json();
      res.setHeader("Cache-Control", "s-maxage=86400");
      return res.status(200).json({ title: datos.title });
    }

    // 2. Búsqueda normal en Apple Music
    if (!busqueda) {
      return res.status(400).json({ error: "Falta lo que quieres buscar" });
    }
    const url = "https://itunes.apple.com/search?media=music&entity=song&limit=8&country=mx" +
      "&term=" + encodeURIComponent(busqueda);
    const respuesta = await fetch(url);
    if (!respuesta.ok) throw new Error("Apple respondió " + respuesta.status);
    const datos = await respuesta.json();

    res.setHeader("Cache-Control", "s-maxage=3600");   // guarda la búsqueda una hora
    return res.status(200).json(datos);
  } catch (error) {
    return res.status(502).json({ error: "No se pudo buscar en este momento" });
  }
};
