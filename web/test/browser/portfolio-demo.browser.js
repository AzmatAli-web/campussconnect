import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';
import {createServer} from 'vite';

test('public demo connects the three role workflows inside one tab', async t => {
  const server = await createServer({root:fileURLToPath(new URL('../../',import.meta.url)),
    envFile:false,server:{host:'127.0.0.1',port:0,hmr:false}});
  t.after(()=>server.close());
  await server.listen();
  const origin='http://127.0.0.1:'+server.httpServer.address().port;
  const browser=await chromium.launch(process.env.CAMPUS_BROWSER_EXECUTABLE ?
    {executablePath:process.env.CAMPUS_BROWSER_EXECUTABLE} : {});
  t.after(()=>browser.close());
  const context=await browser.newContext({viewport:{width:390,height:844}});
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
  await page.goto(origin);
  await page.getByRole('link',{name:'Try the portfolio demo'}).click();
  const button=(name)=>page.getByRole('button',{name});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await button(/^Society Manager/).click();
  const entrance=page.locator('.demo-grid');
  assert.equal(await entrance.evaluate(el=>getComputedStyle(el).animationName),'campus-enter');
  await page.emulateMedia({reducedMotion:'reduce'});
  assert.equal(await entrance.evaluate(el=>getComputedStyle(el).animationName),'none');
  await page.getByLabel('Event title').fill('Design meetup');
  await page.getByLabel('Venue').fill('Demo Hall');
  await button('Publish event').click();
  await button('Switch role').click();
  await button(/^Student/).click();
  const meetup=page.getByRole('article').filter({hasText:'Design meetup'});
  await meetup.getByRole('button',{name:'Register'}).click();
  assert.ok(await meetup.getByRole('button',{name:'Registered'}).isDisabled());
  await button('Switch role').click();
  await button(/^Society Manager/).click();
  await page.getByText('Attendee roster (1)').click();
  await page.getByText('Demo Student 1',{exact:true}).waitFor();
  await button('Switch role').click();
  await button(/^Faculty/).click();
  await page.getByLabel('Title',{exact:true}).fill('Lab schedule');
  await page.getByLabel('Message').fill('Meet in Demo Hall today.');
  await button('Publish announcement').click();
  await page.getByRole('heading',{name:'Lab schedule'}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const other=await context.newPage();
  await other.goto(origin+'/?demo=1');
  await other.getByRole('button',{name:/^Student/}).click();
  await other.getByRole('heading',{name:'Campus events'}).waitFor();
  assert.equal(await other.getByText('Design meetup').count(),0);
  await button('Reset demo').click();
  await button(/^Student/).click();
  assert.equal(await page.getByText('Lab schedule').count(),0);
  assert.equal(await page.getByText('Design meetup').count(),0);
  assert.deepEqual(unexpected,[]);
});
