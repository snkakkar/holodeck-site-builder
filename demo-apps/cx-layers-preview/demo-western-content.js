// Western-wear sample CONTENT layer data. Loaded ONLY by the standalone index.html in demo mode
// (no ?holo token, no CX_LAYER_DATA). Never part of a customer's build.
(function (g) {
  "use strict";
  g.HOLO_CX_SAMPLE_WESTERN = {
    version: 1,
    locale: { id: "es", label: "Español" },
    translations: [
      { source: "The West, Worn Well", target: "El Oeste, bien vestido" },
      { source: "Discover the new arrivals — boots, hats, and denim built for the long haul.", target: "Descubre las novedades: botas, sombreros y mezclilla hechos para durar." },
      { source: "Shop Boots", target: "Ver botas" },
      { source: "Boots built and tested for working days", target: "Botas hechas y probadas para días de trabajo" },
      { source: "Full-grain leather, cushioned insoles and resoleable soles — specs you can check, backed by a clear returns policy.", target: "Cuero de plena flor, plantillas acolchadas y suelas reparables: especificaciones verificables, con una política de devoluciones clara." },
      { source: "See boot specs", target: "Ver especificaciones" },
      { source: "Boots", target: "Botas" },
      { source: "Hats", target: "Sombreros" },
      { source: "Jeans", target: "Jeans" },
      { source: "Apparel", target: "Ropa" },
      { source: "Accessories", target: "Accesorios" },
      { source: "Free Shipping on Orders $75+ · Free Returns to Any Store", target: "Envío gratis en pedidos de $75+ · Devoluciones gratis en cualquier tienda" },
      { source: "Learn more", target: "Más información" },
      { source: "New Arrivals", target: "Novedades" }
    ],
    tone: "Warm, plainspoken, rooted in the West",
    newItem: { name: "Men's Roper Boot", marketingCopy: "Classic roper silhouette, full-grain leather, built for the long haul.", badge: "New" },
    slack: { botName: "ContentfulBot", channel: "cx-content-ops", suggestedPrompts: [
      "Add a new product to the homepage collection as a draft", "What are the top AEO recommendations?",
      "Send rec 1 to Contentful and schedule it", "Run the release now", "Translate the hero to Spanish", "What's pending review?" ] },
    usingTemplate: false
  };
})(window);
