/**
 * CartesTheorie.gs — Albums des modules « Le matériel » (app "mat") et « Logiciels et systèmes » (app "log").
 *
 * Même principe que Cartes.gs : une carte = un morceau de matière (recto, verso, exemple animé) et un défi
 * corrigé par le serveur (TheorieEngine). Réussir le défi rend la carte SHINY.
 * Exemple animé : { schema (chemin depuis la racine du site), allumer (sélecteur), etapes [textes], legende }.
 * Défi : { consigne, taches } — mêmes activités que les exercices (qcm, classer, associer, ordonner, nombre, etiqueter),
 * schémas relatifs au dossier contenu du module. Aucune réponse de formatif ou de sommatif ici (fichier public),
 * aucun nom réel de marque, de logiciel ou de système.
 * À charger APRÈS Cartes.gs (complète SERIES_CARTES, CARTES et MODULES_TOUJOURS_OUVERTS).
 */
MODULES_TOUJOURS_OUVERTS.push("mat-01", "log-01");

function tQcm_(consigne, choix, bonnes) { return { type: "qcm", consigne: consigne, choix: choix, bonnes: bonnes }; }
function tClasser_(consigne, categories, paires) {
  return { type: "classer", consigne: consigne, categories: categories, elements: paires.map(function (p) { return p[0]; }), solution: paires.map(function (p) { return p[1]; }) };
}
function tAssocier_(consigne, paires) {
  return { type: "associer", consigne: consigne, gauche: paires.map(function (p) { return p[0]; }), droite: paires.map(function (p) { return p[1]; }), paires: paires.map(function (p, i) { return i; }) };
}
function tOrdonner_(consigne, bonOrdre, affichage) {
  var elements = affichage.map(function (i) { return bonOrdre[i]; });
  return { type: "ordonner", consigne: consigne, elements: elements, ordre: bonOrdre.map(function (x) { return elements.indexOf(x); }) };
}
function tNombre_(consigne, attendu, unite) { return { type: "nombre", consigne: consigne, attendu: attendu, unite: unite || "" }; }
function defiTheorie_(consigne, taches) {
  return { consigne: consigne, taches: taches.map(function (t, i) { t.id = t.id || "d" + (i + 1); t.points = t.points || 1; return t; }) };
}
var MEDIAS_MAT_ = "modules/materiel/contenu/medias/";
var MEDIAS_LOG_ = "modules/logiciels/contenu/medias/";

// ============================================================================ Le matériel (app "mat")
SERIES_CARTES.push(
  { id: "mat-ordinateur", app: "mat", module: "mat-01", nom: "L'ordinateur", icone: "🖥️", legendaire: "mat-geant-1945" },
  { id: "mat-unites", app: "mat", module: "mat-02", nom: "Les unités", icone: "📏", legendaire: "mat-disque-1956" },
  { id: "mat-boitier", app: "mat", module: "mat-03", nom: "Dans le boîtier", icone: "🔧", legendaire: "mat-puce-1971" },
  { id: "mat-peripheriques", app: "mat", module: "mat-04", nom: "Périphériques et prises", icone: "🔌", legendaire: "mat-souris-1968" }
);
CARTES.push(
  // ---------------------------------------------------------------- L'ordinateur
  { id: "mat-ets", app: "mat", serie: "mat-ordinateur", rarete: "commune", nom: "Entrée, traitement, sortie", icone: "🔁",
    theorie: "Tout ordinateur reçoit des informations (entrée), les traite (processeur) et rend un résultat (sortie). Le stockage garde les fichiers pour plus tard.",
    exemple: { schema: MEDIAS_MAT_ + "ipo.svg", allumer: "#entree, #traitement, #sortie", etapes: ["Entrée : tu tapes au clavier", "Traitement : le processeur calcule", "Sortie : le résultat s'affiche"] },
    defi: defiTheorie_("Range ces éléments dans la bonne fonction.", [tClasser_("Entrée, traitement ou sortie ?", ["Entrée", "Traitement", "Sortie"], [["Micro", 0], ["Processeur", 1], ["Haut-parleurs", 2], ["Webcam", 0], ["Écran", 2]])]) },
  { id: "mat-stockage-role", app: "mat", serie: "mat-ordinateur", rarete: "commune", nom: "Le stockage garde tout", icone: "💾",
    theorie: "La mémoire vive s'efface quand on éteint ; le stockage (disque dur, SSD, clé USB) garde les fichiers sans courant. Il faut donc ENREGISTRER son travail.",
    exemple: { schema: MEDIAS_MAT_ + "ipo.svg", allumer: "#stockage, #fleche-stockage", etapes: ["Tu cliques sur Enregistrer", "Le fichier est écrit dans le stockage", "Il y reste, même ordinateur éteint"] },
    defi: defiTheorie_("Coupure de courant !", [tQcm_("Quel travail est conservé après une coupure de courant ?", ["Celui qui était seulement ouvert à l'écran", "Celui qui avait été enregistré dans le stockage", "Aucun"], [1])]) },
  { id: "mat-familles", app: "mat", serie: "mat-ordinateur", rarete: "peu-commune", nom: "Les familles d'ordinateurs", icone: "📱",
    theorie: "Fixe, portable, tablette, smartphone, console, serveur, ordinateur embarqué : tous ont un processeur, de la mémoire vive, un stockage, des entrées et des sorties.",
    exemple: { etapes: ["Fixe : une tour et un écran", "Portable : tout-en-un qui se replie", "Smartphone : dans la poche", "Serveur : allumé jour et nuit", "Embarqué : caché dans une voiture ou une montre"] },
    defi: defiTheorie_("Associe chaque appareil à sa famille.", [tAssocier_("Quelle famille ?", [["Le calculateur d'un lave-linge", "Ordinateur embarqué"], ["La machine qui héberge un site web", "Serveur"], ["L'ordinateur qui se replie avec sa batterie", "Ordinateur portable"]])]) },
  { id: "mat-hardware", app: "mat", serie: "mat-ordinateur", rarete: "rare", nom: "Hardware et software", icone: "🧩",
    theorie: "Le matériel (hardware) se touche : composants, câbles, écran. Le logiciel (software) est un programme : une suite d'instructions qu'on ne peut pas toucher.",
    exemple: { etapes: ["Matériel : le piano", "Logiciel : la partition", "Il faut les deux pour la musique"] },
    defi: defiTheorie_("Matériel ou logiciel ?", [tClasser_("Range chaque élément.", ["Matériel", "Logiciel"], [["Barrette de mémoire", 0], ["Jeu vidéo", 1], ["Câble HDMI", 0], ["Navigateur web", 1]])]) },
  { id: "mat-milliards", app: "mat", serie: "mat-ordinateur", rarete: "epique", nom: "Des milliards par seconde", icone: "⚡",
    theorie: "Un ordinateur ne réfléchit pas : il suit les instructions d'un programme. Mais il en exécute des milliards par seconde, sans jamais se fatiguer.",
    exemple: { etapes: ["Un programme = des instructions", "Le processeur les exécute une à une", "Des milliards de fois par seconde"] },
    defi: defiTheorie_("Vrai ou faux ?", [tQcm_("Quelle phrase est vraie ?", ["L'ordinateur décide seul de ce qu'il fait", "L'ordinateur suit les instructions des programmes, très vite", "L'ordinateur fonctionne sans programme"], [1])]) },
  { id: "mat-geant-1945", app: "mat", serie: "mat-ordinateur", rarete: "legendaire", nom: "Le géant de 1945", icone: "🦕",
    theorie: "Un des premiers ordinateurs électroniques, terminé en 1945, pesait environ 30 tonnes et occupait une salle entière. Ton smartphone est des millions de fois plus puissant.",
    exemple: { etapes: ["1945 : 30 tonnes, une salle entière", "Aujourd'hui : quelques grammes dans ta poche", "Et des millions de fois plus rapide"] },
    defi: defiTheorie_("Remonte le temps.", [tOrdonner_("Du plus ancien au plus récent.", ["L'ordinateur géant qui occupe une salle", "L'ordinateur de bureau à la maison", "Le smartphone dans la poche"], [2, 0, 1])]) },

  // ---------------------------------------------------------------- Les unités
  { id: "mat-bit", app: "mat", serie: "mat-unites", rarete: "commune", nom: "Le bit", icone: "0️⃣",
    theorie: "Un bit est la plus petite information : 0 ou 1, courant ou pas de courant. Tout, dans l'ordinateur, est fait de bits.",
    exemple: { schema: MEDIAS_MAT_ + "unites.svg", allumer: "#u-bit", etapes: ["0 = pas de courant", "1 = du courant", "Un chiffre binaire = un bit"] },
    defi: defiTheorie_("Le bit.", [tQcm_("Quelles valeurs peut prendre un bit ?", ["0 ou 1", "de 0 à 9", "de A à Z"], [0])]) },
  { id: "mat-octet", app: "mat", serie: "mat-unites", rarete: "commune", nom: "L'octet", icone: "🔢",
    theorie: "8 bits forment un octet, assez pour coder une lettre. En anglais, octet se dit byte : MB = Mo.",
    exemple: { schema: MEDIAS_MAT_ + "unites.svg", allumer: "#u-octet", etapes: ["8 bits = 1 octet", "La lettre A = 01000001", "byte = octet"] },
    defi: defiTheorie_("Compte les bits.", [tNombre_("Combien de bits dans 3 octets ?", 24, "bits")]) },
  { id: "mat-multiples", app: "mat", serie: "mat-unites", rarete: "peu-commune", nom: "Ko, Mo, Go, To", icone: "🪜",
    theorie: "1 Ko = 1 000 octets, 1 Mo = 1 000 Ko, 1 Go = 1 000 Mo, 1 To = 1 000 Go. Vers une unité plus grande, on divise par 1 000.",
    exemple: { schema: MEDIAS_MAT_ + "unites.svg", allumer: "#u-ko, #u-mo, #u-go, #u-to", etapes: ["une page de texte ≈ 2 Ko", "une photo ≈ 3 Mo", "un film ≈ 4 Go", "un disque dur : 2 To"] },
    defi: defiTheorie_("Convertis.", [tNombre_("4,5 Go, combien de Mo ?", 4500, "Mo")]) },
  { id: "mat-combien", app: "mat", serie: "mat-unites", rarete: "rare", nom: "Combien ça tient ?", icone: "🧮",
    theorie: "Pour savoir combien de fichiers tiennent sur un support, on met tout dans la même unité puis on divise : 16 Go = 16 000 Mo ; 16 000 ÷ 4 = 4 000 photos de 4 Mo.",
    exemple: { etapes: ["Même unité : 16 Go = 16 000 Mo", "Division : 16 000 ÷ 4", "Résultat : 4 000 photos"] },
    defi: defiTheorie_("Remplis la clé.", [tNombre_("Combien de chansons de 5 Mo sur une clé de 2 Go ?", 400, "chansons")]) },
  { id: "mat-debit", app: "mat", serie: "mat-unites", rarete: "epique", nom: "Mb/s : le petit b", icone: "🚀",
    theorie: "Un débit Internet se mesure en mégabits par seconde (Mb/s, petit b = bit). Pour obtenir des Mo par seconde, on divise par 8 : 80 Mb/s = 10 Mo/s.",
    exemple: { etapes: ["Mb/s : petit b = bit", "MB ou Mo : octet", "8 bits = 1 octet, donc ÷ 8"] },
    defi: defiTheorie_("Calcule le débit.", [tNombre_("Une connexion de 200 Mb/s télécharge combien de Mo par seconde ?", 25, "Mo/s")]) },
  { id: "mat-disque-1956", app: "mat", serie: "mat-unites", rarete: "legendaire", nom: "Le disque de 1956", icone: "🏋️",
    theorie: "Le premier disque dur, en 1956, pesait près d'une tonne et contenait environ 5 Mo : à peine une chanson. Aujourd'hui, une carte mémoire grande comme un ongle contient 1 To.",
    exemple: { etapes: ["1956 : une tonne pour 5 Mo", "Aujourd'hui : 1 To sur un ongle", "200 000 fois plus, en mille fois moins lourd"] },
    defi: defiTheorie_("De 1956 à aujourd'hui.", [tNombre_("Combien de fois plus de place dans 1 To que dans 5 Mo ? (1 To = 1 000 000 Mo)", 200000, "fois")]) },

  // ---------------------------------------------------------------- Dans le boîtier
  { id: "mat-processeur", app: "mat", serie: "mat-boitier", rarete: "commune", nom: "Le processeur", icone: "🧠",
    theorie: "Le processeur exécute les programmes et fait les calculs. Sa vitesse se mesure en GHz et il a plusieurs cœurs qui travaillent en même temps. Il chauffe : un ventilateur le refroidit.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-processeur", etapes: ["Il calcule", "3,5 GHz = 3,5 milliards de cycles par seconde", "8 cœurs = 8 tâches en même temps"] },
    defi: defiTheorie_("Le processeur.", [tQcm_("Quel est le rôle du processeur ?", ["Garder les fichiers", "Exécuter les programmes et calculer", "Afficher l'image"], [1])]) },
  { id: "mat-ram", app: "mat", serie: "mat-boitier", rarete: "commune", nom: "La mémoire vive", icone: "🧾",
    theorie: "La mémoire vive (RAM) contient ce qui est ouvert : programmes et documents en cours. Très rapide, elle s'efface quand on éteint. Plus elle est grande, plus on ouvre de programmes sans ralentir.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-ram", etapes: ["Tu ouvres un document", "Il est copié en mémoire vive", "Éteint : la mémoire vive se vide"] },
    defi: defiTheorie_("La mémoire vive.", [tQcm_("Que contient la mémoire vive ? ", ["Les programmes et documents ouverts", "Les fichiers enregistrés pour toujours", "Le courant électrique"], [0])]) },
  { id: "mat-ssd", app: "mat", serie: "mat-boitier", rarete: "peu-commune", nom: "Disque dur ou SSD", icone: "💽",
    theorie: "Le disque dur (HDD) a des plateaux qui tournent : grand et bon marché, mais lent et fragile. Le SSD n'a aucune pièce mobile : beaucoup plus rapide, silencieux et résistant.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-hdd, #b-ssd", etapes: ["HDD : des plateaux qui tournent", "SSD : des puces, rien ne bouge", "Démarrage en quelques secondes avec un SSD"] },
    defi: defiTheorie_("HDD ou SSD ?", [tClasser_("À quel stockage correspond chaque phrase ?", ["Disque dur (HDD)", "SSD"], [["Des plateaux qui tournent", 0], ["Aucune pièce mobile", 1], ["Le plus rapide", 1], ["Le moins cher pour beaucoup de place", 0]])]) },
  { id: "mat-cartemere", app: "mat", serie: "mat-boitier", rarete: "rare", nom: "La carte mère", icone: "🗺️",
    theorie: "La carte mère est la grande plaque où tout se branche : processeur, mémoire vive, stockage, carte graphique. Elle fait circuler les informations entre eux et porte les prises de l'arrière.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-cartemere", etapes: ["Une grande plaque", "Tous les composants s'y branchent", "Elle les relie entre eux"] },
    defi: defiTheorie_("Qui fait quoi ?", [tAssocier_("Associe chaque composant à son rôle.", [["Carte mère", "relie tous les composants"], ["Alimentation", "transforme le courant de la prise"], ["Carte graphique", "calcule les images envoyées à l'écran"]])]) },
  { id: "mat-chaleur", app: "mat", serie: "mat-boitier", rarete: "epique", nom: "Garder la tête froide", icone: "🌬️",
    theorie: "Les composants chauffent. Ventilateurs et radiateurs évacuent la chaleur ; un ordinateur plein de poussière chauffe, ralentit et s'use plus vite. On ne bouche jamais les aérations.",
    exemple: { schema: MEDIAS_MAT_ + "boitier.svg", allumer: "#b-ventilateur", etapes: ["Le processeur chauffe", "Le ventilateur souffle l'air chaud dehors", "Poussière = surchauffe = lenteur"] },
    defi: defiTheorie_("Un portable qui chauffe.", [tQcm_("Où poser un portable pour bien le refroidir ?", ["Sur une couette", "Sur une table dure, aérations dégagées", "Dans son sac fermé"], [1])]) },
  { id: "mat-puce-1971", app: "mat", serie: "mat-boitier", rarete: "legendaire", nom: "La puce de 1971", icone: "🔬",
    theorie: "En 1971 sort le premier microprocesseur : tout un processeur sur une seule puce, avec environ 2 300 transistors. Les processeurs d'aujourd'hui en ont des dizaines de milliards.",
    exemple: { etapes: ["1971 : 2 300 transistors", "Aujourd'hui : des dizaines de milliards", "Sur une puce plus petite qu'un timbre"] },
    defi: defiTheorie_("Le microprocesseur.", [tQcm_("Qu'est-ce qu'un microprocesseur ?", ["Un processeur entier sur une seule puce", "Un tout petit écran", "Une clé USB"], [0])]) },

  // ---------------------------------------------------------------- Périphériques et prises
  { id: "mat-entree-sortie", app: "mat", serie: "mat-peripheriques", rarete: "commune", nom: "Entrée ou sortie ?", icone: "↔️",
    theorie: "Un périphérique d'entrée envoie des informations à l'ordinateur (clavier, micro), un périphérique de sortie en reçoit (écran, imprimante). Certains font les deux : écran tactile, clé USB.",
    exemple: { schema: MEDIAS_MAT_ + "peripheriques.svg", allumer: ".p-entree, .p-sortie", etapes: ["Entrée : vers l'ordinateur", "Sortie : vers toi", "Entrée-sortie : dans les deux sens"] },
    defi: defiTheorie_("Range les périphériques.", [tClasser_("Entrée, sortie ou les deux ?", ["Entrée", "Sortie", "Entrée-sortie"], [["Scanner", 0], ["Imprimante", 1], ["Écran tactile", 2], ["Casque sans micro", 1]])]) },
  { id: "mat-usb", app: "mat", serie: "mat-peripheriques", rarete: "commune", nom: "USB et USB-C", icone: "🔌",
    theorie: "L'USB branche presque tout : clavier, souris, clé, imprimante. La prise USB-C, petite et réversible, transporte aussi le courant pour recharger et même l'image. On éjecte une clé avant de la retirer.",
    exemple: { schema: MEDIAS_MAT_ + "connecteurs.svg", allumer: "#c-usba, #c-usbc", etapes: ["USB type A : rectangulaire", "USB-C : petite et réversible", "Éjecter avant de retirer"] },
    defi: defiTheorie_("La prise réversible.", [tQcm_("Quelle prise se branche dans les deux sens ?", ["USB type A", "USB-C", "RJ45"], [1])]) },
  { id: "mat-hdmi", app: "mat", serie: "mat-peripheriques", rarete: "peu-commune", nom: "HDMI, image et son", icone: "📺",
    theorie: "La prise HDMI transporte l'image ET le son vers un écran, une télévision ou un vidéoprojecteur.",
    exemple: { schema: MEDIAS_MAT_ + "connecteurs.svg", allumer: "#c-hdmi", etapes: ["Ordinateur → câble HDMI", "→ vidéoprojecteur", "Image et son ensemble"] },
    defi: defiTheorie_("Quel câble ?", [tAssocier_("Associe chaque besoin à son branchement.", [["Afficher sur la télévision avec le son", "HDMI"], ["Internet par câble", "Réseau (RJ45)"], ["Écouteurs sans fil", "Bluetooth"]])]) },
  { id: "mat-fiche", app: "mat", serie: "mat-peripheriques", rarete: "rare", nom: "Lire une fiche technique", icone: "📋",
    theorie: "Processeur (cœurs, GHz), mémoire vive (Go), stockage (SSD ou HDD, taille), écran (pouces, pixels), carte graphique, prises, autonomie : la fiche technique dit tout. On choisit selon le besoin et le budget.",
    exemple: { etapes: ["16 Go de mémoire vive", "SSD 512 Go", "15,6 pouces", "Carte graphique intégrée"] },
    defi: defiTheorie_("Le bon choix.", [tQcm_("Pour faire ses devoirs et regarder des vidéos, que faut-il surtout ?", ["Une carte graphique de jeu haut de gamme", "8 à 16 Go de mémoire vive et un SSD", "32 Go de mémoire vive et 3 disques durs"], [1])]) },
  { id: "mat-recondi", app: "mat", serie: "mat-peripheriques", rarete: "epique", nom: "Penser durable", icone: "♻️",
    theorie: "Un ordinateur reconditionné coûte moins cher et pollue moins. Un SSD et de la mémoire vive en plus redonnent vie à un vieux PC. En fin de vie, il va au point de collecte, jamais à la poubelle.",
    exemple: { etapes: ["Réparer", "Améliorer : SSD + mémoire vive", "Réutiliser : reconditionné", "Recycler : point de collecte"] },
    defi: defiTheorie_("Le geste responsable.", [tQcm_("Que faire d'un ordinateur qui ne fonctionne plus du tout ?", ["Le jeter à la poubelle", "Le déposer dans un point de collecte", "L'enterrer dans le jardin"], [1])]) },
  { id: "mat-souris-1968", app: "mat", serie: "mat-peripheriques", rarete: "legendaire", nom: "La souris de 1968", icone: "🐭",
    theorie: "La souris a été présentée au public en 1968 lors d'une démonstration restée célèbre. La première était un petit boîtier en bois avec deux roues… et un fil qui ressemblait à une queue.",
    exemple: { etapes: ["Un boîtier en bois", "Deux roues dessous", "Un fil comme une queue : une souris !"] },
    defi: defiTheorie_("La souris.", [tQcm_("La souris est un périphérique…", ["d'entrée", "de sortie", "de stockage"], [0])]) }
);

// ============================================================================ Logiciels et systèmes (app "log")
SERIES_CARTES.push(
  { id: "log-systeme", app: "log", module: "log-01", nom: "Le système d'exploitation", icone: "🎼", legendaire: "log-bug-1947" },
  { id: "log-familles", app: "log", module: "log-02", nom: "Familles et interfaces", icone: "🪟", legendaire: "log-fenetres-1973" },
  { id: "log-fichiers", app: "log", module: "log-03", nom: "Fichiers et dossiers", icone: "📁", legendaire: "log-disquette" },
  { id: "log-securite", app: "log", module: "log-04", nom: "Logiciels et sécurité", icone: "🛡️", legendaire: "log-virus-1986" }
);
CARTES.push(
  // ---------------------------------------------------------------- Le système d'exploitation
  { id: "log-role", app: "log", serie: "log-systeme", rarete: "commune", nom: "Le chef d'orchestre", icone: "🎼",
    theorie: "Le système d'exploitation fait fonctionner l'ordinateur : il gère les fichiers, partage la mémoire et le processeur, pilote les périphériques et protège les comptes.",
    exemple: { schema: MEDIAS_LOG_ + "couches.svg", allumer: "#c-systeme", etapes: ["Il gère les fichiers", "Il partage la mémoire", "Il pilote les appareils", "Il protège les comptes"] },
    defi: defiTheorie_("Le rôle du système.", [tQcm_("Quels sont des rôles du système d'exploitation ? (plusieurs réponses)", ["Gérer les fichiers", "Piloter les périphériques", "Inventer tes exposés", "Partager la mémoire vive"], [0, 1, 3])]) },
  { id: "log-applications", app: "log", serie: "log-systeme", rarete: "commune", nom: "Les applications", icone: "🧰",
    theorie: "Les applications servent à faire quelque chose pour toi : écrire, naviguer, jouer, dessiner. Elles ne parlent jamais directement au matériel : elles passent par le système.",
    exemple: { schema: MEDIAS_LOG_ + "couches.svg", allumer: "#c-applications", etapes: ["Traitement de texte", "Navigateur web", "Jeu", "… toutes passent par le système"] },
    defi: defiTheorie_("Système ou application ?", [tClasser_("Range ces logiciels.", ["Système d'exploitation", "Application"], [["Le programme qui gère les comptes", 0], ["Un jeu de cartes", 1], ["Un logiciel de dessin", 1], ["Le programme qui affiche le bureau", 0]])]) },
  { id: "log-couches", app: "log", serie: "log-systeme", rarete: "peu-commune", nom: "Les quatre couches", icone: "🍰",
    theorie: "Utilisateur → applications → système d'exploitation → matériel : chaque couche parle seulement à sa voisine.",
    exemple: { schema: MEDIAS_LOG_ + "couches.svg", allumer: "#c-fleches", etapes: ["Tu cliques", "L'application demande", "Le système exécute", "Le matériel agit"] },
    defi: defiTheorie_("Empile les couches.", [tOrdonner_("Du haut (toi) vers le bas.", ["Utilisateur", "Applications", "Système d'exploitation", "Matériel"], [2, 0, 3, 1])]) },
  { id: "log-pilote", app: "log", serie: "log-systeme", rarete: "rare", nom: "Le pilote", icone: "🧑‍✈️",
    theorie: "Un pilote est un petit programme qui apprend au système à parler à un appareil précis : imprimante, carte graphique, manette. Sans le bon pilote, l'appareil ne marche pas.",
    exemple: { etapes: ["Tu branches une imprimante", "Le système installe son pilote", "Il sait maintenant lui parler"] },
    defi: defiTheorie_("Le pilote.", [tQcm_("La nouvelle imprimante ne fonctionne pas. Que manque-t-il sans doute ?", ["Son pilote", "Un écran plus grand", "Une souris"], [0])]) },
  { id: "log-demarrage", app: "log", serie: "log-systeme", rarete: "epique", nom: "Du bouton au bureau", icone: "🔛",
    theorie: "Au démarrage : le courant arrive, le micrologiciel de la carte mère vérifie le matériel, le système est copié du stockage vers la mémoire vive, puis on se connecte et le bureau apparaît.",
    exemple: { schema: MEDIAS_LOG_ + "demarrage.svg", allumer: "#d-test, #d-chargement", etapes: ["Allumage", "Auto-test", "Chargement du système", "Connexion", "Bureau"] },
    defi: defiTheorie_("Remets le démarrage dans l'ordre.", [tOrdonner_("Dans l'ordre :", ["Vérification du matériel", "Chargement du système", "Connexion", "Bureau"], [1, 3, 0, 2])]) },
  { id: "log-bug-1947", app: "log", serie: "log-systeme", rarete: "legendaire", nom: "Le premier bug", icone: "🦋",
    theorie: "En 1947, une équipe trouve un papillon de nuit coincé dans un relais d'un ordinateur géant. Elle le colle dans son cahier : « premier cas réel de bug trouvé ». Bug veut dire insecte en anglais !",
    exemple: { etapes: ["1947 : l'ordinateur se trompe", "On ouvre la machine", "Un papillon de nuit coincé !", "Depuis, une erreur s'appelle un bug"] },
    defi: defiTheorie_("Le bug.", [tQcm_("Aujourd'hui, qu'appelle-t-on un bug ?", ["Une erreur dans un programme", "Un insecte dans le clavier", "Un virus"], [0])]) },

  // ---------------------------------------------------------------- Familles et interfaces
  { id: "log-un-systeme", app: "log", serie: "log-familles", rarete: "commune", nom: "Un système par appareil", icone: "📲",
    theorie: "Ordinateurs, smartphones, tablettes, serveurs, box Internet : tous ont un système d'exploitation. Une application est faite pour un système précis.",
    exemple: { etapes: ["Système d'ordinateur", "Système de téléphone", "Système de serveur", "Une application par système"] },
    defi: defiTheorie_("Applications et systèmes.", [tQcm_("Un jeu pour ordinateur peut-il s'installer tel quel sur un téléphone ?", ["Oui", "Non : il est fait pour un autre système"], [1])]) },
  { id: "log-graphique", app: "log", serie: "log-familles", rarete: "commune", nom: "L'interface graphique", icone: "🖱️",
    theorie: "Fenêtres, icônes, menus et pointeur : l'interface graphique permet de tout faire en cliquant ou en touchant l'écran.",
    exemple: { schema: MEDIAS_LOG_ + "interfaces.svg", allumer: "#i-graphique", etapes: ["Des icônes", "Des fenêtres", "Un pointeur"] },
    defi: defiTheorie_("Les éléments de l'interface.", [tAssocier_("Associe chaque élément à sa description.", [["Barre des tâches", "montre les programmes ouverts et l'heure"], ["Icône", "petite image qui représente un fichier ou un programme"], ["Fenêtre", "cadre où s'affiche une application"]])]) },
  { id: "log-commande", app: "log", serie: "log-familles", rarete: "peu-commune", nom: "La ligne de commande", icone: "⌨️",
    theorie: "Dans la ligne de commande, on tape des commandes au clavier après l'invite ; l'ordinateur répond en texte. Rapide pour les experts, elle sert beaucoup sur les serveurs.",
    exemple: { schema: MEDIAS_LOG_ + "interfaces.svg", allumer: "#i-commande", etapes: ["L'invite attend", "Tu tapes une commande", "Entrée", "Réponse en texte"] },
    defi: defiTheorie_("Graphique ou commande ?", [tClasser_("Range ces actions.", ["Interface graphique", "Ligne de commande"], [["Double-cliquer sur un dossier", 0], ["Taper une commande puis Entrée", 1], ["Glisser un fichier vers la corbeille", 0]])]) },
  { id: "log-libre", app: "log", serie: "log-familles", rarete: "rare", nom: "Libre ou propriétaire", icone: "🗝️",
    theorie: "Un logiciel libre publie son code : chacun peut l'étudier, le modifier et le partager. Un logiciel propriétaire garde son code secret. Il existe des systèmes des deux sortes.",
    exemple: { etapes: ["Libre : code public", "Propriétaire : code secret", "Les deux peuvent très bien fonctionner"] },
    defi: defiTheorie_("Le logiciel libre.", [tQcm_("Avec un logiciel libre, on peut… (plusieurs réponses)", ["étudier son code", "le modifier", "le partager", "le revendre comme si on l'avait inventé seul"], [0, 1, 2])]) },
  { id: "log-serveurs", app: "log", serie: "log-familles", rarete: "epique", nom: "Le système des serveurs", icone: "🏢",
    theorie: "La majorité des serveurs du web tournent avec un système libre, souvent sans interface graphique : on les gère à distance avec la ligne de commande.",
    exemple: { etapes: ["Un centre de données", "Des milliers de serveurs", "Pas d'écran : la ligne de commande à distance"] },
    defi: defiTheorie_("Les serveurs.", [tQcm_("Comment gère-t-on souvent un serveur ?", ["Avec la ligne de commande, à distance", "Avec un écran tactile", "Avec une manette"], [0])]) },
  { id: "log-fenetres-1973", app: "log", serie: "log-familles", rarete: "legendaire", nom: "Les premières fenêtres", icone: "🪟",
    theorie: "En 1973, un laboratoire de recherche crée un ordinateur avec des fenêtres, des icônes et une souris. Dix ans plus tard, ces idées arrivent dans les ordinateurs vendus au public.",
    exemple: { etapes: ["1973 : des fenêtres au laboratoire", "Années 1980 : dans les ordinateurs du public", "Aujourd'hui : partout, même sur les téléphones"] },
    defi: defiTheorie_("Remonte le temps.", [tOrdonner_("Du plus ancien au plus récent.", ["Les commandes tapées au clavier", "Les fenêtres et la souris", "L'écran tactile du smartphone"], [1, 2, 0])]) },

  // ---------------------------------------------------------------- Fichiers et dossiers
  { id: "log-dossier", app: "log", serie: "log-fichiers", rarete: "commune", nom: "Ranger en dossiers", icone: "🗂️",
    theorie: "Les fichiers se rangent dans des dossiers, qui peuvent contenir des sous-dossiers. Des noms clairs (exposé-volcans.odt) font gagner beaucoup de temps.",
    exemple: { etapes: ["Documents", "└ Sciences", "   └ exposé-volcans.odt"] },
    defi: defiTheorie_("Bien nommer.", [tQcm_("Quel nom est le plus clair ?", ["doc1.odt", "exposé-volcans.odt", "sans titre (3).odt"], [1])]) },
  { id: "log-corbeille", app: "log", serie: "log-fichiers", rarete: "commune", nom: "La corbeille", icone: "🗑️",
    theorie: "Supprimer envoie un fichier dans la corbeille : on peut encore le restaurer. Une fois la corbeille vidée, il est perdu.",
    exemple: { etapes: ["Suppr : le fichier part à la corbeille", "Restaurer : il revient à sa place", "Vider : il disparaît"] },
    defi: defiTheorie_("Oups !", [tQcm_("Tu as supprimé ton exposé par erreur. Que fais-tu ?", ["Je le restaure depuis la corbeille", "Je vide la corbeille", "Je réinstalle le système"], [0])]) },
  { id: "log-raccourcis", app: "log", serie: "log-fichiers", rarete: "peu-commune", nom: "Copier, couper, coller", icone: "✂️",
    theorie: "Ctrl+C copie (l'original reste), Ctrl+X coupe (l'original sera déplacé), Ctrl+V colle. F2 renomme, Suppr supprime.",
    exemple: { etapes: ["Ctrl+C : copier", "Ctrl+X : couper", "Ctrl+V : coller", "F2 : renommer"] },
    defi: defiTheorie_("Les raccourcis.", [tAssocier_("Associe chaque raccourci à son action.", [["Ctrl+C", "copier"], ["Ctrl+X", "couper"], ["Ctrl+V", "coller"], ["F2", "renommer"]])]) },
  { id: "log-extension", app: "log", serie: "log-fichiers", rarete: "rare", nom: "L'extension", icone: "🏷️",
    theorie: "L'extension (.jpg, .mp3, .odt, .pdf…) indique le type du fichier et le programme qui l'ouvre. Seule la dernière compte : « photo.jpg.exe » est un programme !",
    exemple: { etapes: ["vacances.jpg → image", "chanson.mp3 → son", "photo.jpg.exe → PROGRAMME, danger"] },
    defi: defiTheorie_("Reconnais le type.", [tAssocier_("Associe chaque fichier à son type.", [["film.mp4", "vidéo"], ["notes.txt", "texte simple"], ["budget.ods", "classeur de tableur"], ["jeu.exe", "programme"]])]) },
  { id: "log-chemin", app: "log", serie: "log-fichiers", rarete: "epique", nom: "Le chemin", icone: "🧭",
    theorie: "Le chemin indique où se trouve un fichier, dossier après dossier : C:\\Utilisateurs\\Léa\\Documents\\exposé.odt, ou /home/lea/Documents/exposé.odt.",
    exemple: { etapes: ["C:", "\\Utilisateurs", "\\Léa", "\\Documents", "\\exposé.odt"] },
    defi: defiTheorie_("Lis le chemin.", [tQcm_("Dans C:\\Élèves\\Tom\\Musique\\rap.mp3, quel est le dossier qui contient rap.mp3 ?", ["Élèves", "Tom", "Musique"], [2])]) },
  { id: "log-disquette", app: "log", serie: "log-fichiers", rarete: "legendaire", nom: "La disquette", icone: "💾",
    theorie: "Avant les clés USB, on transportait ses fichiers sur des disquettes de 1,44 Mo : à peine une demi-photo d'aujourd'hui. Son dessin est resté l'icône « Enregistrer » !",
    exemple: { etapes: ["1,44 Mo par disquette", "Une photo actuelle ≈ 3 Mo", "Son dessin = l'icône Enregistrer"] },
    defi: defiTheorie_("La disquette.", [tNombre_("Combien de disquettes de 1,44 Mo faut-il au minimum pour une photo de 3 Mo ?", 3, "disquettes")]) },

  // ---------------------------------------------------------------- Logiciels et sécurité
  { id: "log-categories", app: "log", serie: "log-securite", rarete: "commune", nom: "Les catégories", icone: "🗃️",
    theorie: "Bureautique, navigateur, communication, multimédia, sécurité, jeux, utilitaires : chaque logiciel a sa catégorie.",
    exemple: { etapes: ["Bureautique : écrire, calculer", "Multimédia : photo, vidéo, musique", "Sécurité : antivirus", "Communication : messagerie"] },
    defi: defiTheorie_("Range ces logiciels (noms inventés).", [tClasser_("Quelle catégorie ?", ["Bureautique", "Multimédia", "Sécurité"], [["Tableur « Calculo »", 0], ["Montage vidéo « Clap »", 1], ["Antivirus « Bouclier »", 2], ["Présentation « Diapo »", 0]])]) },
  { id: "log-installer", app: "log", serie: "log-securite", rarete: "commune", nom: "Installer sans piège", icone: "📦",
    theorie: "On installe depuis le site officiel ou le magasin d'applications, on lit la licence et on décoche les programmes « en plus ». Pour désinstaller : les paramètres du système.",
    exemple: { schema: MEDIAS_LOG_ + "installation.svg", allumer: "#n-source, #n-decocher", etapes: ["Source sûre", "Licence", "Décocher les extras", "Installer"] },
    defi: defiTheorie_("Où télécharger ?", [tQcm_("Où télécharger un logiciel en sécurité ?", ["Sur le site officiel de l'éditeur", "Sur un site de versions « crackées »", "Via un lien reçu d'un inconnu"], [0])]) },
  { id: "log-licences", app: "log", serie: "log-securite", rarete: "peu-commune", nom: "Les licences", icone: "📜",
    theorie: "Libre (code public, modifiable), gratuit (sans payer, code secret), payant (achat ou abonnement), essai (gratuit un temps). La licence dit ce qu'on a le droit de faire.",
    exemple: { etapes: ["Libre", "Gratuit", "Payant", "Essai"] },
    defi: defiTheorie_("Quelle licence ?", [tAssocier_("Associe chaque situation à sa licence.", [["Gratuit 30 jours puis payant", "Essai"], ["Code public que tu peux modifier", "Libre"], ["Abonnement chaque mois", "Payant"]])]) },
  { id: "log-motdepasse", app: "log", serie: "log-securite", rarete: "rare", nom: "Le mot de passe solide", icone: "🔐",
    theorie: "Un bon mot de passe est long (12 caractères ou plus), mélange lettres, chiffres et symboles, est différent pour chaque compte et ne se partage jamais. Une phrase drôle est facile à retenir.",
    exemple: { etapes: ["123456 : 1 seconde pour le deviner", "lucas2011 : quelques minutes", "Girafe!Bleue-Danse7Fois : des siècles"] },
    defi: defiTheorie_("Solide ou faible ?", [tClasser_("Range ces mots de passe.", ["Solide", "Faible"], [["azerty", 1], ["Pingouin#Surf-Sur3Vagues", 0], ["julie2012", 1], ["Le-Chat!Lit42Romans", 0]])]) },
  { id: "log-sauvegarde", app: "log", serie: "log-securite", rarete: "epique", nom: "La règle 3-2-1", icone: "🛟",
    theorie: "Garde 3 copies de tes fichiers importants, sur 2 supports différents, dont 1 hors de la maison (en ligne, par exemple). Une panne ou un vol ne te fera plus rien perdre.",
    exemple: { etapes: ["3 copies", "2 supports différents", "1 copie ailleurs"] },
    defi: defiTheorie_("Sauvegarder.", [tNombre_("Selon la règle 3-2-1, combien de copies au total de tes fichiers importants ?", 3, "copies")]) },
  { id: "log-virus-1986", app: "log", serie: "log-securite", rarete: "legendaire", nom: "Le premier virus de PC", icone: "🦠",
    theorie: "En 1986 apparaît un des premiers virus pour ordinateurs personnels. Il voyageait de disquette en disquette. Aujourd'hui, les logiciels malveillants arrivent surtout par les pièces jointes et les liens piégés.",
    exemple: { etapes: ["1986 : de disquette en disquette", "Aujourd'hui : pièces jointes et liens piégés", "Le meilleur antivirus : la prudence"] },
    defi: defiTheorie_("Le bon réflexe.", [tQcm_("Un message inattendu contient une pièce jointe « cadeau.exe ». Que fais-tu ?", ["Je l'ouvre", "Je ne l'ouvre pas et je préviens un adulte", "Je l'envoie à mes amis"], [1])]) }
);
