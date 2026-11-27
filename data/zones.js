// ============================================================================
//  ZONES DE LA CARTE
//  Coordonnées en pixels de l'image assets/map.webp (1420 x 1068).
//  Astuce : ouvrez le site avec ?edit dans l'URL (ex: index.html?edit) puis
//  cliquez sur la carte pour obtenir les coordonnées d'un point, ou tracez un
//  nouveau contour de zone point par point.
// ============================================================================

window.MAP = {
  image: "assets/map.webp",
  width: 1420,
  height: 1068,
};

window.ZONES = [
  {
    id: "golden-valley", name: "Golden Valley", levels: "1-5", color: "#e0a63a",
    label: [395, 515],
    poly: [[270,450],[400,475],[470,470],[500,440],[530,430],[545,470],[580,560],[600,590],[560,620],[520,640],[480,670],[400,655],[395,600],[370,545],[270,540],[225,560],[240,500]],
  },
  {
    id: "windy-hills", name: "Windy Hills", levels: "1-10", color: "#5fc4c0",
    label: [305, 865],
    poly: [[145,720],[270,730],[365,705],[370,760],[390,820],[430,890],[440,960],[390,1030],[300,1055],[250,1040],[230,930],[160,820],[130,760]],
  },
  {
    id: "greenwood", name: "Greenwood", levels: "10-15", color: "#4fbf5a",
    label: [485, 802],
    poly: [[365,705],[400,660],[470,660],[480,690],[475,740],[520,775],[600,770],[600,860],[570,900],[470,910],[420,880],[385,800],[370,750]],
  },
  {
    id: "willow-island", name: "Willow Island", levels: "15-20", color: "#8fc46a",
    label: [548, 688],
    poly: [[470,690],[520,640],[580,590],[620,600],[625,660],[605,740],[560,770],[510,775],[475,740]],
  },
  {
    id: "lumina-grove", name: "Lumina Grove", levels: "15-20", color: "#d79ad8",
    label: [130, 548],
    poly: [[30,480],[40,430],[120,430],[130,470],[215,520],[230,560],[228,630],[180,640],[150,600],[60,570],[25,540]],
  },
  {
    id: "foggy-bottom", name: "Foggy Bottom", levels: "20-25", color: "#6f8fe0",
    label: [425, 392],
    poly: [[265,340],[350,310],[470,280],[550,290],[590,340],[580,390],[540,430],[470,470],[400,475],[310,450],[260,400]],
  },
  {
    id: "gravehollow", name: "Gravehollow", levels: "25-30", color: "#5c9a5a",
    label: [695, 233],
    poly: [[545,240],[585,60],[650,15],[710,25],[730,100],[800,160],[820,230],[850,250],[810,365],[820,385],[700,400],[650,410],[600,385],[585,330],[590,300]],
  },
  {
    id: "ironjaw-pass", name: "Ironjaw Pass", levels: "30-35", color: "#d8c95a",
    label: [962, 342],
    poly: [[850,250],[1000,270],[1115,315],[1075,380],[1065,430],[940,435],[860,410],[810,365]],
  },
  {
    id: "stone-wasteland", name: "Stone Wasteland", levels: "35-40", color: "#5d8fd8",
    label: [1225, 408],
    poly: [[1115,315],[1385,335],[1385,500],[1270,510],[1140,490],[1065,430],[1075,380]],
  },
  {
    id: "arenor", name: "Arenor", levels: "Ville", color: "#c0573e",
    label: [322, 621],
    poly: [[230,560],[270,540],[370,545],[395,600],[400,655],[365,705],[270,705],[235,680],[228,630]],
  },
  {
    id: "arenor-fields", name: "Arenor Fields", levels: "Champs", color: "#d9a55a",
    label: [195, 690],
    poly: [[140,650],[180,640],[228,630],[235,680],[270,705],[270,730],[200,740],[145,720]],
  },
  {
    // Zone absente de la carte actuelle : pas de contour, listée dans le panneau.
    id: "fire-island", name: "Fire Island", levels: "40-45", color: "#e2553a",
    label: null,
    poly: null,
  },
];
