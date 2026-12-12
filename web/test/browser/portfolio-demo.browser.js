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
  const openPage=name=>nav.getByRole('button',{name,exact:true}).click();
  const switchRole=role=>page.getByLabel('View as').selectOption(role);
  await page.getByRole('button',{name:'Complete Database design report'}).click();
  await page.getByRole('button',{name:'Undo',exact:true}).click();
  await page.getByRole('button',{name:'Complete Database design report'}).waitFor();
  await openPage('Messages');
  await page.getByRole('button',{name:'Block',exact:true}).click();
  await page.getByRole('button',{name:'Unblock',exact:true}).click();
  await page.getByRole('button',{name:'Block',exact:true}).waitFor();
  await page.getByLabel('Recipient campus email').fill('demo@campus.example');
  await page.getByRole('button',{name:'Request conversation'}).click();
  await page.getByText('demo@campus.example',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Open conversation'}).click();
  await page.getByLabel('Your message').fill('Hello campus');
  await page.getByRole('button',{name:'Send message'}).click();
  await page.getByText('Hello campus',{exact:true}).waitFor();
  await openPage('Campus Calendar');
  await page.getByRole('button',{name:'Ask AI about campus or coursework'}).click();
  await page.getByLabel('Close chat').click();
  await openPage('Societies');
  await page.getByRole('button',{name:'Request to join'}).click();
  await page.getByRole('button',{name:'Cancel request'}).waitFor();
  await switchRole('societyManager');
  await openPage('Societies');
  await page.getByRole('button',{name:'Approve',exact:true}).click();
  await page.getByText('Member approved.').waitFor();
  await switchRole('staff');
  await openPage('Complaints');
  await page.getByLabel('Case status').selectOption('submitted');
  await page.getByRole('button',{name:/In review/}).click();
  await page.getByText('No matching complaints').waitFor();
  await page.getByLabel('Case status').selectOption('in_review');
  await page.getByLabel('Response for student').fill('Replaced the cable in Lab 3.');
  await page.getByRole('button',{name:/Resolved/}).click();
  await page.getByText('No matching complaints').waitFor();
  await switchRole('student');
  await openPage('Notifications');
  const notice=page.getByRole('article').filter({hasText:'Computing Society'});
  await notice.getByRole('button',{name:'View section'}).click();
  await page.getByRole('button',{name:'Leave society'}).waitFor();
  await openPage('Complaints');
  await page.getByText('Replaced the cable in Lab 3.').waitFor();
  await openPage('Overview');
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
  const prompts=[];
  await page.route('**/api/chat',route=>{
    prompts.push(route.request().postDataJSON());
    return route.fulfill({json:{answer:'Try the Study Planner.'}});
  });
  await page.getByRole('button',{name:'Ask AI',exact:true}).click();
  const chat=page.getByRole('dialog',{name:'Ask AI'});
  await chat.getByLabel('Ask Gemini').fill('Help me study');
  await chat.getByLabel('Send question').click();
  await chat.getByText('Try the Study Planner.').waitFor();
  await chat.getByLabel('Ask Gemini').fill('How?');
  await chat.getByLabel('Ask Gemini').press('Enter');
  await chat.getByText('Try the Study Planner.').nth(1).waitFor();
  assert.deepEqual(prompts[1],{question:'How?',history:['Help me study','Try the Study Planner.']});
  await page.keyboard.press('Escape');
  await chat.waitFor({state:'hidden'});
  await page.getByRole('button',{name:'Campus menu',exact:true}).click();
  await nav.getByRole('button',{name:/My profile/}).click();
  await page.getByLabel('Full name').waitFor();
  await page.getByRole('button',{name:'Campus menu',exact:true}).click();
  await page.getByRole('link',{name:'Exit demo'}).click();
  await page.getByRole('link',{name:'Explore the full CampusConnect demo'}).waitFor();
  assert.deepEqual(errors,[]);
  assert.deepEqual(unexpected,[]);
});
