'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {launch,pageURL} = require('./render');
const scenes = [
  [0,6,'Every phone depends on the network.'],
  [6,12,'Until the network is down.'],
  [12,20,'Talk. Phone to phone. Up to 1 km.'],
  [20,27,'Find each other.'],
  [27,34,"Call for help. Even when you can't."],
  [34,43,'One alert crosses the whole city. No cellular.'],
  [43,53,'Coming next: open two-way calls. Voice and data together in an emergency. Knowing who is on your side.'],
  [53,60,'Where we are heading: a phone that understands what is happening to you, in real time.'],
  [60,65,'Talk and find each other when the network is down.']
];
function inspect(t) {
  window.film.seek(t);
  const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
  const boxes=[],words=[];
  const ctx=document.createElement('canvas').getContext('2d');
  for(let n=walker.nextNode();n;n=walker.nextNode()){
    if(!n.textContent.trim() || !n.parentElement.checkVisibility() || n.parentElement.closest('script,style'))continue;
    for(const m of n.textContent.matchAll(/\S+/g)){
      const r=document.createRange();r.setStart(n,m.index);r.setEnd(n,m.index+m[0].length);
      const b=r.getBoundingClientRect().toJSON();
      // Range height includes the font's leading. Compare the painted glyph rows.
      const style=getComputedStyle(n.parentElement);
      ctx.font=style.fontWeight+' '+style.fontSize+' '+style.fontFamily;
      const metrics=ctx.measureText(m[0]);
      const baseline=b.top+metrics.fontBoundingBoxAscent;
      b.top=baseline-metrics.actualBoundingBoxAscent;
      b.bottom=baseline+metrics.actualBoundingBoxDescent;
      boxes.push(b);words.push(m[0]);
    }
  }
  const logo=document.querySelector('#logo');
  if(logo.checkVisibility())boxes.push(logo.getBoundingClientRect().toJSON());
  return {caption:words.join(' '),boxes,count:words.length};
}
function layout(boxes,width,height) {
  for(const [i,a] of boxes.entries()){
    assert(a.width>0 && a.left>=0 && a.right<=width+.01 && a.top>=0 && a.bottom<=height+.01,'outside viewport');
    for(const b of boxes.slice(i+1))assert(a.right<=b.left+.1 || b.right<=a.left+.1 ||
      a.bottom<=b.top+.1 || b.bottom<=a.top+.1,JSON.stringify({a,b}));
  }
}
async function checkPlayback(browser) {
  const page=await browser.newPage();
  await page.clock.install();
  await page.goto(pageURL);
  await page.evaluate(()=>document.fonts.ready);
  await page.evaluate(()=>film.play());
  let previous=0;
  for(const [start,end,expected] of scenes){
    const midpoint=(start+end)*500;
    await page.clock.fastForward(midpoint-previous);
    previous=midpoint;
    const caption=await page.locator('#copy').innerText();
    assert(expected.includes(caption) && caption.length>0,'autoplay timing');
    if(start===43)assert.equal(await page.locator('#art').isVisible(),false);
  }
  await page.clock.fastForward(65000-previous);
  assert.equal(await page.locator('#copy').innerText(),'when the network is down.');
  const source=await page.locator('#logo').getAttribute('src');
  assert.deepEqual(Buffer.from(source.split(',')[1],'base64'),
    fs.readFileSync(path.join(__dirname,'../../assets/logo.svg')));
  await page.close();
}
async function main(){
 const browser=await launch();
 try{
  await checkPlayback(browser);
  for(const [width,height] of [[1920,1080],[1080,1080],[390,844],[390,219]]){
   const page=await browser.newPage({viewport:{width,height}});
   await page.goto(pageURL);
   await page.evaluate(()=>document.fonts.ready);
   assert(await page.evaluate(()=>document.fonts.check('600 24px Archivo')));
   const duration=await page.evaluate(()=>window.film.duration);
   assert(duration>=58 && duration<=65);
   for(const [start,end,expected] of scenes){
    const phrases=[];
    for(let t=start;t<end;t+=.25){
     const {caption,boxes,count}=await page.evaluate(inspect,t);
     assert(count>0 && count<=8,'word limit');
     layout(boxes,width,height);
     if(caption!==phrases.at(-1))phrases.push(caption);
    }
    assert.equal(phrases.join(' '),expected);
    layout((await page.evaluate(inspect,(start+end)/2)).boxes,width,height);
   }
   await page.close();
  }
  for(const [width,height] of [[1584,396],[1128,191]]){
    const page=await browser.newPage({viewport:{width,height}});
    await page.goto(pageURL);
    const caption=await page.evaluate(async()=>{film.banner();await document.fonts.ready;
      const p=document.querySelector('#copy');return [p.innerText,p.getBoundingClientRect().left,p.getBoundingClientRect().bottom]});
    assert.equal(caption[0],scenes.at(-1)[2]);assert(caption[1]>=width*.25 && caption[2]<=height);
    await page.close();
  }
 }finally{await browser.close()}
 const media=[['landscape.mp4',1920,1080],['square.mp4',1080,1080],['personal.png',1584,396],
              ['company.png',1128,191],['contact-sheet.png',1440,810]];
 for(const [name,w,h] of media){
  const file=path.join(__dirname,name);
  const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]));
  const [s]=probe.streams;
  assert.equal(s.width,w);assert.equal(s.height,h);assert.equal(probe.streams.length,1);
  if(name.endsWith('.mp4')){
    assert.equal(s.codec_name,'h264');assert.equal(s.pix_fmt,'yuv420p');
    assert(Number(probe.format.duration)>=58 && Number(probe.format.duration)<=65);
    assert(fs.statSync(file).size<30000000);
  }else assert.equal(s.codec_name,'png');
  console.log(name,probe.format.duration || '',fs.statSync(file).size,'bytes');
 }
 console.log('PASS — nine scenes, exact copy in order, eight-word limit, viewport and overlap checks at four sizes, banners and encoded media.');
}
main().catch(e=>{console.error(e);process.exitCode=1});
