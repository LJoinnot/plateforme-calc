# Reconstruire Univer

Le site charge `vendor/univer/univer.js` (un seul fichier, déjà construit et versionné).
Pour mettre Univer à jour :

```bash
cd tools/vendor
npm install
npm run build
```

`npm run build` construit le paquet puis lance `franciser.js`, qui remplace les codes d'erreur anglais (#NAME?, #VALUE!, #N/A, #NUM!) par ceux de LibreOffice Calc en français.
