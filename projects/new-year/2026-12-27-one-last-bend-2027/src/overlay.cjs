// Transparent typography frames. node overlay.cjs OUT_DIR
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');
(async()=>{const out=process.argv[2];fs.mkdirSync(out,{recursive:true});
 const root=path.resolve(__dirname,'../../../..');const c=[root+'/legacy/ck-biomechanics-3d',root+'/../CK-BIOMECHANICS-3D'].map(p=>p+'/ck-core/fonts/montserrat-latin.woff2').find(fs.existsSync);
 const html=fs.readFileSync(__dirname+'/overlay.html','utf8').replace('FONT','data:font/woff2;base64,'+fs.readFileSync(c).toString('base64'));
 const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920}});await p.setContent(html);await p.evaluate(()=>ready);
 for(let f=0;f<420;f++){const d=await p.evaluate(t=>{draw(t);return c.toDataURL('image/png')},f/30);fs.writeFileSync(`${out}/${String(f).padStart(4,'0')}.png`,Buffer.from(d.split(',')[1],'base64'))}
 await b.close()})();
