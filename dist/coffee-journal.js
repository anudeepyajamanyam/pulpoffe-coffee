/**
 * PULPOFFE — COFFEE JOURNAL (BLOG 01 – BLOG 06)
 * Renders each journal entry with its blog number, heading, one-line summary,
 * and an inline Read more / Show less toggle that expands the full article below.
 */
(() => {
  const JOURNAL_POSTS = [
    {
      num: 'BLOG 01',
      title: 'THE RIPENING OF COFFEE',
      oneLiner: 'It Begins With a Cherry.',
      blocks: [
        { type: 'p', text: 'A coffee bean has a beginning that many people never get to see. Before it is roasted, ground or brewed, it grows inside a small fruit on a coffee plant.' },
        { type: 'p', text: 'When we think about coffee, we usually picture roasted beans or a freshly prepared cup. But the journey actually begins much earlier, with a fruit known as the coffee cherry.' },
        { type: 'p', text: 'As the fruit develops, its colour changes. It starts green and gradually ripens, often turning a deep red or yellow depending on the coffee variety.' },
        { type: 'p', text: 'Inside the ripe cherry are usually two seeds. These are the coffee beans that will eventually be separated, processed and prepared for the next stages.' },
        { type: 'p', text: 'Ripening takes time, and not every cherry on a plant reaches maturity together. This is one reason why observing the crop before harvest is important.' },
        { type: 'p', text: 'The right stage of maturity gives the coffee a proper starting point. The fruit is ready for the next step, but there is still a long way to go before it becomes the coffee we know.' },
        { type: 'p', text: 'For now, it is simply a cherry growing on a branch, waiting for its turn in the harvest.' }
      ]
    },
    {
      num: 'BLOG 02',
      title: 'THE HARVEST',
      oneLiner: 'Picking the Right Cherry Makes a Difference.',
      blocks: [
        { type: 'p', text: 'Once the coffee cherries begin to ripen, the attention moves from the plant to the harvest.' },
        { type: 'p', text: 'Harvesting is one of the most important stages in coffee cultivation.' },
        { type: 'p', text: 'As the cherries mature, they do not all become ready at exactly the same time. Some remain green while others have already reached the stage suitable for picking.' },
        { type: 'p', text: 'Depending on the variety, growing region and harvesting practice, coffee may be selectively picked by hand or collected through other methods.' },
        { type: 'p', text: 'During selective picking, harvesters look for cherries that have reached the desired stage of ripeness. It takes observation and patience, particularly when the fruits on the same branch are at different stages.' },
        { type: 'p', text: 'After collection, the cherries are brought together for sorting. Damaged, unripe and unwanted fruits are separated before processing begins.' },
        { type: 'p', text: 'It is a stage that connects the work happening in the plantation to the work that follows at the processing facility.' },
        { type: 'p', text: 'A good harvest does not happen by chance. It begins with knowing what to pick and when to pick it.' }
      ]
    },
    {
      num: 'BLOG 03',
      title: 'SORTING THE HARVEST',
      oneLiner: 'Not Every Cherry Takes the Same Journey.',
      blocks: [
        { type: 'p', text: 'The harvest is collected, but before the coffee moves into processing, it needs a closer look. Once the cherries arrive from the plantation, they are sorted and cleaned to remove unwanted material and separate fruits that may not be suitable for the intended processing method.' },
        { type: 'p', text: 'This may include leaves, small branches, damaged cherries and fruits that have not ripened properly.' },
        { type: 'p', text: 'In some processing facilities, water separation or mechanical equipment may also be used to help identify differences in the harvested crop.' },
        { type: 'h4', text: 'Why does this matter?' },
        { type: 'p', text: 'Because the fruit that enters processing is the starting material for the coffee that follows. Keeping the harvest clean and sorting it carefully helps the next stages run more consistently.' },
        { type: 'p', text: 'Once sorting is complete, the cherries are ready for processing.' },
        { type: 'p', text: 'But here is something interesting: not every coffee follows the same route.' },
        { type: 'p', text: 'Some cherries are pulped, fermented and washed. Others are dried with the fruit still surrounding the beans. There are also methods that sit somewhere in between. The next stage is where these different paths begin.' }
      ]
    },
    {
      num: 'BLOG 04',
      title: 'THREE WAYS TO PROCESS COFFEE',
      oneLiner: 'One Fruit, Different Processing Journeys.',
      blocks: [
        { type: 'p', text: 'After harvesting and sorting, coffee takes a path that depends on how the fruit is processed.' },
        { type: 'p', text: 'The way coffee is handled after picking is an important part of its journey. The main processing approaches are generally known as washed, natural and honey or pulped-natural processing.' },
        { type: 'p', text: 'They all begin with the same fruit, but the way the outer layers are removed and the coffee is dried is different.' },
        { type: 'h4', text: 'The Washed Process' },
        { type: 'p', text: 'In washed processing, the outer skin and pulp are removed from the coffee cherry using a pulping machine. The beans are then handled to remove the remaining mucilage, often through fermentation and washing, before drying.' },
        { type: 'h4', text: 'The Natural Process' },
        { type: 'p', text: 'In natural processing, the coffee cherries are dried as whole fruits. The outer skin and pulp remain around the beans during drying and are removed later during milling.' },
        { type: 'h4', text: 'The Honey Process' },
        { type: 'p', text: 'Honey processing begins by removing the outer skin, while leaving some or all of the sticky mucilage around the bean during drying.' },
        { type: 'p', text: 'Despite its name, honey processing does not necessarily involve adding honey. The term refers to the sticky layer surrounding the coffee seed.' },
        { type: 'p', text: 'Each method has its own requirements and needs careful handling.' },
        { type: 'p', text: 'There is no single method that defines all good coffee. What matters is how well the coffee is processed and cared for throughout the journey.' }
      ]
    },
    {
      num: 'BLOG 05',
      title: 'THE WASHED PROCESS',
      oneLiner: 'From Fresh Cherry to Parchment Coffee.',
      blocks: [
        { type: 'p', text: 'One of the most familiar coffee-processing methods begins by removing the fruit and carefully cleaning what remains.' },
        { type: 'p', text: 'In the washed process, freshly harvested coffee cherries are first fed into a pulping machine.' },
        { type: 'p', text: 'The machine removes the outer skin and much of the fruit pulp, leaving the coffee seeds covered in a sticky layer called mucilage.' },
        { type: 'p', text: 'This layer needs to be removed before the coffee can be dried as clean parchment.' },
        { type: 'p', text: 'In traditional washed processing, the beans are placed in fermentation tanks, where natural microbial activity helps break down the mucilage. The coffee is then washed to remove the loosened material.' },
        { type: 'p', text: 'Fermentation and washing need to be managed carefully. Time, temperature and the condition of the coffee all matter.' },
        { type: 'p', text: 'Once washed, the coffee is ready to be dried with its parchment layer still around the seed.' },
        { type: 'p', text: 'That is where the name parchment coffee comes from.' },
        { type: 'p', text: 'The bean is now moving closer to its final green form, but it still needs proper drying, storage and milling.' }
      ]
    },
    {
      num: 'BLOG 06',
      title: 'DRYING AND PARCHMENT',
      oneLiner: 'Giving Coffee the Time to Dry.',
      blocks: [
        { type: 'p', text: 'After processing, coffee needs time and the right conditions before it can move forward.' },
        { type: 'p', text: 'Drying is an important stage because the moisture in the coffee needs to be reduced to a suitable level for storage and further processing.' },
        { type: 'p', text: 'In the washed method, the beans are dried with their thin parchment layer still intact. They may be spread across clean patios or raised drying beds, where airflow and regular turning help the coffee dry evenly.' },
        { type: 'p', text: 'The coffee is checked during this stage. Weather, humidity and the thickness of the coffee layer can all affect the time required.' },
        { type: 'p', text: 'Natural coffee follows a different route. Its cherries are dried whole, with the fruit surrounding the beans. Once sufficiently dried, the fruit layers are removed during hulling.' },
        { type: 'p', text: 'Honey-processed coffee is also dried with mucilage remaining around the parchment-covered beans.' },
        { type: 'p', text: 'Once the coffee has dried properly, it can be stored before moving to a mill.' },
        { type: 'p', text: 'At the mill, the parchment or dried fruit layers are removed according to the processing method. The resulting green coffee is cleaned, graded and sorted for further use and that brings us to another stage of the journey preparing coffee for roasting.' }
      ]
    }
  ];

  const host = document.getElementById('coffee-journal-list');
  if (!host) return;
  host.replaceChildren();

  JOURNAL_POSTS.forEach((post, idx) => {
    const card = document.createElement('article');
    card.className = 'journal-card';
    card.id = 'blog-' + String(idx + 1).padStart(2, '0');

    const headRow = document.createElement('div');
    headRow.className = 'journal-card-head';

    const metaWrap = document.createElement('div');
    metaWrap.className = 'journal-card-meta';

    const badge = document.createElement('span');
    badge.className = 'journal-badge';
    badge.textContent = post.num;

    const heading = document.createElement('h3');
    heading.className = 'journal-title';
    heading.textContent = `${post.num} – ${post.title}`;

    const oneLiner = document.createElement('p');
    oneLiner.className = 'journal-summary';
    oneLiner.textContent = post.oneLiner;

    metaWrap.append(badge, heading, oneLiner);

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.className = 'journal-read-btn';
    toggleBtn.setAttribute('aria-expanded', 'false');
    const bodyId = `journal-full-${idx + 1}`;
    toggleBtn.setAttribute('aria-controls', bodyId);
    toggleBtn.textContent = 'Read more →';

    headRow.append(metaWrap, toggleBtn);

    const fullBody = document.createElement('div');
    fullBody.id = bodyId;
    fullBody.className = 'journal-full-body';
    fullBody.hidden = true;

    post.blocks.forEach((blk) => {
      const el = document.createElement(blk.type === 'h4' ? 'h4' : 'p');
      el.textContent = blk.text;
      fullBody.append(el);
    });

    toggleBtn.addEventListener('click', () => {
      const isOpen = !fullBody.hidden;
      fullBody.hidden = isOpen;
      card.classList.toggle('is-open', !isOpen);
      toggleBtn.setAttribute('aria-expanded', String(!isOpen));
      toggleBtn.textContent = isOpen ? 'Read more →' : 'Show less ↑';
    });

    card.append(headRow, fullBody);
    host.append(card);
  });
})();
