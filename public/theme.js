// Pone el modo elegido en este dispositivo antes de que se dibuje nada: el resto de la app tarda en
// llegar, y mientras tanto se vería con los colores del sistema. Hace lo mismo que `applyTheme`, en
// src/shared/theme.ts. Es un archivo aparte porque la política de seguridad no permite código en la página.
{
  const theme = localStorage.getItem('mango:tema')
  if (theme === 'light' || theme === 'dark') {
    document.documentElement.dataset.theme = theme
    for (const meta of document.querySelectorAll('meta[data-mode]')) {
      meta.media = meta.dataset.mode === theme ? 'all' : 'not all'
    }
  }
}
