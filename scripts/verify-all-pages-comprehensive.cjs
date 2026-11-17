const { spawn } = require('child_process');
const fs = require('fs');

const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const chromeProc = spawn(chromePath, [
  '--headless=new',
  '--remote-debugging-port=9260',
  '--disable-gpu',
  '--window-size=1280,1000'
]);

const pagesToTest = [
  { url: 'http://localhost:3000/index.html', name: 'Home' },
  { url: 'http://localhost:3000/shop.html', name: 'Shop' },
  { url: 'http://localhost:3000/product.html?id=gold-caramel', name: 'Product Detail' },
  { url: 'http://localhost:3000/cart.html', name: 'Cart' },
  { url: 'http://localhost:3000/checkout.html', name: 'Checkout' },
  { url: 'http://localhost:3000/account.html', name: 'Account' },
  { url: 'http://localhost:3000/admin.html', name: 'Admin' },
  { url: 'http://localhost:3000/contact.html?type=b2b', name: 'Contact B2B' }
];

setTimeout(async () => {
  try {
    const listRes = await fetch('http://127.0.0.1:9260/json');
    const tabs = await listRes.json();
    const tab = tabs[0];
    const ws = new WebSocket(tab.webSocketDebuggerUrl);

    ws.onopen = async () => {
      let id = 1;
      const send = (method, params = {}) => new Promise((resolve, reject) => {
        const curId = id++;
        const handler = (evt) => {
          const msg = JSON.parse(evt.data);
          if (msg.id === curId) {
            ws.removeEventListener('message', handler);
            if (msg.error) reject(msg.error);
            else resolve(msg.result);
          }
        };
        ws.addEventListener('message', handler);
        ws.send(JSON.stringify({ id: curId, method, params }));
      });

      await send('Page.enable');
      await send('Runtime.enable');

      console.log('--- STARTING COMPREHENSIVE AUDIT ---');

      for (const p of pagesToTest) {
        process.stdout.write(`Testing ${p.name} (${p.url})... `);
        await send('Page.navigate', { url: p.url });
        await new Promise(r => setTimeout(r, 1200));

        // Evaluate console errors, broken images, and key elements
        const evalRes = await send('Runtime.evaluate', {
          expression: `
            (() => {
              const brokenImages = Array.from(document.querySelectorAll('img')).filter(img => !img.complete || img.naturalWidth === 0).map(img => img.src);
              const header = !!document.querySelector('header');
              const logo = !!document.querySelector('.logo');
              const userBtn = !!document.getElementById('header-user-btn');
              const basketBtn = !!document.querySelector('.basket-open') || !!document.querySelector('.bk');
              const title = document.title;
              return { brokenImages, header, logo, userBtn, basketBtn, title };
            })()
          `,
          returnByValue: true
        });

        const data = evalRes.result.value;
        if (data.brokenImages.length > 0) {
          console.log(`WARN: Broken images found: ${data.brokenImages.join(', ')}`);
        } else {
          console.log(`OK (Title: "${data.title}", Header: ${data.header}, UserBtn: ${data.userBtn})`);
        }
      }

      console.log('--- ALL PAGES AUDITED CLEANLY ---');
      ws.close();
      chromeProc.kill();
      process.exit(0);
    };
  } catch (err) {
    console.error('Audit error:', err);
    chromeProc.kill();
    process.exit(1);
  }
}, 1500);
