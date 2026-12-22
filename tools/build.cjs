/* Bundle the local source and image data into one portable HTML file. */
const fs=require('node:fs'),path=require('node:path');
require('./embed.cjs');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const logo='data:image/svg+xml;base64,'+Buffer.from(read('assets/mark.svg')).toString('base64');
const scripts=[];
const html=read('index.html').replaceAll('assets/mark.svg',logo)
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,(_,file)=>'<style>\n'+read(file)+'\n</style>')
  .replace(/<script defer src="([^"]+)"><\/script>/g,(_,file)=>{
    scripts.push('<script>\n'+read(file)+'\n</script>');
    return '';
  })
  .replace('</body>',()=>'\n'+scripts.join('\n')+'\n</body>')
  .replace('</html>',()=>'\n<!--\n'+read('assets/lucide-license.txt')+'\n-->\n</html>');
fs.writeFileSync(path.join(root,'Mail-Studio.html'),html);
