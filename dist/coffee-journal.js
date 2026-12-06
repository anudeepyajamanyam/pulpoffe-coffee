/**
 * PULPOFFE — COFFEE JOURNAL & STORY EXPANDABLE CHAPTERS
 * Shared card renderer for:
 *  - craft.html (#coffee-journal-list): BLOG 01 – BLOG 06 (expandable with right-hand photo)
 *  - story.html (#story-heritage-list & #story-pulpoffe-list): Compact grid cards without chapter badges
 */
(() => {
  const JOURNAL_POSTS = [
    {
      num: 'BLOG 01',
      title: 'THE RIPENING OF COFFEE',
      oneLiner: 'It Begins With a Cherry.',
      image: 'media/journal/blog-01-ripening.webp',
      imageAlt: 'Coffee cherries ripening through green, amber, and deep red stages on a Kodagu coffee branch',
      imageCaption: 'Cherries maturing from green to deep red on our Kodagu estate branches.',
      extraImages: [
        {
          src: 'media/journal/estate-cherries-red.webp',
          alt: 'Sun-dappled coffee cherries turning bright red among estate leaves',
          caption: 'Gradual cherry ripening'
        },
        {
          src: 'media/journal/estate-cherries-clusters.webp',
          alt: 'Deep ruby-purple clusters of mature coffee berries on the branch',
          caption: 'Deep crimson maturity'
        }
      ],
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
      image: 'media/journal/blog-02-harvest.webp',
      imageAlt: 'Dense clusters of ripe red coffee cherries ready for selective picking in Kodagu',
      imageCaption: 'Ripe crimson cherries ready for selective hand picking.',
      extraImages: [
        {
          src: 'media/journal/estate-branch-sunlight.webp',
          alt: 'Lush sunlit coffee branches heavy with red berries in the plantation',
          caption: 'Selective picking rows'
        },
        {
          src: 'media/journal/estate-canopy-fresh.webp',
          alt: 'Highland forest shade canopy above Kodagu coffee bushes during harvest season',
          caption: 'Kodagu shade canopy'
        }
      ],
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
      image: 'media/journal/blog-03-sorting.webp',
      imageAlt: 'Coffee plantation workers sorting freshly harvested cherries into buckets along a shaded estate path',
      imageCaption: 'Inspecting and separating harvested cherries before processing begins.',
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
      image: 'media/journal/blog-04-processing.webp',
      imageAlt: 'Three woven bamboo trays showing washed parchment beans, honey-process beans, and whole natural coffee cherries side by side',
      imageCaption: 'Washed parchment, honey-process, and whole natural cherries side by side.',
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
      image: 'media/journal/blog-05-washed.webp',
      imageAlt: 'Freshly depulped coffee beans submerged and washed in crystal-clear mountain water inside a stone washing trough',
      imageCaption: 'Washing depulped coffee seeds clean in mountain spring water.',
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
      image: 'media/journal/blog-06-parchment.webp',
      imageAlt: 'Golden parchment coffee beans spread evenly across a raised bamboo drying bed in dappled estate sunlight',
      imageCaption: 'Raised drying beds bring parchment coffee down to balanced moisture.',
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

  const STORY_HERITAGE = [
    {
      heading: 'A JOURNEY THAT BEGAN LONG BEFORE US.',
      oneLiner: 'Coffee has travelled through centuries, crossed borders and become part of everyday life in places far beyond where it first grew.',
      blocks: [
        { type: 'p', text: 'What began among the highlands of East Africa gradually found its way into different cultures, traditions and communities. Along the way, it reached India, became part of the southern hills and found a lasting place in regions such as Kodagu.' },
        { type: 'p', text: 'Today, coffee means different things to different people. For some, it is a daily habit. For others, it is something to explore, understand and appreciate.' },
        { type: 'p', text: 'At Pulpoffe, we are part of this continuing journey.' }
      ]
    },
    {
      heading: 'WHERE IT ALL BEGAN',
      oneLiner: 'From the Forests of Ethiopia to the Coffee Houses of Yemen.',
      blocks: [
        { type: 'p', text: 'The origins of coffee can be traced to Ethiopia, where coffee plants grew naturally in the highland forests.' },
        { type: 'p', text: 'There are many stories about how people first discovered coffee. The well-known tale of a goat herder noticing the energy of his animals is one of them, although it is better understood as folklore rather than established history.' },
        { type: 'p', text: 'The story becomes more firmly documented when we look towards Yemen.' },
        { type: 'p', text: 'By the fifteenth century, coffee was being cultivated and consumed there. It became particularly important among communities who valued it for helping them remain awake during long hours of prayer and study.' },
        { type: 'p', text: 'The drink slowly moved beyond these circles. Trade routes helped carry coffee to other cities and regions, and places such as Mocha became closely associated with its growing trade.' },
        { type: 'p', text: 'It was the beginning of coffee\'s journey into the wider world.' }
      ]
    },
    {
      heading: 'A DRINK THAT TRAVELLED THE WORLD',
      oneLiner: 'From Local Tradition to a Global Favourite.',
      blocks: [
        { type: 'p', text: 'As trade expanded, coffee travelled through the Middle East and North Africa before reaching Europe.' },
        { type: 'p', text: 'Coffee houses began appearing in major cities. They became places where people met, exchanged ideas, discussed business and spent time together.' },
        { type: 'p', text: 'By the seventeenth century, coffee was becoming familiar in different parts of Europe. It eventually travelled even further, and cultivation began spreading to other tropical regions.' },
        { type: 'p', text: 'What makes the history interesting is that coffee never remained exactly the same wherever it went.' },
        { type: 'p', text: 'Different places developed their own ways of growing, preparing and enjoying it. Over time, coffee became more than a drink. It became part of local culture.' }
      ]
    },
    {
      heading: 'COFFEE ARRIVES IN INDIA',
      oneLiner: 'Seven Seeds and the Beginning of an Indian Coffee Tradition.',
      blocks: [
        { type: 'p', text: 'One of the best-known stories in Indian coffee history is associated with Baba Budan.' },
        { type: 'p', text: 'According to the traditional account, around 1600 AD, Baba Budan brought seven coffee seeds from Mocha in Yemen and planted them in the hills now known as Baba Budan Giri in Karnataka.' },
        { type: 'p', text: 'The seven seeds are remembered as an important beginning in India\'s coffee-growing story.' },
        { type: 'p', text: 'For many years, coffee remained a relatively small-scale crop, grown in gardens and local plantations. During the eighteenth century, commercial coffee plantations began developing across parts of southern India.' },
        { type: 'p', text: 'The industry gradually grew, and the hills of Karnataka became closely associated with coffee cultivation.' },
        { type: 'p', text: 'Today, India has its own identity in the coffee world, with different growing regions, varieties and traditions.' }
      ]
    },
    {
      heading: 'COFFEE FINDS ITS PLACE IN KODAGU',
      oneLiner: 'The Hills, the Plantations and a Changing Landscape.',
      blocks: [
        { type: 'p', text: 'As commercial coffee cultivation expanded in southern India, Kodagu became an important part of the region\'s coffee story.' },
        { type: 'p', text: 'The district\'s history with coffee developed over generations. During the nineteenth century, plantation activity expanded, changing the agricultural landscape and creating a strong association between the region and coffee.' },
        { type: 'p', text: 'Coffee became part of the working life of many communities in Kodagu.' },
        { type: 'p', text: 'The plantations, the growing seasons and the harvest brought their own rhythm to the region. Coffee cultivation was influenced by the land, weather and the people who worked through each stage of the crop.' },
        { type: 'p', text: 'Even today, when people speak about coffee from Karnataka, Kodagu remains one of the regions that comes to mind.' },
        { type: 'p', text: 'Its connection with coffee is not simply about producing a crop. It is also about the people, the landscape and the traditions that have grown alongside it.' }
      ]
    }
  ];

  const STORY_PULPOFFE = [
    {
      heading: 'HOW IT ALL STARTED',
      oneLiner: 'An Idea Between Two College Friends.',
      blocks: [
        { type: 'p', text: 'Some businesses begin with a detailed plan. Others begin with a simple conversation.' },
        { type: 'p', text: 'Pulpoffe began during our college days, when my partner and I started exploring the idea of building something of our own.' },
        { type: 'p', text: 'We knew we wanted to start a business, but we were still figuring out what that business would be.' },
        { type: 'p', text: 'With Coorg being my native place, coffee felt like a natural place to start looking. It was an industry with a strong connection to the region, an established market and plenty of possibilities to explore.' },
        { type: 'p', text: 'That curiosity led us to take a closer look at the coffee business.' }
      ]
    },
    {
      heading: 'FINDING OUR PLACE IN THE MARKET',
      oneLiner: 'Looking Beyond the Usual Cup.',
      blocks: [
        { type: 'p', text: 'As we started understanding the market, we realised there were several ways to enter the coffee business.' },
        { type: 'p', text: 'Roasted coffee, coffee powder, instant coffee and different blends all had their own markets. After looking at the possibilities, we felt instant coffee would be a practical starting point for us.' },
        { type: 'p', text: 'It gave us an opportunity to introduce our products to customers while leaving room to explore other varieties as the business grew.' },
        { type: 'p', text: 'We also noticed something about the way many newer coffee brands were approaching the market. A lot of the activity we came across was focused on online selling.' },
        { type: 'p', text: 'We saw an opportunity to approach things differently. Rather than depending only on Instagram or online platforms, we wanted people to find our coffee in the stores they already visited.' }
      ]
    },
    {
      heading: 'TAKING THE FIRST STEP',
      oneLiner: 'From an Idea to Store Shelves.',
      blocks: [
        { type: 'p', text: 'We decided to take the offline route.' },
        { type: 'p', text: 'The idea was simple: get our coffee into physical stores, reach people through everyday shopping and build the brand one customer at a time.' },
        { type: 'p', text: 'It meant going beyond having a product online. We had to think about how the coffee would reach retailers, how it would be presented on shelves and how people would discover it.' },
        { type: 'p', text: 'That became the beginning of our journey into offline retail. There was a lot to understand along the way, but every step helped us get a little clearer about the kind of coffee business we wanted to build.' }
      ]
    },
    {
      heading: 'WHAT PULPOFFE IS TODAY',
      oneLiner: 'Still Growing. Still Exploring Coffee.',
      blocks: [
        { type: 'p', text: 'What began as an idea between two college friends has grown into an ambition to build a complete coffee brand.' },
        { type: 'p', text: 'We started with instant coffee, but we never wanted our journey to stop with just one category.' },
        { type: 'p', text: 'Today, our vision brings together different kinds of coffee, including pure instant coffee, coffee and chicory blends, roasted coffee, flavoured varieties and specialty selections.' },
        { type: 'p', text: 'We want to offer choices for people who enjoy their everyday coffee just as much as those who like discovering something different.' },
        { type: 'p', text: 'Our connection to Coorg continues to inspire the way we look at coffee. At the same time, we want Pulpoffe to reach beyond one region and become a brand that people can discover in stores and markets across India and internationally.' },
        { type: 'p', text: 'We are still building, learning and finding new ways to bring coffee to more people.' },
        { type: 'p', text: 'And this is only the beginning.' },
        { type: 'p', text: 'We started with a simple idea: build something of our own around a product that has always had a place in our part of the world.' },
        { type: 'p', text: 'Today, that idea continues with every new variety we explore, every store we reach and every person who gives our coffee a try.' }
      ]
    }
  ];

  function createMediaAside(post) {
    if (!post.image) return null;
    const aside = document.createElement('div');
    aside.className = 'journal-full-media';

    const fig = document.createElement('figure');
    fig.className = 'journal-media-figure';

    const img = document.createElement('img');
    img.src = post.image;
    img.alt = post.imageAlt || post.title || post.heading || 'Pulpoffe Coffee Journal';
    img.loading = 'lazy';
    fig.append(img);

    if (post.imageCaption) {
      const cap = document.createElement('figcaption');
      cap.textContent = post.imageCaption;
      fig.append(cap);
    }
    aside.append(fig);

    if (Array.isArray(post.extraImages) && post.extraImages.length) {
      const thumbs = document.createElement('div');
      thumbs.className = 'journal-media-thumbs';
      post.extraImages.forEach((item) => {
        const thumbFig = document.createElement('figure');
        thumbFig.className = 'journal-thumb-card';
        const thumbImg = document.createElement('img');
        thumbImg.src = item.src;
        thumbImg.alt = item.alt || '';
        thumbImg.loading = 'lazy';
        thumbFig.append(thumbImg);
        if (item.caption) {
          const thumbCap = document.createElement('figcaption');
          thumbCap.textContent = item.caption;
          thumbFig.append(thumbCap);
        }
        thumbs.append(thumbFig);
      });
      aside.append(thumbs);
    }

    return aside;
  }

  function renderJournalCards(hostId, items, prefix, opts) {
    const host = document.getElementById(hostId);
    if (!host) return;
    host.replaceChildren();

    const options = opts || {};
    const showBadge = options.showBadge !== false;
    const isStoryGrid = options.isStoryGrid === true;

    items.forEach((post, idx) => {
      const card = document.createElement('article');
      card.className = isStoryGrid ? 'journal-card story-box-card' : 'journal-card';
      card.id = `${prefix}-${String(idx + 1).padStart(2, '0')}`;

      const bodyId = `${prefix}-full-${idx + 1}`;
      const toggleBtn = document.createElement('button');
      toggleBtn.type = 'button';
      toggleBtn.className = isStoryGrid ? 'journal-read-btn story-box-read-btn' : 'journal-read-btn';
      toggleBtn.setAttribute('aria-expanded', 'false');
      toggleBtn.setAttribute('aria-controls', bodyId);
      toggleBtn.textContent = 'Read more →';

      const heading = document.createElement('h3');
      heading.className = isStoryGrid ? 'story-box-title' : 'journal-title';
      heading.textContent = post.heading || `${post.num} – ${post.title}`;

      const oneLiner = document.createElement('p');
      oneLiner.className = isStoryGrid ? 'story-box-preview' : 'journal-summary';
      oneLiner.textContent = post.oneLiner;

      if (isStoryGrid) {
        const topWrap = document.createElement('div');
        topWrap.className = 'story-box-top';
        topWrap.append(heading, oneLiner);

        const fullBody = document.createElement('div');
        fullBody.id = bodyId;
        fullBody.className = 'journal-full-body story-box-full-body';
        fullBody.hidden = true;

        post.blocks.forEach((blk) => {
          const el = document.createElement(blk.type === 'h4' ? 'h4' : 'p');
          el.textContent = blk.text;
          fullBody.append(el);
        });

        const footerWrap = document.createElement('div');
        footerWrap.className = 'story-box-footer';
        footerWrap.append(toggleBtn);

        toggleBtn.addEventListener('click', () => {
          const isOpen = !fullBody.hidden;
          fullBody.hidden = isOpen;
          card.classList.toggle('is-open', !isOpen);
          toggleBtn.setAttribute('aria-expanded', String(!isOpen));
          toggleBtn.textContent = isOpen ? 'Read more →' : 'Show less ↑';
        });

        card.append(topWrap, fullBody, footerWrap);
        host.append(card);
        return;
      }

      const headRow = document.createElement('div');
      headRow.className = 'journal-card-head';

      const metaWrap = document.createElement('div');
      metaWrap.className = 'journal-card-meta';

      if (showBadge && post.num) {
        const badge = document.createElement('span');
        badge.className = 'journal-badge';
        badge.textContent = post.num;
        metaWrap.append(badge);
      }

      metaWrap.append(heading, oneLiner);
      headRow.append(metaWrap, toggleBtn);

      const fullBody = document.createElement('div');
      fullBody.id = bodyId;
      fullBody.className = 'journal-full-body';
      fullBody.hidden = true;

      const mediaAside = createMediaAside(post);
      if (mediaAside) {
        const layout = document.createElement('div');
        layout.className = 'journal-full-layout';

        const copyCol = document.createElement('div');
        copyCol.className = 'journal-full-copy';
        post.blocks.forEach((blk) => {
          const el = document.createElement(blk.type === 'h4' ? 'h4' : 'p');
          el.textContent = blk.text;
          copyCol.append(el);
        });

        layout.append(copyCol, mediaAside);
        fullBody.append(layout);
      } else {
        post.blocks.forEach((blk) => {
          const el = document.createElement(blk.type === 'h4' ? 'h4' : 'p');
          el.textContent = blk.text;
          fullBody.append(el);
        });
      }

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
  }

  renderJournalCards('coffee-journal-list', JOURNAL_POSTS, 'blog', { showBadge: true, isStoryGrid: false });
  renderJournalCards('story-heritage-list', STORY_HERITAGE, 'heritage', { showBadge: false, isStoryGrid: true });
  renderJournalCards('story-pulpoffe-list', STORY_PULPOFFE, 'pulpoffe', { showBadge: false, isStoryGrid: true });
})();
