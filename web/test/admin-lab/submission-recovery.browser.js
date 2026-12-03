import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {startAdminLab} from '../../scripts/admin-lab.js';

test('submission recovery against the disposable campus API', {timeout:180_000}, async t=>{
  const lab=await startAdminLab({port:0});
  t.after(lab.close);
  const browser=await chromium.launch();
  t.after(()=>browser.close());

  async function workspace(persona) {
    const context=await browser.newContext({serviceWorkers:'block'});
    await context.route('**/*', route=>new URL(route.request().url()).origin===lab.url
      ? route.continue() : route.abort());
    const page=await context.newPage();
    page.setDefaultTimeout(15_000);
    await page.goto(lab.url+'/test/admin-lab/?as='+persona);
    return page;
  }

  async function records(path,persona='admin'){
    const result=await fetch(lab.url+'/api/v1'+path,{headers:{authorization:'Bearer lab-'+persona}});
    assert.equal(result.status,200);
    return (await result.json()).data;
  }

  await t.test('lost confirmation replays one registration and consumes one seat',async()=>{
    const page=await workspace('registrant');
    const [event]=await records('/events','registrant');
    await page.getByRole('button',{name:/Explore events/}).click();
    const card=page.locator('article').filter({has:page.getByRole('heading',{name:event.title})});
    const attempts=[];
    const endpoint=lab.url+'/api/v1/events/'+event.id+'/registrations';
    await page.route(endpoint,async route=>{
      const request=route.request();
      const response=await route.fetch({maxRetries:0});
      const envelope=await response.json();
      attempts.push({key:request.headers()['idempotency-key'],status:response.status(),id:envelope.data?.id});
      // The API has already committed. Drop only the first response on its way back to React.
      if(attempts.length===1)await route.abort('connectionreset');
      else await route.fulfill({response});
    });
    await card.getByRole('button',{name:'Register',exact:true}).click();
    await card.getByRole('button',{name:'Retry registration'}).click();
    await card.getByRole('button',{name:/Confirmed/}).waitFor();
    assert.equal(attempts.length,2);
    assert.ok(attempts[0].key);
    assert.ok(attempts[0].id);
    assert.equal(attempts[0].status,201);
    assert.deepEqual(attempts[1],attempts[0]);
    const receipts=await records('/me/event-registrations','registrant');
    assert.deepEqual(receipts.map(row=>row.id),[attempts[0].id]);
    const events=await records('/events','registrant');
    assert.equal(events.find(row=>row.id===event.id).confirmedCount,event.confirmedCount+1);
  });

  await t.test('two administrators review the same pending application only once',async()=>{
    const reviewers=await Promise.all(['admin','reviewer'].map(workspace));
    const selected=[];
    for(const page of reviewers){
      await page.locator('.wc-sidebar nav').getByRole('button',{name:/Administration/}).click();
      await page.getByRole('button',{name:'Faculty verification',exact:true}).click();
      const applicant=page.getByLabel('Pending applicant');
      const option=applicant.locator('option').filter({hasText:'Test Faculty Applicant'});
      const id=await option.getAttribute('value');
      await applicant.selectOption(id);
      selected.push(id);
      await page.getByLabel('Evidence reference').fill('Fixture roster 014');
      await page.getByLabel('Review note').fill('Independently checked against the fictional faculty roster.');
      await page.getByLabel('I independently verified the faculty identity.').check();
    }
    assert.equal(selected[0],selected[1]);
    const [first,stale]=reviewers;
    await first.getByRole('button',{name:'Approve Faculty',exact:true}).click();
    await first.getByText('Faculty approved after independent evidence review.',{exact:true}).waitFor();
    const endpoint=lab.url+'/api/v1/admin/users/'+selected[0]+'/verify-faculty';
    const [response]=await Promise.all([
      stale.waitForResponse(r=>r.url()===endpoint && r.request().method()==='POST'),
      stale.getByRole('button',{name:'Approve Faculty',exact:true}).click()
    ]);
    assert.equal(response.status(),409);
    await stale.getByText(/This applicant is no longer eligible for approval/).waitFor();
    await stale.getByLabel('Pending applicant').locator('option[value="'+selected[0]+'"]').waitFor({state:'detached'});
    assert.equal(await stale.getByRole('button',{name:'Approve Faculty',exact:true}).isDisabled(),true);
    const me=await records('/me','applicant');
    assert.ok(me.activeRoles.includes('faculty'));
    const log=await records('/admin/audit-logs');
    assert.equal(log.filter(entry=>entry.action==='faculty.verified' && entry.targetId===selected[0]).length,1);
  });
});
