// Netlify omite directorios ocultos. Metro usa esta ruta tanto en las URI
// del bundle como al copiar los archivos de la exportación estática.
module.exports = function webAssetPaths(asset) {
  if (process.env.NODE_ENV !== 'production') return asset;
  return {
    ...asset,
    httpServerLocation: asset.httpServerLocation.replace('/.pnpm/', '/pnpm/'),
  };
};
