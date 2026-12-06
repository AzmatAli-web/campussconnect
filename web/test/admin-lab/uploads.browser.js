import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {startAdminLab} from '../../scripts/admin-lab.js';

test('faculty PDF and marketplace photo round trips through the web portal', {timeout:180_000}, async t=>{
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  await page.setContent('<h1>Campus upload fixture</h1>');
  const pdf=await page.pdf();
  const png=await page.locator('h1').screenshot();
  const lab=await startAdminLab({port:0,scanPdf:async bytes=>{
    // Only the exact PDF generated above receives a clean verdict.
    assert.deepEqual(bytes,pdf);
  }});
  t.after(lab.close);
  async function open(actor,tab){
    await page.goto(lab.url+'/test/admin-lab/?as='+actor);
    await page.locator('.wc-sidebar nav').getByRole('button',{name:tab}).click();
  }
  const response=(method,path)=>page.waitForResponse(r=>
    r.request().method()===method && new URL(r.url()).pathname===('/api/v1'+path));
  const resourceTitle='Browser upload lecture';
  await open('faculty',/Academic Resources/i);
  const form=page.locator('form').filter({has:page.getByLabel('Lecture PDF')});
  await form.getByLabel('Resource title').fill(resourceTitle);
  await form.getByLabel('Program').fill('BSE');
  await form.getByLabel('Semester').fill('7');
  await form.getByLabel('Course code').fill('CSC494');
  const pdfInput=form.getByLabel('Lecture PDF');
  const publish=form.getByRole('button',{name:'Publish PDF notes'});
  await pdfInput.setInputFiles({name:'invalid.pdf',mimeType:'application/pdf',buffer:Buffer.from('plain text fixture')});
  const [rejected]=await Promise.all([response('POST','/resources'),publish.click()]);
  assert.equal(rejected.status(),415);
  await pdfInput.setInputFiles({name:'lecture.pdf',mimeType:'application/pdf',buffer:pdf});
  const [created]=await Promise.all([response('POST','/resources'),publish.click()]);
  assert.equal(created.status(),201);
  const pdfUrl=lab.url+'/api/v1/resources/'+(await created.json()).data.id+'/file';
  assert.equal((await page.request.get(pdfUrl)).status(),401);
  await open('student',/Academic Resources/i);
  const [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Download PDF'}).click()]);
  assert.equal(download.suggestedFilename(),'lecture.pdf');
  assert.deepEqual(await readFile(await download.path()),pdf);

  await open('student',/Marketplace/i);
  const title='Browser fixture textbook';
  const listing=page.locator('form').filter({has:page.getByLabel('Item title')});
  await listing.getByLabel('Item title').fill(title);
  await listing.getByLabel('Description').fill('Fictional textbook for the isolated campus upload test.');
  await listing.getByLabel(/Price/).fill('100');
  await listing.getByLabel(/Photo/).setInputFiles({name:'notes.txt',mimeType:'text/plain',buffer:Buffer.from('example')});
  await listing.getByRole('button',{name:'Publish listing'}).click();
  await page.getByText('Choose a JPEG, PNG or WebP photo up to 2 MB.',{exact:true}).waitFor();
  const headers={Authorization:'Bearer lab-student'};
  const feed=await page.request.get(lab.url+'/api/v1/marketplace',{headers});
  assert.equal((await feed.json()).data.length,0);
  await listing.getByLabel(/Photo/).setInputFiles({name:'textbook.png',mimeType:'image/png',buffer:png});
  const [item]=await Promise.all([response('POST','/marketplace'),listing.getByRole('button',{name:'Publish listing'}).click()]);
  assert.equal(item.status(),201);
  const imageUrl=lab.url+'/api/v1/marketplace/'+(await item.json()).data.id+'/image';
  await page.getByRole('img',{name:'Photo of '+title}).first().waitFor();
  assert.equal((await page.request.get(imageUrl)).status(),401);
  const rejectedImage=await page.request.post(imageUrl,{headers,multipart:{
    file:{name:'invalid.png',mimeType:'image/png',buffer:Buffer.from('plain text fixture')}
  }});
  assert.ok([415,422].includes(rejectedImage.status()),'invalid image bytes must be rejected');
  const otherHeaders={Authorization:'Bearer lab-registrant'};
  const replacement=await page.request.post(imageUrl,{headers:otherHeaders,multipart:{
    file:{name:'textbook.png',mimeType:'image/png',buffer:png}
  }});
  assert.equal(replacement.status(),404);
  await open('registrant',/Marketplace/i);
  const img=page.getByRole('img',{name:'Photo of '+title});
  await img.waitFor();
  assert.ok(await img.evaluate(async el=>{await el.decode();return el.naturalWidth>0;}));
  assert.deepEqual(await (await page.request.get(imageUrl,{headers:otherHeaders})).body(),png);
});
