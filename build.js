// Produce a portable HTML file with no network requests or external dependencies.
'use strict';
const fs=require('node:fs');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const data=file=>fs.readFileSync(path.join(__dirname,'assets',file+'.png')).toString('base64');
// Keep CSS custom properties short. Some engines reject multi-MB values.
const images=`
  const embeddedArt={};
  for(const [name,encoded] of Object.entries(${JSON.stringify({autumn:data('autumn'),units:data('units')})})) {
    const bytes=atob(encoded);
    const pixels=new Uint8Array(bytes.length);
    for(let i=0;i<bytes.length;i++) pixels[i]=bytes.charCodeAt(i);
    const url=URL.createObjectURL(new Blob([pixels],{type:'image/png'}));
    document.documentElement.style.setProperty('--'+name, 'url("'+url+'")');
    embeddedArt[name]=url;
  }
`;
const css=read('src/game.css').replaceAll(/url\(\.\.\/assets\/(\w+)\.png\)/g,'var(--$1)');
const js=['game','board','ui'].map(key=>read('src/'+key+'.js')).join('\n')
  .replace("'assets/units.png'",'embeddedArt.units');
const html=read('index.html')
  .replace(/<link rel="stylesheet".+?>/,()=>'<style>'+css+'</style>')
  .replace(/\s*<script defer src="src\/.+?><\/script>/g,'')
  .replace('</body>',()=>'<script>'+images+js+'</script>\n</body>');
const target=path.join(__dirname,'云巅战棋-手机版.html');
fs.writeFileSync(target,html);
console.log('已生成 '+target);
