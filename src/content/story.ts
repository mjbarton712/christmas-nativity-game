import type { ChapterId } from '../core/save';

export interface Question { q: string; options: string[]; answer: number; why: string }
export interface Scroll { ref: string; text: string; note: string }
export interface Chapter { id: ChapterId; title: string; who: string; blurb: string; goal: string; song: string; scrolls: Scroll[]; quiz: Question[] }

/* Scripture is quoted from the King James Version, which is in the public domain. */
export const CHAPTERS: Chapter[] = [
  {
    id: 'road', title: 'The Road to Bethlehem', who: 'Mary and Joseph', song: 'emmanuel',
    blurb: 'Lead the donkey through the hills before the lantern burns low.',
    goal: 'Guide Mary safely to Bethlehem',
    scrolls: [
      { ref: 'Luke 1:38', text: 'Behold the handmaid of the Lord; be it unto me according to thy word.', note: 'Mary’s answer to the angel Gabriel. She said yes before she knew how any of it would work out.' },
      { ref: 'Luke 2:4–5', text: 'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem… to be taxed with Mary his espoused wife, being great with child.', note: 'Nazareth to Bethlehem is roughly 90 miles. On foot, that is several days of walking.' },
      { ref: 'Micah 5:2', text: 'But thou, Bethlehem Ephratah, though thou be little among the thousands of Judah, yet out of thee shall he come forth unto me that is to be ruler in Israel.', note: 'Written about 700 years before Jesus was born.' },
    ],
    quiz: [
      { q: 'How did Mary answer the angel?', options: ['She ran away in fear', '“I am the Lord’s servant”', 'She laughed', 'She asked for a crown'], answer: 1, why: 'Mary trusted God: “Be it unto me according to thy word.”' },
      { q: 'Why did Mary and Joseph travel to Bethlehem?', options: ['To visit a market', 'To find work', 'To be counted in a census', 'To see the king'], answer: 2, why: 'Caesar Augustus ordered a census. Joseph was descended from King David, and Bethlehem was David’s city.' },
      { q: 'About how far is it from Nazareth to Bethlehem?', options: ['90 miles', '5 miles', '20 miles', '1,000 miles'], answer: 0, why: 'It was several days on foot, over hills and rough roads.' },
    ],
  },
  {
    id: 'inn', title: 'No Room at the Inn', who: 'The innkeeper', song: 'child',
    blurb: 'Knock on doors, then turn a stable into a place to stay.',
    goal: 'Find shelter for the night',
    scrolls: [
      { ref: 'Luke 2:7', text: 'And she brought forth her firstborn son, and wrapped him in swaddling clothes, and laid him in a manger; because there was no room for them in the inn.', note: 'A manger is a feeding trough for animals.' },
      { ref: 'Isaiah 9:6', text: 'For unto us a child is born, unto us a son is given: and the government shall be upon his shoulder: and his name shall be called Wonderful, Counsellor, The mighty God, The everlasting Father, The Prince of Peace.', note: 'Isaiah wrote this centuries earlier, to people waiting in the dark for good news.' },
      { ref: 'Did you know?', text: 'The Bible never mentions an innkeeper.', note: 'Luke only says there was no room. Storytellers added the innkeeper later, because somebody must have shown them to the manger.' },
    ],
    quiz: [
      { q: 'Who does the Bible never actually mention?', options: ['Joseph', 'An innkeeper', 'The shepherds', 'King Herod'], answer: 1, why: 'Luke only says there was no room. Storytellers added the innkeeper later.' },
      { q: 'What is a manger normally used for?', options: ['Drawing water', 'Storing tools', 'Baking bread', 'Feeding animals'], answer: 3, why: 'It is a feeding trough. Filled with straw, it became the baby’s first bed.' },
      { q: 'Which name did Isaiah give the promised child?', options: ['Prince of Peace', 'Lord of the Sea', 'Keeper of Gold', 'King of Rome'], answer: 0, why: '“Wonderful, Counsellor, The mighty God, The everlasting Father, The Prince of Peace.”' },
    ],
  },
  {
    id: 'fields', title: 'Good News in the Fields', who: 'The shepherds', song: 'noel',
    blurb: 'Call the flock home, find the lost lamb, and look up.',
    goal: 'Bring the flock in for the night',
    scrolls: [
      { ref: 'Luke 2:8', text: 'And there were in the same country shepherds abiding in the field, keeping watch over their flock by night.', note: 'Shepherds worked while others slept. They were the first people to hear the news.' },
      { ref: 'Luke 15:6', text: 'Rejoice with me; for I have found my sheep which was lost.', note: 'Years later, Jesus told a story about a shepherd who left ninety-nine sheep to look for one.' },
      { ref: 'Luke 2:20', text: 'And the shepherds returned, glorifying and praising God for all the things that they had heard and seen, as it was told unto them.', note: 'They went straight back to work, and told everyone on the way.' },
    ],
    quiz: [
      { q: 'What were the shepherds doing that night?', options: ['Sleeping at home', 'Watching their flocks', 'Trading in town', 'Fishing'], answer: 1, why: 'They were in the fields, “keeping watch over their flock by night.”' },
      { q: 'What were the angel’s first words to them?', options: ['“Fear not”', '“Run away”', '“Be quiet”', '“Who are you?”'], answer: 0, why: '“Fear not: for, behold, I bring you good tidings of great joy.”' },
      { q: 'What sign would they find?', options: ['A burning bush', 'A rainbow', 'A baby lying in a manger', 'A golden crown'], answer: 2, why: '“Ye shall find the babe wrapped in swaddling clothes, lying in a manger.”' },
    ],
  },
  {
    id: 'star', title: 'Follow the Star', who: 'The wise men', song: 'kings',
    blurb: 'Read the night sky, then race your camels across the dunes.',
    goal: 'Carry three gifts to the young King',
    scrolls: [
      { ref: 'Matthew 2:2', text: 'Where is he that is born King of the Jews? for we have seen his star in the east, and are come to worship him.', note: 'They asked this in Jerusalem, and it troubled King Herod.' },
      { ref: 'Matthew 2:10', text: 'When they saw the star, they rejoiced with exceeding great joy.', note: 'The wise men were scholars who studied the stars. Their journey probably took months, so Jesus was likely a toddler by the time they arrived.' },
      { ref: 'Did you know?', text: 'The Bible never says there were three wise men.', note: 'It lists three gifts, so people pictured three visitors. The names Melchior, Caspar and Balthazar came later, from tradition.' },
    ],
    quiz: [
      { q: 'What led the wise men to Jesus?', options: ['A map', 'A star', 'A river', 'A Roman road'], answer: 1, why: 'They followed a star they had seen in the east.' },
      { q: 'Which gifts did they bring?', options: ['Bread, wine and oil', 'Silk, silver and salt', 'Gold, frankincense and myrrh', 'Sheep, goats and doves'], answer: 2, why: 'Gold for a king, frankincense for worship, and myrrh, a burial spice.' },
      { q: 'Why did they go home a different way?', options: ['A dream warned them about Herod', 'The road was flooded', 'They were lost', 'They wanted to see the sea'], answer: 0, why: 'They were “warned of God in a dream that they should not return to Herod.”' },
    ],
  },
  {
    id: 'manger', title: 'Silent Night', who: 'Everyone together', song: 'silent',
    blurb: 'Light the candles one by one and gather around the manger.',
    goal: 'Light every candle',
    scrolls: [], quiz: [],
  },
];
export const chapter = (id: ChapterId) => CHAPTERS.find((c) => c.id === id)!;
