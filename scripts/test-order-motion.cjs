const { chromium }=require('playwright'),assert=require('node:assert/strict');
// Run with a local Vite development server and a synthetic receipt from test-receipts.cjs.
const root=process.argv[2],r=process.argv[3];
if (!root || !r) throw new Error('Specify screenshot directory and synthetic receipt directory');
(async()=>{
 const browser=await chromium.launch({headless:true});
 const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'});
 const errors=[],sockets=[],posts=[];
 let resolvePost,resolveDetails;
 let feed=[],stage='AWAITING_PAYMENT';
 const user={id:555,username:'test',role:'CUSTOMER',phone_number:'+255712345678'};
 const store={id:17,name:'Chapuu Kitchen',store_type:'RESTAURANT',is_active:true,payment_methods:[{id:3,provider:'M-Pesa',account_number:'123456'}]};
 const details=()=>({id:152, store:17, store_name:store.name,store_phone:'55555555',state:stage,total_amount:14200,
 fulfillment_mode:stage==='OUT_FOR_DELIVERY'?'DELIVERY':'TAKEAWAY',items:[],created_at:new Date().toISOString(),has_review:true});
 await page.addInitScript(({user,store})=>{
  const payload=btoa(JSON.stringify({exp:Math.ceil(Date.now()/1000)+3600,user_id:user.id}));
  const state={currentUser:user,userRole:'CUSTOMER',token:'fake.'+payload+'.test',selectedStore:store,cart:[{id:11,name:'Tea',quantity:1,price:14200,store,product:{id:11,name:'Tea',price:14200}}]};
  localStorage.setItem('chapuu-storage',JSON.stringify({version:0,state}));
  localStorage.setItem('theme','dark');
 },{user,store});
 page.on('pageerror',e=>{errors.push(e.message);console.log('page error',e.message.slice(0,110))});
 await page.routeWebSocket('**/*',ws=>sockets.push(ws));
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url()),p=url.pathname;
  if(!p.startsWith('/api/') && url.hostname==='localhost' && url.port==='5173' && !p.startsWith('/media/'))return route.continue();
  if(!p.startsWith('/api/'))return route.abort();
  let body=[];
  if(p.includes('/users/me/'))body=user;
  if(p==='/api/stores/17/')body=store;
  if(p==='/api/notices/inbox/')body={events:[],notices:[{id:1,title:'New'}],has_live_order:!!feed.length,live_orders:feed};
  if(p==='/api/orders/' && req.method()==='POST'){
   posts.push(req.headers()['idempotency-key']);
   const {status,json}=await new Promise(r=>{resolvePost=r;});
   return route.fulfill({status,json});
  }
  if(p==='/api/orders/152/'){
    if(!resolveDetails)await new Promise(r=>{resolveDetails=r});
    body=details();
  }
  return route.fulfill({json:body});
 });
 page.setDefaultTimeout(13000);
 const snap=async name=>page.screenshot({path:root+'/'+name+'.png'});
 const wait=ms=>page.waitForTimeout(ms);
 try{
   await page.goto('http://localhost:5173/checkout',{waitUntil:'domcontentloaded'});
   await page.getByPlaceholder(/Paid via/).fill('TEST-REFERENCE-1');
   await page.locator('input[type=file]').setInputFiles(r+'/receipt.jpg');
   await page.getByText(/Preview receipt/).waitFor();
   await page.getByText('Place Order',{exact:true}).click();
   await page.locator('.om-wide').waitFor();await wait(370);await snap('ticket');
   await wait(965);await snap('flight');
   const plane=await page.locator('.om-plane').boundingBox();assert.ok(plane.width>0 && plane.x>=0);
   assert.equal(await page.locator('.om-success').count(),0);
   resolvePost({status:503,json:{detail:'Please try again.'}});
   await page.getByText(/Preview receipt/).waitFor();console.log('failed request kept receipt');
   await page.getByText('Place Order',{exact:true}).click();await page.locator('.om-wide').waitFor();await wait(350);
   assert.equal(posts.length,2);assert.ok(posts[1]);assert.equal(posts[0],posts[1]);
   resolvePost({status:201,json:{id:152}});
   await page.locator('.om-success').waitFor();await wait(350);
   assert.equal(await page.getByText('Please try again.').count(),0);
   assert.equal(await page.locator('.om-landing').count(),1);
   assert.equal(await page.getByText(/Order received/).count(),1);
   resolveDetails();
   await page.getByText('Track order').waitFor();await wait(500);await snap('land');
   await page.getByText('Track order').click();
   await page.locator('.om-lens').waitFor();await wait(410);await snap('proof');
   const tracker=sockets.filter(ws=>ws.url().includes('/ws/order/152/')).at(-1);
   assert.ok(tracker);
   for(const [next,cls] of [['PAID','stamp'],['QUEUED','swing'],['PREPARING','pan'],['READY','bag'],['OUT_FOR_DELIVERY','ride']]){
    stage=next;tracker.send(JSON.stringify({type:'order_update',message:{state:stage}}));
    await page.locator('.om-'+cls).waitFor();await wait(410);await snap(cls);
    if(cls==='pan'){
      await page.evaluate(()=>{window.scrollTo(0,document.body.scrollHeight);});
      await wait(220);
      const offscreen=await page.locator('.om-art').evaluate(el=>el.getBoundingClientRect().bottom<0);
      if(offscreen)assert.ok(await page.locator('.om-art').evaluate(el=>el.hasAttribute('data-paused')));
      await page.evaluate(()=>window.scrollTo(0,0));
    }
   }
   console.log('tracking updates passed');
   stage='PREPARING';feed=[details()];
   await page.locator('a[href="/"]').first().click();
   await page.evaluate(()=>window.dispatchEvent(new Event('chapuu:inbox')));
   await page.locator('.om-dock').waitFor({timeout:9000});
   await wait(600);await snap('dock');
   const inbox=sockets.filter(ws=>ws.url().includes('/ws/inbox/')).at(-1);
   assert.ok(inbox);const openCount=sockets.length;
   feed=[details(),{...details(),id:163,state:'READY'}];inbox.send(JSON.stringify({type:'orders'}));
   await page.locator('.om-all').waitFor();await wait(340);await snap('multi');
   assert.equal(await page.locator('.om-main').getAttribute('href'),'/order/track/163');
   assert.equal(sockets.length,openCount);
   for(const width of [320,390,768,1366]){
     await page.setViewportSize({width,height:812});await wait(300);
     const rect=await page.locator('.om-dock').boundingBox();
     assert.ok(rect.x>=0 && rect.x+rect.width<=width+.1);
     for(const selector of ['.mobile-cart','.inbox-bubble','.bottom-nav']){
       const item=page.locator(selector).first();
       if(await item.isVisible()){
        const a=await item.boundingBox();
        assert.ok(rect.x+rect.width<=a.x||a.x+a.width<=rect.x||rect.y+rect.height<=a.y||a.y+a.height<=rect.y,selector+' overlaps at '+width);
       }
     }
   }
   await snap('desktop');
   await page.evaluate(()=>{ localStorage.setItem('theme','light');document.documentElement.dataset.themePreference='light';document.documentElement.dataset.theme='light'; });await wait(350);await snap('light');
   await page.emulateMedia({reducedMotion:'reduce'});
   assert.equal(await page.locator('.om').first().evaluate(el=>el.getAnimations({subtree:true}).length),0);
   feed=[];inbox.send(JSON.stringify({type:'orders'}));await page.locator('.om-dock').waitFor({state:'detached'});
   console.log('Multiple orders, live removal, no extra socket, four screen sizes, reduced motion passed');
   await page.setViewportSize({width:375,height:795});
   feed=[details()];
   await page.reload({waitUntil:'domcontentloaded'});
   await page.locator('.om-dock').waitFor({timeout:18000});
   await wait(500);await snap('cartdock');
   assert.equal(await page.locator('.mobile-cart').count(),1);
   const cart=await page.locator('.mobile-cart').boundingBox(),dock=await page.locator('.om-dock').boundingBox();
   assert.ok(cart.y>=dock.y+dock.height);
   await page.locator('.om-main').click();
   await page.locator('.om-pan').waitFor();
   console.log('Cart clearance, rehydration and direct tracker navigation passed');
   assert.deepEqual(errors,[]);
 }catch(e){
   await snap('failure');console.log('Location',new URL(page.url()).pathname,(await page.locator('body').innerText()).slice(0,330));throw e;
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message.slice(0,400));process.exitCode=1})
