(async()=>{
  let response=await fetch('/api/site-content').catch(()=>null);
  if(!response||!response.ok)return;
  const data=await response.json();
  const headline=document.querySelector('.hero-headline')||document.querySelector('#film-phase-a h1');
  if(headline&&data.headline&&data.headline!=='Rooted in earth.\nCrafted for\nyour cup.'){
    headline.replaceChildren();
    const lines=data.headline.split('\n');
    lines.forEach((line,index)=>{
      if(index)headline.append(document.createElement('br'));
      const piece=document.createElement(index===lines.length-1?'span':'span');
      if(index===lines.length-1)piece.className='soft-accent';
      piece.textContent=line;headline.append(piece);
    });
  }
  const introEl=document.querySelector('.hero-sub')||document.querySelector('.film-description');
  if(introEl&&data.intro&&data.intro!=='Good coffee begins long before the first sip. Discover a world of flavour, from our roots to your ritual.'){
    introEl.textContent=data.intro;
  }
  const footer=document.querySelector('footer .w>div:nth-child(3)')||document.querySelector('.footer-top>div:last-child');
  if(footer)for(const [key,label] of Object.entries({instagram:'Instagram',facebook:'Facebook',linkedin:'LinkedIn',youtube:'YouTube'})){
    if(!data[key])continue;
    if(footer.querySelector(`a[href="${data[key]}"]`))continue;
    const link=document.createElement('a');link.href=data[key];link.target='_blank';link.rel='noopener';link.textContent=label;footer.append(link);
  }
})().catch(()=>{});
