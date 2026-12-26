// Creates the dist folder: minified JavaScript and CSS plus the HTML page.
const esbuild = require('esbuild');
const fs = require('fs');

fs.rmSync('dist', { recursive: true, force: true });
esbuild.buildSync({
  entryPoints: ['public/app.js', 'public/style.css'],
  outdir: 'dist',
  minify: true,
  logLevel: 'info'
});
fs.copyFileSync('public/index.html', 'dist/index.html');
console.log('Build completed: dist/');
