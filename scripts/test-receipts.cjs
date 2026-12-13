// Run from the frontend root with Playwright and Chromium available.
const {chromium} = require('playwright');
const fs=require('node:fs');
(async()=>{
const browser=await chromium.launch({headless:true});
try{
const page=await browser.newPage();
await page.route('http://localhost/**',route=>{
 const name=new URL(route.request().url()).pathname.slice(1);
 if(['plan.js','browser.js'].includes(name)) return route.fulfill({contentType:'text/javascript',body:fs.readFileSync('apps/web/src/utils/receipt/'+name)});
 return route.fulfill({contentType:'text/html',body:'<!DOCTYPE html>'});
});
await page.goto('http://localhost/');
let used=false;
for(const [width,height,noise] of [[1080,1600,0],[1080,3500,0],[2400,3200,20],[1728,2304,34],[1080,1600,55],[1600,2100,240]]){
 let res=await page.evaluate(async({width,height,noise})=>{
  const {prepareReceipt}=await import('/browser.js');
  let seed=17;
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,width,height);
  if(noise){
   let frame=ctx.getImageData(0,0,width,height);
   for(let i=0;i<frame.data.length;i+=4){
    seed=(1664525*seed+1013904223)>>>0;
    frame.data[i]=frame.data[i+1]=frame.data[i+2]=255-noise*(seed/4294967296);
   }ctx.putImageData(frame,0,0);
  }
  const scale=width/1080;
  ctx.scale(scale,scale);ctx.fillStyle='#101010';ctx.font='30px sans-serif';
  for(let y=90;y<height/scale-10;y+=120)ctx.fillText('Payment TEST-4Q52    13/12/2026    Amount 1,234.50',40,y);
  const blob=await new Promise(ok=>canvas.toBlob(ok,noise?'image/jpeg':'image/png',.98));
  let f;
  try{f=await prepareReceipt(new File([blob],'original',{type:blob.type}));}
  catch(e){if(noise===240 && e.message.includes('clearer'))return {rejected:true};throw e;}
  const img=await createImageBitmap(f);
  let rx=img.width/width,ry=img.height/height;
  if(f.size>300000||Math.abs(rx/ry-1)>.002) throw Error('size');
  // Compare text strokes and white space against a reference at output resolution.
  const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
  const g=c.getContext('2d');g.drawImage(img,0,0);const out=g.getImageData(0,0,img.width,img.height).data;
  g.imageSmoothingQuality='high';g.drawImage(canvas,0,0,img.width,img.height);
  const orig=g.getImageData(0,0,img.width,img.height).data;
  let pixels=0,bad=0;
  for(let i=0;i<out.length;i+=4)if(orig[i]<70){pixels++;bad+=out[i]>135?1:0;}
  if(noise<200 && (pixels<2000||bad/pixels>.015))throw Error('Text check failed '+bad+'/'+pixels);
  return {input:blob.size,bytes:f.size,shape:[img.width,img.height],type:f.type,pixels,bad,
   data:f.type==='image/jpeg'&&f.size>=100000&&f.size<=200000&&noise<200?await new Promise(ok=>{const reader=new FileReader();reader.onload=()=>ok(reader.result.split(',')[1]);reader.readAsDataURL(f);}):null};
 },{width,height,noise});
 const {data,...info}=res;console.log(noise,info);
 if(data&&!used){
   if(process.argv[2]) fs.writeFileSync(process.argv[2]+'/receipt.jpg',Buffer.from(data,'base64'),{flag:'wx'});
   used=true;
 }
}
if(!used)throw Error('Missing realistic sample');
}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;})
