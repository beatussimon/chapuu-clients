import { test } from 'node:test';
import assert from 'node:assert/strict';
import { activeOrders, menuItems, pageOf, slidesFor, allPages } from './tvBoard.mjs';

test('orders from every page, no duplicates, no finished or scheduled orders', async () => {
    const rows = await allPages(async path => ({data: path.includes('page=2') ?
        {results:[{id:2,state:'READY'},{id:3,state:'PAID'},{id:4,state:'COMPLETED'}]} :
        {results:[{id:1,state:'QUEUED'},{id:2,state:'PREPARING'}],next:'page2'}}), 'orders/?store=1');
    assert.deepEqual(activeOrders(rows),[{id:1,state:'QUEUED'},{id:2,state:'READY'}]);
});
test('menu limits slides to the current store and available items', () => {
    const menu = menuItems([{id:1,name:'Lunch',store:1,image:'a'}, {id:2,name:'Tea',store:2}, {id:3,name:'Soup',store:1,is_active:false}], '1');
    assert.equal(menu.length,1);
    assert.equal(slidesFor(menu,[])[0].item.photo,'a');
});
test('automatic paging covers every item and loops', () => {
    const list = Array.from({length:17}, (_,id)=>id);
    for (const size of [4,5,6]) {
        const pages = pageOf(list,size,0).pages;
        assert.deepEqual(Array.from({length:pages},(_,i)=>pageOf(list,size,i).rows).flat(),list);
        assert.equal(pageOf(list,size,pages).index,0);
    }
});
test('all products and all ads are included',()=>{
    const menu = Array.from({length:10},(_,id)=>({id,photo:String(id)}));
    const ads = [{media:'one.mp4'},{media:'two.jpg'}];
    const slides = slidesFor(menu,ads);
    assert.deepEqual(slides.filter(s=>s.item).map(s=>s.item),menu);
    assert.deepEqual(slides.filter(s=>s.ad).map(s=>s.ad),ads);
    assert.deepEqual(slidesFor([],[]),[]);
});
test('stop if pagination repeats',async()=>{
    await assert.rejects(allPages(async()=>({data:{results:[],next:'same'}}),'orders/'));
});
