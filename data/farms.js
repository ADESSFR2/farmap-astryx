// ============================================================================
//  SPOTS DE FARM  —  c'est CE fichier que vous remplissez.
//
//  Une entrée = un item farmable à un endroit de la carte.
//    item  : l'id de l'item (onglet « Catalogue » du site → clic sur un item
//            pour copier son id). Ex: "Ore_Iron", "Ingredient_Hide_Light".
//    zone  : l'id de la zone (voir data/zones.js). Ex: "ironjaw-pass".
//    x, y  : (optionnel) position précise du spot en pixels sur la carte.
//            Sans x/y, le spot est placé au centre de la zone.
//            En mode édition (index.html?edit), un clic sur la carte génère
//            la ligne complète à coller ici.
//    note  : votre courte description (mob, méthode, quantité...).
//
//  Item absent du catalogue ? Donnez directement un nom et une icône :
//    { name: "Croc de loup", icon: "assets/items/mon_icone.png", zone: "...", note: "..." }
// ============================================================================

window.FARMS = [
  // Exemples (retirez les // pour les activer) :
  // { item: "Ore_Iron",              zone: "ironjaw-pass",  x: 985, y: 330, note: "Filons le long de la falaise nord." },
  // { item: "Ingredient_Hide_Light", zone: "golden-valley", note: "Drop sur les sangliers près de Riverbend." },
];
