/* Run with Node after changing the images or preview styles. */
const fs = require('node:fs'), path = require('node:path');
const read = p => fs.readFileSync(path.join(__dirname,'..',p));
const photos = {};
for (const name of ['avatar0','avatar1','coast']) photos[name]='data:image/jpeg;base64,'+read('assets/'+name+'.jpg').toString('base64');
const styles = ['screen','thread','status'].map(n=>read('css/'+n+'.css').toString('utf8')).join('\n');
fs.writeFileSync(path.join(__dirname,'..','assets','embedded.js'), 'window.MailImages='+JSON.stringify(photos)+';\nwindow.mailExportCSS='+JSON.stringify(styles)+';\n');
