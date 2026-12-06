import assert from 'node:assert/strict';
import {test} from 'node:test';
import {chromium} from 'playwright';
import {startAdminLab} from '../../scripts/admin-lab.js';

test('finance officer issues an invoice and the owner sees the recorded receipts', {timeout:180_000}, async t=>{
  const lab=await startAdminLab({port:0});
  t.after(lab.close);
  const browser=await chromium.launch();
  t.after(()=>browser.close());
  const page=await browser.newPage();
  page.setDefaultTimeout(15_000);
  const email='student@campus.example.test';
  const title='Disposable laboratory fee';
  const api=lab.url+'/api/v1';
  const nav=page.getByRole('navigation',{name:'Campus workspace'});
  async function openFees(actor){
    await page.goto(lab.url+'/test/admin-lab/?as='+actor);
    await nav.getByRole('button',{name:/Fees & dues/}).click();
  }
  await openFees('finance');
  await page.getByLabel('Student email',{exact:true}).fill(email);
  await page.getByLabel('Invoice number').fill('LAB-FEE-0001');
  await page.getByLabel('Invoice title').fill(title);
  await page.getByLabel('Due date').fill(new Date(Date.now()+7*86400000).toISOString().slice(0,10));
  await page.getByLabel('Amount (whole PKR)').fill('1000');
  const [issued]=await Promise.all([
    page.waitForResponse(r=>r.url()===api+'/finance/fees'&&r.request().method()==='POST'),
    page.getByRole('button',{name:'Issue invoice'}).click()
  ]);
  assert.equal(issued.status(),201);
  const invoice=(await issued.json()).data;
  const card=page.getByRole('article').filter({hasText:title});
  await card.getByText('Unpaid',{exact:true}).waitFor();
  async function record(amount,ref,status){
    await card.getByLabel('Verified amount (PKR)').fill(String(amount));
    await card.getByLabel('Receipt reference').fill(ref);
    page.once('dialog',dialog=>dialog.accept());
    await card.getByRole('button',{name:'Record verified offline payment'}).click();
    await card.getByText(status,{exact:true}).waitFor();
  }
  await record(400,'LAB-RECEIPT-001','Partially recorded');
  const payments=api+'/finance/fees/'+invoice.id+'/payments';
  const headers=actor=>({Authorization:'Bearer lab-'+actor});
  const payment={amountPkr:400,receiptRef:'LAB-RECEIPT-001'};
  const duplicate=await page.request.post(payments,{headers:headers('finance'),data:payment});
  assert.equal(duplicate.status(),409);
  assert.equal((await duplicate.json()).error.code,'RECEIPT_ALREADY_RECORDED');
  const excess=await page.request.post(payments,{headers:headers('finance'),data:{...payment,amountPkr:601,receiptRef:'LAB-EXCESS'}});
  assert.equal(excess.status(),409);
  assert.equal((await excess.json()).error.code,'FEE_OVERPAYMENT');
  for(const actor of ['student','faculty','admin']){
    const denied=await page.request.post(payments,{headers:headers(actor),data:payment});
    assert.equal(denied.status(),403,actor);
  }
  await record(600,'LAB-RECEIPT-002','Fully recorded');
  await openFees('student');
  await card.getByText('Fully recorded',{exact:true}).waitFor();
  await card.getByText('PKR 0',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Issue invoice'}).count(),0);
  await card.getByRole('button',{name:'View recorded payments'}).click();
  await card.getByText(/LAB-RECEIPT-001/).waitFor();
  await card.getByText(/LAB-RECEIPT-002/).waitFor();
  await openFees('registrant');
  await page.getByRole('heading',{name:'No fee records yet'}).waitFor();
  const privateHistory=await page.request.get(api+'/me/fees/'+invoice.id+'/payments',{headers:headers('registrant')});
  assert.equal(privateHistory.status(),404);
});
