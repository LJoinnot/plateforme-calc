# Reconstruire Univer

Le site charge `vendor/univer/univer.js` (un seul fichier, déjà construit et versionné).
Pour mettre Univer à jour :

```bash
cd tools/vendor
npm install
npm run build
```

`npm run build` lance deux étapes :

1. `build.js` construit le paquet avec esbuild en retouchant quelques fichiers d'Univer :
   - retrait des dictionnaires de césure (77 langues) et du détecteur de langue, qui ne servent
     qu'aux documents texte : le paquet passe de 12,4 Mo à 7,3 Mo (2,8 Mo → 1,7 Mo une fois compressé
     par GitHub Pages) ;
   - bulle d'aide des fonctions à la manière de Calc : arguments séparés par « ; », arguments
     répétables écrits « [Nombre 2; …] ».
   Si Univer a changé et qu'une retouche ne trouve plus son texte, la construction s'arrête avec un
   message qui l'indique.
2. `franciser.js` remplace les codes d'erreur anglais (#NAME?, #VALUE!, #N/A, #NUM!) par ceux de
   LibreOffice Calc en français, et TRUE/FALSE par VRAI/FAUX.

Les noms, descriptions et arguments des fonctions en français viennent de `js/app/fonctions-fr.js`
(branchés dans Univer par `js/app/tableur.js`), tout comme les explications des erreurs.

**Après chaque reconstruction**, changer le numéro de `CACHE` dans `sw.js` (par exemple
`plateforme-calc-v3` → `plateforme-calc-v4`) : sinon les ordinateurs qui ont déjà visité le site
continuent d'utiliser l'ancien tableur gardé en cache.
