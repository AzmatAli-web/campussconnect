import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

test('public demo opens the real workspace and isolates visitors from campus services', async t => {
  const server = await createServer({root:fileURLToPath(new URL('../../',import.meta.url)),
    envFile:false,server:{host:'127.0.0.1',port:0,hmr:false}});
  t.after(()=>server.close());
  await server.listen();
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  const browser=await chromium.launch(process.env.CAMPUS_BROWSER_EXECUTABLE ?
    {executablePath:process.env.CAMPUS_BROWSER_EXECUTABLE} : {});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:1360,height:844}});
  const unexpected=[];
  await context.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin || url.pathname.startsWith('/api/')){
      unexpected.push(url.hostname+url.pathname);
      return route.abort();
    }
    return route.continue();
  });
  const page=await context.newPage();
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('websocket',socket=>{if(new URL(socket.url()).host!==new URL(origin).host || new URL(socket.url()).pathname!=='/')unexpected.push(socket.url());});
  await page.goto(origin);
  await page.getByRole('link',{name:'Explore the full CampusConnect demo'}).click();
  const nav=page.getByRole('navigation',{name:'Campus workspace'});
  await page.getByRole('button',{name:'Search pages'}).click();
  await page.getByLabel('Page name').fill('assignment');
  await page.keyboard.press('Enter');
  await page.getByLabel('Assignment title').waitFor();
  assert.equal(await page.getByRole('dialog').count(),0);
  await nav.getByRole('button',{name:'Overview'}).click();
  const visited=new Set();
  for(const role of ['student','faculty','societyManager','staff','financeOfficer','admin']){
    await page.getByLabel('View as').selectOption(role);
    await page.getByRole('heading',{name:'Your campus at a glance'}).waitFor();
    for(const button of await nav.getByRole('button').all()){
      const label=await button.innerText();
      if(visited.has(label))continue;
      await button.click();
      await page.locator('main .wc-panel:visible, main form:visible, main section:visible').first().waitFor({timeout:5000});
      visited.add(label);
      if(label.includes('Explore events')){
        await page.getByRole('article').filter({hasText:'Campus project showcase'}).getByRole('button',{name:'Register',exact:true}).click();
        await page.getByRole('button',{name:'✓ Confirmed'}).waitFor();
      }
    }
  }
  assert.equal(visited.size,20);
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:'Campus menu',exact:true}).click();
  await nav.getByRole('button',{name:/My profile/}).click();
  await page.getByLabel('Full name').waitFor();
  await page.getByRole('button',{name:'Campus menu',exact:true}).click();
  await page.getByRole('link',{name:'Exit demo'}).click();
  await page.getByRole('link',{name:'Explore the full CampusConnect demo'}).waitFor();
  assert.deepEqual(errors,[]);
  assert.deepEqual(unexpected,[]);
});
