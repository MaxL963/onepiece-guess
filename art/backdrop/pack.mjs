// node pack.mjs PROJECT : the pictures of each world as one script, so the page also works when opened from a folder
import fs from 'node:fs';import path from 'node:path';const P=process.argv[2],A=path.dirname(process.argv[1])+'/art/out/',url=f=>'data:image/webp;base64,'+fs.readFileSync(A+f+'.webp').toString('base64');
const write=(g,l)=>{const t=`// Pictures for backdrop.js, packed by art/backdrop/pack.mjs. Not written by hand.\nART.${g} = {\n${l.map(([k,f])=>`  ${k}: '${url(f)}',`).join('\n')}\n};\n`;fs.writeFileSync(`${P}/scene-${g}.js`,t);console.log(`scene-${g}.js`,Math.round(t.length/1024)+' KB',l.map(([k,f])=>k+' '+Math.round(fs.statSync(A+f+'.webp').size/1024)).join(', '))};
write('op',[['sky','sky'],['far','far'],['mid','mid'],['near','near'],['nika','nika'],['star','glint']]);
write('mcu',[['left','m-winL'],['right','m-winR'],['rune','m-rune'],['lamp','m-lamp'],['him','m-him'],['aux','m-aux']]);
